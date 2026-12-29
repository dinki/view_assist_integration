"""Broadcasts in the speaker's own voice.

The satellite asks for the message and the answer is recorded while it is turned into
text. The other satellites then play the recording and show the text.

Only the answer is recorded, never the command. It is kept in memory, served from a
random address while it plays, and dropped afterwards.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterable, Awaitable, Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
import io
import logging
import secrets
from typing import Any
import wave

from aiohttp import web

from homeassistant.components.assist_satellite import (
    DOMAIN as ASSIST_SATELLITE_DOMAIN,
    AssistSatelliteEntityFeature,
)
from homeassistant.components.http import HomeAssistantView
from homeassistant.const import (
    ATTR_ENTITY_ID,
    ATTR_SUPPORTED_FEATURES,
    STATE_IDLE,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.http import KEY_HASS

from ..const import DOMAIN  # noqa: TID252
from ..typed import VAConfigEntry  # noqa: TID252

_LOGGER = logging.getLogger(__name__)

DATA_RECORDINGS = "broadcast_recordings"
DATA_VIEW = "broadcast_view"
RECORDING_PATH = "/api/view_assist/broadcast/"

# How long the first command may take to finish
IDLE_TIMEOUT = 30
# Covers speaking the question, listening and turning the answer into text
ANSWER_TIMEOUT = 90

# Audio in a pipeline is always 16 kHz, 16 bit, mono
RATE = 16000
WIDTH = 2
MAX_BYTES = 60 * RATE * WIDTH
FRAME = RATE // 50
# Kept before the first word and after the last
MARGIN_FRAMES = 12
# Less speech than this is not a message
MIN_SPEECH_FRAMES = 10
TARGET_LEVEL = 4500
MAX_GAIN = 12.0
MAX_PEAK = 30000

# Plays the message on the other satellites. Gets the text and the recording's address,
# if there is one. Returns what to say when it is done.
type SendMessage = Callable[[str, str | None], Awaitable[str]]


@dataclass(frozen=True)
class BroadcastTexts:
    """What is said while asking for a message, from the custom sentences file."""

    question: str
    cancelled: str
    nothing_heard: str
    failed: str
    cancel_words: frozenset[str]


def make_recording(audio: bytes) -> bytes | None:
    """Turn microphone audio into a sound file without the silence around the message.

    Microphones differ a lot in level, so the speech is brought to about the same one.
    Returns None if there is no speech in it.
    """
    import numpy as np  # noqa: PLC0415

    samples = np.frombuffer(audio[: len(audio) // WIDTH * WIDTH], dtype="<i2")
    count = len(samples) // FRAME
    if count < MIN_SPEECH_FRAMES:
        return None
    samples = samples[: count * FRAME].astype(np.float64)
    # Some microphones have a constant offset, which would count as sound
    samples -= samples.mean()
    levels = np.sqrt(np.mean(samples.reshape(-1, FRAME) ** 2, axis=1))

    loud = float(np.percentile(levels, 95))
    quiet = float(np.percentile(levels, 10))
    # A tenth of the way from the background to the speech, so soft words are kept
    speech = np.flatnonzero(levels > quiet + (loud - quiet) * 0.1)
    if loud < 20 or len(speech) < MIN_SPEECH_FRAMES:  # noqa: PLR2004
        return None

    start = max(int(speech[0]) - MARGIN_FRAMES, 0) * FRAME
    end = min(int(speech[-1]) + 1 + MARGIN_FRAMES, count) * FRAME
    level = float(np.sqrt(np.mean(levels[speech] ** 2)))
    samples = samples[start:end]
    # One click should not keep the whole message quiet
    peak = float(np.percentile(np.abs(samples), 99.9)) or 1.0
    samples *= min(TARGET_LEVEL / level, MAX_PEAK / peak, MAX_GAIN)
    # Short fades, so that the cut ends do not click
    fade = np.linspace(0.0, 1.0, FRAME // 2)
    samples[: len(fade)] *= fade
    samples[-len(fade) :] *= fade[::-1]

    file = io.BytesIO()
    with wave.open(file, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(WIDTH)
        out.setframerate(RATE)
        out.writeframes(samples.clip(-32767, 32767).astype("<i2").tobytes())
    return file.getvalue()


@contextmanager
def record_answer(entity: Any) -> Iterator[bytearray]:
    """Record what a satellite hears the next time it listens for an answer."""
    name = "async_accept_pipeline_from_satellite"
    recording = bytearray()
    if name in entity.__dict__:
        # In use by something else, such as a drop in. The text can still be spoken.
        yield recording
        return

    original = getattr(entity, name)
    recorded = False

    async def copy(audio_stream: AsyncIterable[bytes]) -> AsyncIterable[bytes]:
        async for chunk in audio_stream:
            if len(recording) < MAX_BYTES:
                recording.extend(chunk)
            yield chunk

    async def accept(audio_stream: Any, *args: Any, **kwargs: Any) -> None:
        nonlocal recorded
        # Home Assistant takes what is heard while it waits for an answer as the answer.
        # The reported wake word cannot tell: a Voice PE repeats the last one it heard.
        if not recorded and getattr(entity, "_ask_question_future", None) is not None:
            recorded = True
            audio_stream = copy(audio_stream)
        await original(audio_stream, *args, **kwargs)

    setattr(entity, name, accept)
    try:
        yield recording
    finally:
        # Uncovers the class's own method again
        if entity.__dict__.get(name) is accept:
            delattr(entity, name)


class BroadcastRecordingView(HomeAssistantView):
    """Serves a recording to satellites, which cannot sign in."""

    url = RECORDING_PATH + "{token}.wav"
    name = "api:view_assist:broadcast"
    requires_auth = False

    async def get(self, request: web.Request, token: str) -> web.Response:
        """Serve the recording that the random address belongs to."""
        recordings = request.app[KEY_HASS].data[DOMAIN].get(DATA_RECORDINGS, {})
        if (recording := recordings.get(token)) is None:
            return web.Response(status=404)
        return web.Response(
            body=recording,
            content_type="audio/wav",
            headers={"Cache-Control": "no-store"},
        )


class VoiceBroadcastManager:
    """Asks for the message of a broadcast, one at a time on each satellite."""

    @classmethod
    def get(cls, hass: HomeAssistant) -> VoiceBroadcastManager | None:
        """Get the instance for the master config entry."""
        try:
            return hass.data[DOMAIN][cls.__name__]
        except KeyError:
            return None

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialise."""
        self.hass = hass
        self.config = config
        self._tasks: dict[str, asyncio.Task] = {}

    async def async_setup(self) -> bool:
        """Register the address that recordings are served from."""
        # Survives a reload of the integration, as addresses cannot be removed
        if not self.hass.data[DOMAIN].get(DATA_VIEW):
            self.hass.http.register_view(BroadcastRecordingView)
            self.hass.data[DOMAIN][DATA_VIEW] = True
        return True

    async def async_unload(self) -> bool:
        """Stop all broadcasts that are waiting for a message."""
        for task in list(self._tasks.values()):
            task.cancel()
        self._tasks.clear()
        return True

    def can_ask(self, satellite_id: str | None) -> bool:
        """Tell if a satellite can ask a question and listen to the answer."""
        if not satellite_id or not (state := self.hass.states.get(satellite_id)):
            return False
        return bool(
            state.attributes.get(ATTR_SUPPORTED_FEATURES, 0)
            & AssistSatelliteEntityFeature.START_CONVERSATION
        )

    @callback
    def start(
        self, satellite_id: str, send: SendMessage, texts: BroadcastTexts
    ) -> None:
        """Ask for a message, then send it. Replaces a question that is still open."""
        if task := self._tasks.get(satellite_id):
            task.cancel()
        task = self.config.async_create_background_task(
            self.hass,
            self._run(satellite_id, send, texts),
            f"{DOMAIN} voice broadcast",
        )
        self._tasks[satellite_id] = task

        @callback
        def _done(done: asyncio.Task) -> None:
            if self._tasks.get(satellite_id) is done:
                del self._tasks[satellite_id]

        task.add_done_callback(_done)

    async def _run(
        self, satellite_id: str, send: SendMessage, texts: BroadcastTexts
    ) -> None:
        """Ask for the message, send it and say how it went."""
        try:
            await self._wait_until_idle(satellite_id)
            result = await self._ask_and_send(satellite_id, send, texts)
        # The user must hear that the message was not sent, whatever went wrong
        except Exception:
            _LOGGER.exception("Broadcast from %s failed", satellite_id)
            result = texts.failed
        await self._say(satellite_id, result)

    async def _ask_and_send(
        self, satellite_id: str, send: SendMessage, texts: BroadcastTexts
    ) -> str:
        """Ask for the message and send it. Returns what to say."""
        component = self.hass.data["entity_components"][ASSIST_SATELLITE_DOMAIN]
        if (entity := component.get_entity(satellite_id)) is None:
            raise HomeAssistantError(f"{satellite_id} is not available")

        with record_answer(entity) as audio:
            message = await self._ask(satellite_id, texts.question)
        if not message:
            return texts.nothing_heard
        if message.lower().strip(" .,!?") in texts.cancel_words:
            return texts.cancelled

        recording = await self.hass.async_add_executor_job(make_recording, bytes(audio))
        audio.clear()
        if recording is None:
            _LOGGER.warning("No recording from %s, using text to speech", satellite_id)
            return await send(message, None)

        token = secrets.token_urlsafe(24)
        recordings = self.hass.data[DOMAIN].setdefault(DATA_RECORDINGS, {})
        recordings[token] = recording
        _LOGGER.debug(
            "Broadcasting %.1f s recorded on %s",
            len(recording) / (RATE * WIDTH),
            satellite_id,
        )
        try:
            return await send(message, f"{RECORDING_PATH}{token}.wav")
        finally:
            recordings.pop(token, None)

    async def _wait_until_idle(self, satellite_id: str) -> None:
        """Wait until the satellite has finished the command that started this."""
        async with asyncio.timeout(IDLE_TIMEOUT):
            while (
                state := self.hass.states.get(satellite_id)
            ) and state.state != STATE_IDLE:
                await asyncio.sleep(0.1)

    async def _ask(self, satellite_id: str, question: str) -> str | None:
        """Ask for the message. Returns None if there was no answer."""
        try:
            async with asyncio.timeout(ANSWER_TIMEOUT):
                answer = await self.hass.services.async_call(
                    ASSIST_SATELLITE_DOMAIN,
                    "ask_question",
                    {
                        ATTR_ENTITY_ID: satellite_id,
                        "question": question,
                        "preannounce": False,
                    },
                    blocking=True,
                    return_response=True,
                )
        except (HomeAssistantError, TimeoutError) as err:
            _LOGGER.debug("No message heard on %s: %s", satellite_id, err)
            return None
        answer = answer.get(satellite_id, answer)
        return (answer.get("sentence") or "").strip() or None

    async def _say(self, satellite_id: str, message: str) -> None:
        """Speak on the satellite that the broadcast came from."""
        try:
            await self.hass.services.async_call(
                ASSIST_SATELLITE_DOMAIN,
                "announce",
                {
                    ATTR_ENTITY_ID: satellite_id,
                    "message": message,
                    "preannounce": False,
                },
                blocking=True,
            )
        except HomeAssistantError, OSError:
            _LOGGER.warning("Could not speak on %s", satellite_id)
