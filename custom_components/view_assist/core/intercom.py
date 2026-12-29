"""Drop-in intercom between View Assist satellites (prototype).

Home Assistant relays live audio between two displays over the connection the companion
app already has. Each display is asked for its microphone in the same way as for a voice
command, but the audio goes to the other display instead of to speech recognition.

The app closes a microphone by itself after about 20 seconds, so it is asked again before
then. That is also the safety net: if Home Assistant stops, no microphone stays open.

A Voice PE is different. Its microphone is opened by starting a conversation, whose audio
is taken before Assist gets it. Its speaker only plays from a web address, so the call is
served to it as an endless sound file from a secret address that works during the call.

In a half duplex call, somebody can say "hang up", with or without the wake word. Short
phrases go to the speech recognition that the satellite already uses for commands, and
nothing else does: longer talking is dropped here.

Prototype limit: one call at a time.
Audio is never written to disk. With "measure" on, the first seconds are kept in memory
to work out the delay and echo, and are dropped when the call ends.
"""

from __future__ import annotations

import asyncio
from collections import deque
from collections.abc import AsyncIterable, Callable
from dataclasses import dataclass, field
from difflib import SequenceMatcher
from html import escape
import logging
import re
import secrets
import struct
import time
from typing import Any
import unicodedata
from urllib.parse import quote

from aiohttp import web
import voluptuous as vol
from wyoming.asr import Transcribe
from wyoming.audio import AudioChunk, AudioChunkConverter, AudioStart, AudioStop
from wyoming.event import Event
from wyoming.pipeline import RunPipeline
from wyoming.snd import Played
from wyoming.vad import VoiceStarted
from wyoming.wake import Detection

from homeassistant.components.http import HomeAssistantView
from homeassistant.core import (
    Context,
    HomeAssistant,
    ServiceCall,
    SupportsResponse,
    callback,
)
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import (
    area_registry as ar,
    config_validation as cv,
    device_registry as dr,
    entity_registry as er,
    template,
)
from homeassistant.helpers.dispatcher import (
    async_dispatcher_connect,
    async_dispatcher_send,
)
from homeassistant.helpers.http import KEY_HASS

from ..const import DOMAIN  # noqa: TID252

_LOGGER = logging.getLogger(__name__)

SERVICE_START = "intercom_start"
SERVICE_STOP = "intercom_stop"
DATA_CALL = "intercom_call"

MODE_ONE_WAY = "one_way"
MODE_FULL = "full"
MODE_HALF = "half"

RATE = 16000
WIDTH = 2
CHANNELS = 1

# The app gives up after 5 s waiting for speech and 20 s of speech
REARM_SECONDS = 17.0
# Repeats are harmless, and one sent while the app is still closing the last is ignored
REARM_RETRIES = (0.05, 0.1, 0.15, 0.3, 0.6)
# About 0.3 s. Older audio is dropped so that delay cannot build up.
QUEUE_CHUNKS = 5
# Half duplex: how long the other side stays muted after someone stops talking
HALF_HOLD_SECONDS = 0.4
# A Voice PE plays about this much later, and its microphone hears the end of it then
HALF_HOLD_VOICE_PE = 0.7
# Talking is sound this many times louder than the room usually is for that microphone.
# A fixed level does not work, as a Voice PE boosts the noise of a quiet room.
HALF_FACTOR = 3.0
HALF_MINIMUM = 150
# It also has to be louder than this share of what the same satellite's speaker played in
# the time before, or a room would count as talking when it hears the other one.
# Measured: a kitchen display hears up to 0.22 of it, and a Voice PE up to about 0.8.
HALF_ECHO = 0.75
HALF_ECHO_VOICE_PE = 1.5
HALF_ECHO_SECONDS = 0.6
# Loudness is taken over 64 ms, and the room's noise from about the last 5 s of it
NOISE_SAMPLES = RATE * 64 // 1000
NOISE_WINDOWS = 80
NOISE_READY = 5
MEASURE_SECONDS = 25

# Listening for "hang up": a phrase ends after this much quiet, and is only sent to
# speech recognition if it is short. The sound just before it keeps its first letter.
PHRASE_QUIET = 0.7
PHRASE_SECONDS = 3.0
PHRASE_MINIMUM = 0.2
PHRASE_BEFORE = 0.4
PHRASE_TIMEOUT = 10
PHRASES_AT_ONCE = 3
HANG_UP_INTENT = "ViewAssistHangUp"
# Speech recognition spells wake words in its own way, such as "OK, Naboo"
WAKE_WORD_LIKENESS = 0.7
WAKE_WORD_SELECTS = ("wake_word", "wake_word_2", "wake_word_n")

VACA = "vaca"
VOICE_PE = "esphome"
TEST_SOUND = "test"
# Not a real satellite: a source that makes noise bursts, to test a speaker
TEST_ENTITY = "assist_satellite.intercom_test_sound"
DATA_STREAMS = "intercom_streams"
DATA_VIEW = "intercom_view"
STREAM_PATH = "/api/view_assist/intercom/"
# A Voice PE starts playing once it holds 1 s of sound. It is given that much silence
# at once, and live sound joins when STREAM_LEAD of it is left by Home Assistant's clock.
# The Voice PE starts about 0.45 s behind that clock, so it still has some left at 0.
STREAM_PRIME = 1.1
STREAM_LEAD = 0.0
STREAM_SLACK = 0.1
# Samples in each FLAC frame (32 ms)
FLAC_BLOCK = 512
OPEN_TIMEOUT = 15
# A forgotten call must not leave microphones open for longer than this
MAX_DURATION = 600
# By voice: how long the reply to the command may take, and how long after a call
# "hang up" still makes sense, as the wake word has already ended it by then
IDLE_TIMEOUT = 30
HANG_UP_SECONDS = 20
DATA_WAITING = "intercom_waiting"
DATA_ENDED = "intercom_ended"
CALL_VIEW = "info"
# Not a view: the hang up button opens this address, which the display then reports
HANG_UP_PATH = "hang-up"
# The info view has a panel that grows with its content. This is the height left in it,
# shared out as space above the title and above the button.
SPACE = "max(0px,100cqh - 48px - 27vw)"
# What makes the info view a call screen, on top of the title and the message
CALL_LOOK = {
    "message_font_size": "10vw",
    "title_style": "display:block;font-size:5vw;line-height:1.2;text-align:center;"
    f"margin-top:calc(.25*{SPACE})",
    "message_style": "font-weight:600;line-height:1.2;text-align:center",
    "button_style": f"display:block;width:28.4vw;margin:calc(.68*{SPACE}) auto 0",
    "button_link": HANG_UP_PATH,
}
# The hang up button. Its label comes from the sentence file.
BUTTON = (
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 145'>"
    "<rect width='500' height='145' rx='72' fill='#c62828'/>"
    "<path transform='translate(75 27) scale(3.8)' fill='white' d='M12,9C10.4,9 "
    "8.85,9.25 7.4,9.72V12.82C7.4,13.22 7.17,13.56 6.84,13.72C5.86,14.21 4.97,14.84 "
    "4.17,15.57C4,15.75 3.75,15.86 3.5,15.86C3.2,15.86 2.95,15.74 2.77,15.56L0.29,"
    "13.08C0.11,12.9 0,12.65 0,12.38C0,12.1 0.11,11.85 0.29,11.67C3.34,8.77 7.46,7 "
    "12,7C16.54,7 20.66,8.77 23.71,11.67C23.89,11.85 24,12.1 24,12.38C24,12.65 "
    "23.89,12.9 23.71,13.08L21.23,15.56C21.05,15.74 20.8,15.86 20.5,15.86C20.25,"
    "15.86 20,15.75 19.82,15.57C19.03,14.84 18.14,14.21 17.16,13.72C16.83,13.56 "
    "16.6,13.22 16.6,12.82V9.72C15.15,9.25 13.6,9 12,9Z'/>"
    "<text x='300' y='95' fill='white' font-family='Roboto,Arial,sans-serif' "
    "font-size='{size}' font-weight='600' text-anchor='middle'>{label}</text></svg>"
)
# Everything that is spoken or shown is a response of this intent in the sentence file
TEXT_INTENT = "ViewAssistSatelliteCall"
# Used for texts that the sentence file of a language does not have yet
FALLBACK_LANGUAGE = "en"

START_SCHEMA = vol.Schema(
    {
        vol.Required("source"): cv.entity_id,
        vol.Required("target"): cv.entity_id,
        vol.Optional("mode", default=MODE_FULL): vol.In(
            [MODE_ONE_WAY, MODE_FULL, MODE_HALF]
        ),
        vol.Optional("duration", default=60): vol.All(
            vol.Coerce(int), vol.Range(min=3, max=MAX_DURATION)
        ),
        vol.Optional("measure", default=False): cv.boolean,
    }
)
STOP_SCHEMA = vol.Schema({})


class DropInError(HomeAssistantError):
    """A drop in that cannot start. The code picks the spoken reason."""

    def __init__(self, code: str, message: str, room: str | None = None) -> None:
        """Initialise."""
        super().__init__(message)
        self.code = code
        self.room = room


@dataclass
class Leg:
    """One display in a call."""

    entity: Any
    name: str
    sends: bool
    plays: bool
    client: Any = None
    peer: Leg | None = None
    queue: asyncio.Queue[bytes] = field(
        default_factory=lambda: asyncio.Queue(QUEUE_CHUNKS)
    )
    converter: AudioChunkConverter = field(
        default_factory=lambda: AudioChunkConverter(
            rate=RATE, width=WIDTH, channels=CHANNELS
        )
    )
    chunks: int = 0
    dropped: int = 0
    rearms: int = 0
    max_gap: float = 0.0
    first_audio: float | None = None
    last_audio: float | None = None
    loud_until: float = 0.0
    # Half duplex: recent loudness, and the part of the next one collected so far
    levels: deque[float] = field(default_factory=lambda: deque(maxlen=NOISE_WINDOWS))
    part_squares: float = 0.0
    part_samples: int = 0
    # When, and how loud, sound was sent to this satellite's speaker
    played: deque[tuple[float, float]] = field(default_factory=deque)
    # With "measure" on: time, loudness and the level that counts as talking
    trace: list[tuple[float, int, int]] = field(default_factory=list)
    measuring: bool = False
    # Somebody said the wake word here, so its microphone now belongs to that command
    handed_over: bool = False
    talked: float = 0.0
    muted: float = 0.0
    kept: deque[tuple[float, bytes]] = field(default_factory=deque)
    # Set if the call turned this display's screen on
    dark_screen: str | None = None
    # The call screen: stops listening for its button, and if a view was held before it
    stop_listening: Callable[[], None] | None = None
    was_held: bool = False
    # The display's own mute switch. The app does not apply it to a microphone that
    # Home Assistant asks for, so it has to be respected here.
    mute_switch: str | None = None
    kind: str = VACA
    media_player: str | None = None
    # Voice PE: its microphone has been asked for, and is open
    asked: bool = False
    mic_open: asyncio.Event = field(default_factory=asyncio.Event)
    squares: float = 0.0
    samples: int = 0
    loudest: int = 0
    stream: dict[str, Any] = field(default_factory=dict)
    # Listening for "hang up": the latest sound, the phrase being said, and its times
    before: deque[bytes] = field(default_factory=deque)
    phrase: bytearray = field(default_factory=bytearray)
    phrase_from: float | None = None
    phrase_until: float = 0.0
    checking: int = 0
    phrases_sent: int = 0
    phrases_kept_home: int = 0


def mic_allowed(hass: HomeAssistant, leg: Leg) -> bool:
    """Return if the microphone may be used. Unknown counts as muted."""
    if leg.kind == TEST_SOUND:
        return True
    state = hass.states.get(leg.mute_switch) if leg.mute_switch else None
    return state is not None and state.state == "off"


def peak(audio: bytes) -> int:
    """Return the loudest sample of 16 bit audio."""
    samples = memoryview(audio[: len(audio) // 2 * 2]).cast("h")
    return max((abs(s) for s in samples), default=0)


def is_talking(leg: Leg, squares: float, samples: int, now: float) -> bool:
    """Return if a microphone hears more than its room's noise and its own speaker."""
    leg.part_squares += squares
    leg.part_samples += samples
    if leg.part_samples < NOISE_SAMPLES:
        return False
    level = (leg.part_squares / leg.part_samples) ** 0.5
    leg.part_squares, leg.part_samples = 0.0, 0
    # A microphone that is just opening can send pure silence, which is not the room
    if level >= 1:
        leg.levels.append(level)
    echo, late = HALF_ECHO, HALF_ECHO_SECONDS
    if leg.kind == VOICE_PE:
        echo, late = HALF_ECHO_VOICE_PE, late + HALF_HOLD_VOICE_PE
    while leg.played and leg.played[0][0] < now - late:
        leg.played.popleft()
    needed = max(
        HALF_MINIMUM,
        HALF_FACTOR * noise_level(leg),
        echo * max((loud for _, loud in leg.played), default=0.0),
    )
    if leg.measuring:
        leg.trace.append((now, round(level), round(needed)))
    return len(leg.levels) >= NOISE_READY and level > needed


def noise_level(leg: Leg) -> float:
    """Return the usual noise of a room. Speech has gaps, so the quiet part shows it."""
    levels = sorted(leg.levels)
    return levels[len(levels) // 5] if levels else 0.0


def split_words(text: str) -> list[str]:
    """Return the words of a text in any script, without punctuation."""
    # An accent or vowel sign is not a letter, but it is part of a word in many scripts
    kept = "".join(
        char
        if char.isalnum()
        or char in "'\u200c\u200d"
        or unicodedata.category(char).startswith("M")
        else " "
        for char in text.casefold().replace("’", "'")
    )
    return [word for part in kept.split() if (word := part.strip("'"))]


def after_wake_word(text: str, wake_words: list[str]) -> list[str]:
    """Return what follows a wake word in a text. Loose matching can give several."""
    found = []

    def split(value: str) -> list[str]:
        # Split "don't" too, or it could be taken for the end of a misheard wake word
        words = " ".join(split_words(value)).replace("'", " '").split()
        return ["okay" if word == "ok" else word for word in words]

    words = split(text)
    for wake_word in wake_words:
        wanted = "".join(split(wake_word))
        count = len(split(wake_word))
        for start in range(len(words)):
            # It can also be heard as one word more or less
            for size in (count, count + 1, count - 1):
                heard = "".join(words[start : start + size])
                if (
                    size > 0
                    and start + size < len(words)
                    and SequenceMatcher(None, wanted, heard).ratio()
                    >= WAKE_WORD_LIKENESS
                ):
                    found.append(" ".join(words[start + size :]).replace(" '", "'"))
    return found


def possible_commands(text: str, wake_words: list[str]) -> list[str]:
    """Return the parts of a phrase that could be a command: its end, or all of it."""
    sentences = [part.strip() for part in re.split(r"[.!?。！？।؟]+", text) if part.strip()]
    if not sentences:
        return []
    found = [" ".join(split_words(sentences[-1]))]
    return list(dict.fromkeys(found + after_wake_word(text, wake_words)))


async def is_hang_up(
    hass: HomeAssistant, text: str, wake_words: list[str], language: str
) -> bool:
    """Return if a phrase asks to hang up, by the sentences that Assist uses for it."""
    from homeassistant.components.conversation import (  # noqa: PLC0415
        HOME_ASSISTANT_AGENT,
        ConversationInput,
        async_get_agent,
    )

    agent = async_get_agent(hass, HOME_ASSISTANT_AGENT)
    for command in possible_commands(text, wake_words):
        results = await agent.async_recognize_intents(
            ConversationInput(
                text=command,
                context=Context(),
                conversation_id=None,
                device_id=None,
                satellite_id=None,
                language=language,
                agent_id=HOME_ASSISTANT_AGENT,
            ),
            strict_intents_only=True,
        )
        if results and results[0].intent.name == HANG_UP_INTENT:
            return True
    return False


def _get_pipeline(hass: HomeAssistant, leg: Leg) -> tuple[Any, str]:
    """Return a satellite's voice assistant, and the language it answers in."""
    from homeassistant.components import assist_pipeline  # noqa: PLC0415

    pipeline = assist_pipeline.async_get_pipeline(
        hass,
        leg.entity._resolve_pipeline(),  # noqa: SLF001
    )
    language = pipeline.conversation_language
    return pipeline, pipeline.language if language == "*" else language


async def get_text(hass: HomeAssistant, leg: Leg, key: str, area: str = "") -> str:
    """Return a text from the sentence file, in the language of a satellite."""
    from homeassistant.components.conversation import async_get_agent  # noqa: PLC0415

    language = _get_pipeline(hass, leg)[1] if leg.entity else hass.config.language
    for option in dict.fromkeys((language, FALLBACK_LANGUAGE)):
        try:
            intents = await async_get_agent(hass).async_get_or_load_intents(option)
            text = template.Template(
                intents.intent_responses[TEXT_INTENT][key], hass
            ).async_render({"slots": {"area": area}}, parse_result=False)
        except Exception:  # noqa: BLE001
            _LOGGER.warning(
                "No usable %s response for language %s", key, option, exc_info=True
            )
        else:
            return " ".join(text.split())
    # Nobody may be listened to without the notice, so do not go on without a text
    raise HomeAssistantError(f"No {key} response in the sentence file")


async def transcribe(hass: HomeAssistant, leg: Leg, audio: bytes) -> tuple[str, str]:
    """Turn a phrase into text as the satellite does. Returns it and its language."""
    from homeassistant.components import stt  # noqa: PLC0415

    pipeline, language = _get_pipeline(hass, leg)
    engine = (
        stt.async_get_speech_to_text_engine(hass, pipeline.stt_engine)
        if pipeline.stt_engine
        else None
    )
    if engine is None:
        return "", language
    metadata = stt.SpeechMetadata(
        language=pipeline.stt_language or pipeline.language,
        format=stt.AudioFormats.WAV,
        codec=stt.AudioCodecs.PCM,
        bit_rate=stt.AudioBitRates.BITRATE_16,
        sample_rate=stt.AudioSampleRates.SAMPLERATE_16000,
        channel=stt.AudioChannels.CHANNEL_MONO,
    )
    if not engine.check_metadata(metadata):
        return "", language

    async def stream() -> AsyncIterable[bytes]:
        for start in range(0, len(audio), 2048):
            yield audio[start : start + 2048]

    process = (
        engine.internal_async_process_audio_stream
        if isinstance(engine, stt.SpeechToTextEntity)
        else engine.async_process_audio_stream
    )
    return (await process(metadata, stream())).text or "", language


def measure(sent: list[tuple[float, bytes]], heard: list[tuple[float, bytes]]) -> dict:
    """Find how late, and how loudly, one room's audio turns up in the other room.

    The far microphone hears the far speaker, so this is close to the delay a person
    notices. It also shows how much echo would go back to the person talking.
    """
    import numpy as np  # noqa: PLC0415

    if not sent or not heard:
        return {"error": "no audio"}

    start = min(sent[0][0], heard[0][0])

    def timeline(items: list[tuple[float, bytes]]) -> Any:
        """Lay audio out by arrival, keeping chunks in a run back to back."""
        out = np.zeros(int((items[-1][0] - start + 2) * RATE), dtype=np.float64)
        position = 0
        for arrived, audio in items:
            data = np.frombuffer(audio, dtype=np.int16).astype(np.float64)
            # A chunk's audio was recorded just before it arrived
            wanted = int((arrived - start) * RATE) - len(data)
            if wanted - position > RATE // 5:
                position = wanted
            position = max(position, 0)
            end = min(position + len(data), len(out))
            out[position:end] = data[: end - position]
            position += len(data)
        return out

    a, b = timeline(sent), timeline(heard)
    size = 1 << int(np.ceil(np.log2(len(a) + len(b))))
    spectrum = np.fft.rfft(b, size) * np.conj(np.fft.rfft(a, size))
    raw = np.fft.irfft(spectrum, size)[: int(4 * RATE)]
    lag = int(np.argmax(np.abs(raw)))
    norm = float(np.sqrt(np.sum(a * a) * np.sum(b * b))) or 1.0
    floor = float(np.median(np.abs(raw))) or 1.0

    # Every pitch counted equally, which survives a filtered copy better
    flat = np.fft.irfft(spectrum / (np.abs(spectrum) + 1e-9), size)[: int(4 * RATE)]
    flat_lag = int(np.argmax(np.abs(flat)))

    # When it was loud, which survives echo cancelling better. 10 ms steps.
    def loudness(audio: Any) -> Any:
        # Without the empty end, which would look like a sudden silence
        audio = audio[: int(np.flatnonzero(audio)[-1]) + 1] if audio.any() else audio
        steps = audio[: len(audio) // 160 * 160].reshape(-1, 160)
        level = np.log10(np.mean(steps * steps, axis=1) + 100)
        return level

    c, d = loudness(a), loudness(b)
    scores = []
    for step in range(400):
        length = min(len(c), len(d) - step)
        if length < 200:  # noqa: PLR2004
            break
        scores.append(float(np.corrcoef(c[:length], d[step : step + length])[0, 1]))
    best = int(np.argmax(scores)) if scores else 0
    return {
        "flat_delay_ms": round(flat_lag * 1000 / RATE),
        "flat_certainty": round(
            float(np.abs(flat[flat_lag]) / (np.median(np.abs(flat)) or 1.0)), 1
        ),
        "loudness_delay_ms": best * 10,
        # 1 is a perfect match. Spread shows how far it stands out.
        "loudness_match": round(scores[best], 2) if scores else None,
        "loudness_spread": round(float(np.std(scores)), 2) if scores else None,
        "delay_ms": round(lag * 1000 / RATE),
        "match": round(float(abs(raw[lag])) / norm, 3),
        # Above about 10 the delay can be trusted
        "certainty": round(float(abs(raw[lag])) / floor, 1),
        "sent_level": round(float(np.sqrt(np.mean(a * a)))),
        "heard_level": round(float(np.sqrt(np.mean(b * b)))),
    }


def _crc_table(polynomial: int, bits: int) -> list[int]:
    """Return the lookup table of a checksum."""
    table = []
    for byte in range(256):
        value = byte << (bits - 8)
        for _ in range(8):
            carry = value >> (bits - 1)
            value = (value << 1) & ((1 << bits) - 1)
            if carry:
                value ^= polynomial
        table.append(value)
    return table


CRC8 = _crc_table(0x07, 8)
CRC16 = _crc_table(0x8005, 16)


def flac_header() -> bytes:
    """Return the start of a FLAC file of unknown length."""
    packed = (RATE << 44) | ((CHANNELS - 1) << 41) | ((WIDTH * 8 - 1) << 36)
    info = (
        struct.pack(">HH", FLAC_BLOCK, FLAC_BLOCK)
        + bytes(6)
        + packed.to_bytes(8, "big")
        + bytes(16)
    )
    return b"fLaC" + bytes([0x80]) + len(info).to_bytes(3, "big") + info


def flac_frame(number: int, audio: bytes) -> bytes:
    """Return one block of 16 bit audio as an uncompressed FLAC frame.

    A Voice PE only plays FLAC. Leaving out the compression keeps this simple and adds
    no delay.
    """
    # Sync, 512 samples at 16 kHz, one channel of 16 bits, then the frame number
    frame = bytearray((0xFF, 0xF8, 0x95, 0x08)) + chr(number).encode(
        "utf-8", "surrogatepass"
    )
    crc = 0
    for byte in frame:
        crc = CRC8[crc ^ byte]
    frame.append(crc)
    # An uncompressed subframe. FLAC stores the high byte first.
    frame.append(0x02)
    swapped = bytearray(audio)
    swapped[0::2], swapped[1::2] = audio[1::2], audio[0::2]
    frame += swapped
    crc = 0
    for byte in frame:
        crc = ((crc << 8) & 0xFFFF) ^ CRC16[(crc >> 8) ^ byte]
    return bytes(frame + crc.to_bytes(2, "big"))


class IntercomCall:
    """A live call between two displays."""

    def __init__(
        self, hass: HomeAssistant, source: Leg, target: Leg, options: dict[str, Any]
    ) -> None:
        """Initialise."""
        self.hass = hass
        self.source = source
        self.target = target
        source.peer, target.peer = target, source
        source.measuring = target.measuring = options["measure"]
        self.mode: str = options["mode"]
        self.duration: int = options["duration"]
        self.measure: bool = options["measure"]
        self.legs = (source, target)
        self.ended = asyncio.Event()
        self.reason = ""
        self.started = 0.0
        self.report: dict[str, Any] = {}
        self.task: asyncio.Task | None = None
        self.checks: set[asyncio.Task] = set()
        # With "measure" on: what was heard, to test hanging up by voice
        self.heard: list[tuple[str, float, str]] = []
        self.wake_words = [
            word for leg in self.legs for word in _get_wake_words(hass, leg)
        ]

    @callback
    def end(self, reason: str) -> None:
        """Ask the call to end."""
        if not self.ended.is_set():
            self.reason = reason
            self.ended.set()

    async def run(self) -> None:
        """Run the call until it ends, and always close the microphones."""
        workers: list[asyncio.Task] = []
        try:
            for leg in self.legs:
                if leg.kind == VACA:
                    leg.client = leg.entity._client  # noqa: SLF001
                    self._listen_in(leg)
                elif leg.kind == VOICE_PE:
                    self._take_conversation(leg)
            for leg in self.legs:
                if leg.kind == VOICE_PE and leg.sends:
                    await self._open_voice_pe(leg)
            for leg in self.legs:
                if leg.plays and leg.kind == VACA:
                    await self._send(
                        leg,
                        AudioStart(
                            rate=RATE, width=WIDTH, channels=CHANNELS, timestamp=0
                        ).event(),
                    )
            self.started = time.monotonic()
            for index, leg in enumerate(self.legs):
                if leg.kind == VOICE_PE:
                    workers.append(asyncio.create_task(self._watch(leg)))
                    if leg.plays:
                        workers.append(asyncio.create_task(self._start_stream(leg)))
                    continue
                if leg.kind == TEST_SOUND:
                    workers.append(asyncio.create_task(self._make_sound(leg)))
                    continue
                if leg.sends:
                    # Not both at once, so the short gaps do not fall together
                    workers.append(
                        asyncio.create_task(self._keep_mic_open(leg, index * 4.0))
                    )
                if leg.plays:
                    workers.append(asyncio.create_task(self._play(leg)))
            try:
                async with asyncio.timeout(self.duration):
                    await self.ended.wait()
            except TimeoutError:
                self.end("time limit")
        except Exception as err:
            _LOGGER.exception("Intercom call failed")
            self.end(f"error: {err}")
        finally:
            self.end("cancelled")
            workers.extend(self.checks)
            for worker in workers:
                worker.cancel()
            for result in await asyncio.gather(*workers, return_exceptions=True):
                if isinstance(result, Exception):
                    _LOGGER.error("Intercom task failed", exc_info=result)
            closed = await asyncio.gather(*(self._hang_up(leg) for leg in self.legs))
            await self._make_report(closed)
            for leg in self.legs:
                leg.kept.clear()
                leg.before.clear()
                leg.phrase.clear()
                leg.trace.clear()

    def _listen_in(self, leg: Leg) -> None:
        """Take the display's microphone audio before Assist sees it."""
        original = leg.entity.on_receive_event_callback

        @callback
        def receive(event: Event | None) -> tuple[bool, Event | None]:
            if leg.handed_over:
                return original(event)
            if event is None:
                self.end(f"{leg.name} disconnected")
            elif AudioChunk.is_type(event.type):
                self._on_audio(leg, event)
                return False, None
            elif AudioStop.is_type(event.type) or Played.is_type(event.type):
                return False, None
            elif RunPipeline.is_type(event.type) or Detection.is_type(event.type):
                leg.handed_over = True
                self.end(f"wake word on {leg.name}")
            return original(event)

        leg.entity.on_receive_event_callback = receive

    def _take_conversation(self, leg: Leg) -> None:
        """Take a Voice PE's conversation audio before Assist sees it."""
        original = leg.entity.async_accept_pipeline_from_satellite

        async def accept(audio_stream: Any, *args: Any, **kwargs: Any) -> None:
            # The wake word it reports says nothing: it repeats the last one that was
            # ever used. The first time it opens after being asked is for the call.
            if leg.mic_open.is_set() or not leg.asked:
                leg.handed_over = True
                self.end(f"wake word on {leg.name}")
                await original(audio_stream, *args, **kwargs)
                return
            leg.mic_open.set()
            try:
                if self.ended.is_set():
                    return
                # Shows the listening light
                self._voice_pe_event(leg, "VOICE_ASSISTANT_STT_START")
                async for audio in audio_stream:
                    if self.ended.is_set():
                        return
                    self._relay(leg, audio)
            finally:
                self.end(f"{leg.name} stopped listening")

        leg.entity.async_accept_pipeline_from_satellite = accept

    def _voice_pe_event(self, leg: Leg, name: str) -> None:
        """Send a voice assistant event to a Voice PE."""
        from aioesphomeapi import VoiceAssistantEventType  # noqa: PLC0415

        leg.entity.cli.send_voice_assistant_event(
            getattr(VoiceAssistantEventType, name), None
        )

    async def _open_voice_pe(self, leg: Leg) -> None:
        """Say who is connected, after which the Voice PE opens its microphone."""
        announcement = await leg.entity._resolve_announcement_media_id(  # noqa: SLF001
            await get_text(self.hass, leg, "satellite_call_connected", leg.peer.name),
            None,
            preannounce_media_id=None,
        )
        if not mic_allowed(self.hass, leg):
            self.end(f"microphone muted on {leg.name}")
            return
        leg.asked = True
        await leg.entity.async_start_conversation(announcement)
        try:
            async with asyncio.timeout(OPEN_TIMEOUT):
                while not leg.mic_open.is_set() and not self.ended.is_set():
                    await asyncio.sleep(0.05)
        except TimeoutError:
            self.end(f"{leg.name} did not open its microphone")

    async def _watch(self, leg: Leg) -> None:
        """End the call if a Voice PE goes away or is muted."""
        while True:
            await asyncio.sleep(0.5)
            if not leg.entity.available:
                self.end(f"{leg.name} disconnected")
            elif leg.sends and not mic_allowed(self.hass, leg):
                self.end(f"microphone muted on {leg.name}")

    async def _make_sound(self, leg: Leg) -> None:
        """Make quiet noise bursts in place of a microphone."""
        import numpy as np  # noqa: PLC0415

        random = np.random.default_rng()
        size = RATE * 64 // 1000
        due = change = time.monotonic()
        burst = False
        while True:
            # Irregular, so that the delay can be told apart from a repeat
            if due >= change:
                burst = not burst
                change = due + random.uniform(0.15, 0.6)
            noise = random.normal(0, 2500 if burst else 0, size + 3)
            # Softer than plain noise, and more like speech
            noise = np.convolve(noise, np.ones(4) / 2, "valid").clip(-32000, 32000)
            due += size / RATE
            await asyncio.sleep(max(0.0, due - time.monotonic()))
            self._relay(leg, noise.astype(np.int16).tobytes())

    async def _start_stream(self, leg: Leg) -> None:
        """Have a Voice PE play the other side's audio."""
        from homeassistant.helpers.network import get_url  # noqa: PLC0415

        token = secrets.token_urlsafe(24)
        streams = self.hass.data[DOMAIN].setdefault(DATA_STREAMS, {})
        streams[token] = (self, leg)
        leg.stream["asked"] = time.monotonic()
        try:
            await self.hass.services.async_call(
                "media_player",
                "play_media",
                {
                    "entity_id": leg.media_player,
                    "media_content_id": f"{get_url(self.hass, allow_external=False)}"
                    f"{STREAM_PATH}{token}.flac",
                    "media_content_type": "music",
                    "announce": True,
                    # Converting it first would add delay
                    "extra": {"bypass_proxy": True},
                },
                blocking=True,
            )
            await asyncio.sleep(8)
            if "opened" not in leg.stream:
                self.end(f"{leg.name} did not play the call")
            await self.ended.wait()
        except HomeAssistantError as err:
            self.end(f"{leg.name} could not play: {err}")
        finally:
            streams.pop(token, None)

    async def serve(self, leg: Leg, request: web.Request) -> web.StreamResponse:
        """Send a call to a Voice PE as an endless sound file."""
        info = leg.stream
        if "opened" in info:
            return web.Response(status=404)
        info.update(opened=time.monotonic(), late=0, trimmed=0, lowest=9.0)
        response = web.StreamResponse(headers={"Content-Type": "audio/flac"})
        await response.prepare(request)
        rate = RATE * WIDTH * CHANNELS
        block = FLAC_BLOCK * WIDTH
        number = 0
        waiting = bytearray()

        def frames(audio: bytes) -> bytes:
            """Return the whole frames that are ready."""
            nonlocal number
            waiting.extend(audio)
            out = b""
            while len(waiting) >= block:
                out += flac_frame(number, bytes(waiting[:block]))
                del waiting[:block]
                number += 1
            return out

        try:
            await response.write(
                flac_header() + frames(bytes(int(STREAM_PRIME * RATE) * WIDTH))
            )
            start = time.monotonic()
            sent = STREAM_PRIME
            while not self.ended.is_set():
                try:
                    async with asyncio.timeout(0.04):
                        audio = await leg.queue.get()
                except TimeoutError:
                    audio = None
                # How much sound the Voice PE should still have to play
                ahead = sent - (time.monotonic() - start)
                info["lowest"] = min(info["lowest"], ahead)
                if audio is None:
                    if ahead > STREAM_LEAD - STREAM_SLACK:
                        continue
                    audio = bytes(rate // 25)
                    info["late"] += 1
                elif ahead > STREAM_LEAD + STREAM_SLACK:
                    info["trimmed"] += 1
                    continue
                if ready := frames(audio):
                    await response.write(ready)
                sent += len(audio) / rate
            await response.write_eof()
        except (OSError, asyncio.CancelledError):
            # Home Assistant cancels this when the Voice PE hangs up
            self.end(f"{leg.name} stopped playing")
            raise
        finally:
            info["seconds"] = round(time.monotonic() - info["opened"], 1)
        return response

    @callback
    def _on_audio(self, leg: Leg, event: Event) -> None:
        """Pass on audio from a display."""
        self._relay(leg, leg.converter.convert(AudioChunk.from_event(event)).audio)

    @callback
    def _relay(self, leg: Leg, audio: bytes) -> None:
        """Pass one piece of audio to the other side."""
        if not leg.sends or not mic_allowed(self.hass, leg):
            self.end(f"microphone muted on {leg.name}")
            return
        now = time.monotonic()
        leg.chunks += 1
        level = memoryview(audio[: len(audio) // 2 * 2]).cast("h")
        leg.samples += len(level)
        squares = sum(x * x for x in level)
        leg.squares += squares
        leg.loudest = max(leg.loudest, peak(audio))
        if leg.first_audio is None:
            leg.first_audio = now
        if leg.last_audio is not None:
            leg.max_gap = max(leg.max_gap, now - leg.last_audio)
        leg.last_audio = now
        if self.measure and now - self.started < MEASURE_SECONDS:
            leg.kept.append((now, audio))

        peer = leg.peer
        if self.ended.is_set() or not peer.plays:
            return
        if self.mode == MODE_HALF:
            talking = False
            if peer.loud_until > now:
                # Not learned from either, as it may be the other side's echo
                audio = bytes(len(audio))
                leg.muted += len(level) / RATE
                squares = 0
            elif talking := is_talking(leg, squares, len(level), now):
                hold = HALF_HOLD_SECONDS
                if peer.kind == VOICE_PE:
                    hold += HALF_HOLD_VOICE_PE
                leg.talked += min(hold, now + hold - leg.loud_until)
                leg.loud_until = now + hold
            if level:
                peer.played.append((now, (squares / len(level)) ** 0.5))
            self._collect_phrase(leg, audio, talking, now)
        if peer.queue.full():
            peer.queue.get_nowait()
            peer.dropped += 1
        peer.queue.put_nowait(audio)

    @callback
    def _collect_phrase(
        self, leg: Leg, audio: bytes, talking: bool, now: float
    ) -> None:
        """Cut out what somebody says between two pauses, and check it if it is short."""
        if leg.phrase_from is None:
            leg.before.append(audio)
            size = sum(len(part) for part in leg.before)
            while size - len(leg.before[0]) > PHRASE_BEFORE * RATE * WIDTH:
                size -= len(leg.before.popleft())
            if talking:
                leg.phrase_from = leg.phrase_until = now
                leg.phrase.extend(b"".join(leg.before))
                leg.before.clear()
            return
        if talking:
            leg.phrase_until = now
        too_long = leg.phrase_until - leg.phrase_from > PHRASE_SECONDS
        if too_long:
            leg.phrase.clear()
        else:
            leg.phrase.extend(audio)
        if now - leg.phrase_until < PHRASE_QUIET:
            return
        length = leg.phrase_until - leg.phrase_from
        phrase = bytes(leg.phrase)
        leg.phrase.clear()
        leg.phrase_from = None
        if too_long:
            leg.phrases_kept_home += 1
        elif (
            length >= PHRASE_MINIMUM
            and leg.checking < PHRASES_AT_ONCE
            and leg.kind != TEST_SOUND
        ):
            leg.checking += 1
            leg.phrases_sent += 1
            check = asyncio.create_task(self._check_phrase(leg, phrase))
            self.checks.add(check)
            check.add_done_callback(self.checks.discard)

    async def _check_phrase(self, leg: Leg, phrase: bytes) -> None:
        """End the call if a phrase is "hang up"."""
        started = time.monotonic()
        try:
            async with asyncio.timeout(PHRASE_TIMEOUT):
                text, language = await transcribe(self.hass, leg, phrase)
                hang_up = await is_hang_up(self.hass, text, self.wake_words, language)
            if self.measure:
                self.heard.append(
                    (leg.name, round(time.monotonic() - started, 1), text)
                )
            if hang_up:
                self.end(f"hung up by voice in {leg.name}")
        except Exception as err:  # noqa: BLE001
            # The call goes on: the button and the time limit still end it
            _LOGGER.warning("Could not listen for hang up in %s: %s", leg.name, err)
        finally:
            leg.checking -= 1

    async def _send(self, leg: Leg, event: Event) -> None:
        """Send to a display, unless it has reconnected since the call began."""
        if leg.entity._client is not leg.client or not leg.client.can_write_event():  # noqa: SLF001
            self.end(f"{leg.name} disconnected")
            return
        await leg.client.write_event(event)

    async def _play(self, leg: Leg) -> None:
        """Send the other display's audio to this one."""
        timestamp = 0
        try:
            while True:
                audio = await leg.queue.get()
                chunk = AudioChunk(
                    rate=RATE,
                    width=WIDTH,
                    channels=CHANNELS,
                    audio=audio,
                    timestamp=timestamp,
                )
                timestamp += chunk.milliseconds
                await self._send(leg, chunk.event())
        except OSError as err:
            self.end(f"{leg.name} lost: {err}")

    async def _keep_mic_open(self, leg: Leg, stagger: float) -> None:
        """Ask for the microphone, and again before the app closes it."""
        try:
            wait = REARM_SECONDS - stagger
            while True:
                for pause in REARM_RETRIES:
                    await asyncio.sleep(pause)
                    if not mic_allowed(self.hass, leg):
                        self.end(f"microphone muted on {leg.name}")
                        return
                    await self._send(
                        leg, Transcribe(language=self.hass.config.language).event()
                    )
                # Moves the app from its 5 s limit to its 20 s one
                await self._send(leg, VoiceStarted(timestamp=0).event())
                await asyncio.sleep(wait)
                wait = REARM_SECONDS
                await self._send(leg, Event(type="pipeline-ended"))
                leg.rearms += 1
        except OSError as err:
            self.end(f"{leg.name} lost: {err}")

    async def _hang_up(self, leg: Leg) -> bool:
        """Close the microphone and speaker. Returns if the microphone is quiet."""
        if leg.kind == TEST_SOUND:
            return True
        if leg.kind == VOICE_PE:
            return await self._hang_up_voice_pe(leg)
        quiet = True
        try:
            if leg.client is not None and leg.entity._client is leg.client:  # noqa: SLF001
                if leg.plays:
                    await leg.client.write_event(AudioStop().event())
                if leg.handed_over and await self._command_started(leg):
                    # Closing the microphone would cut off the command
                    return True
                # Twice, in case the first crossed with a request for the microphone
                for _ in range(2):
                    await leg.client.write_event(Event(type="pipeline-ended"))
                    await asyncio.sleep(0.4)
                before = leg.chunks
                await asyncio.sleep(0.5)
                quiet = leg.chunks == before
                if not quiet:
                    _LOGGER.warning("Microphone of %s still open", leg.name)
                    leg.entity.device.send_custom_action("interrupt")
        except OSError as err:
            _LOGGER.debug("Could not hang up %s: %s", leg.name, err)
        finally:
            # Uncovers the class's own method again
            leg.entity.__dict__.pop("on_receive_event_callback", None)
        return quiet

    async def _command_started(self, leg: Leg) -> bool:
        """Return if a command follows the wake word. If not, the microphone is ours."""
        for _ in range(20):
            if leg.entity.state != "idle":
                return True
            await asyncio.sleep(0.1)
        return False

    async def _hang_up_voice_pe(self, leg: Leg) -> bool:
        """Stop a Voice PE. Returns if its microphone is quiet."""
        quiet = True
        try:
            if leg.asked and not leg.handed_over:
                # It opens its microphone after speaking, even if the call ended meanwhile
                try:
                    async with asyncio.timeout(OPEN_TIMEOUT):
                        await leg.mic_open.wait()
                except TimeoutError:
                    _LOGGER.debug("%s never opened its microphone", leg.name)
                queue = leg.entity._audio_queue  # noqa: SLF001
                for _ in range(2):
                    self._voice_pe_event(leg, "VOICE_ASSISTANT_RUN_END")
                    await asyncio.sleep(0.6)
                    before = queue.qsize()
                    await asyncio.sleep(0.5)
                    quiet = queue.qsize() == before
                    if quiet:
                        break
                if not quiet:
                    _LOGGER.warning("Microphone of %s still open", leg.name)
                while not queue.empty():
                    queue.get_nowait()
        except Exception as err:  # noqa: BLE001
            _LOGGER.warning("Could not hang up %s: %s", leg.name, err)
            quiet = False
        finally:
            leg.entity.__dict__.pop("async_accept_pipeline_from_satellite", None)
        return quiet

    async def _make_report(self, closed: list[bool]) -> None:
        """Summarise the call."""
        self.report = {
            "ended": self.reason,
            "mode": self.mode,
            "seconds": round(time.monotonic() - self.started, 1) if self.started else 0,
        }
        for leg, quiet in zip(self.legs, closed, strict=True):
            self.report[leg.name] = {
                "mic_chunks": leg.chunks,
                "mic_opened_ms": round((leg.first_audio - self.started) * 1000)
                if leg.first_audio
                else None,
                "mic_longest_gap_ms": round(leg.max_gap * 1000),
                "mic_reopened": leg.rearms,
                "mic_closed": quiet,
                "wake_word": leg.handed_over,
                "playback_chunks_dropped": leg.dropped,
                "mic_level": round((leg.squares / leg.samples) ** 0.5)
                if leg.samples
                else None,
                "mic_loudest": leg.loudest,
            }
            if self.mode == MODE_HALF:
                self.report[leg.name] |= {
                    "room_noise": round(noise_level(leg)),
                    "held_the_floor_s": round(leg.talked, 1),
                    "was_muted_s": round(leg.muted, 1),
                    "phrases_sent": leg.phrases_sent,
                    "phrases_kept_home": leg.phrases_kept_home,
                }
                if self.measure:
                    self.report[leg.name]["trace"] = [
                        (round(when - self.started, 1), level, needed)
                        for when, level, needed in leg.trace
                    ]
            if info := dict(leg.stream):
                asked = info.pop("asked")
                if "opened" in info:
                    info["opened_ms"] = round((info.pop("opened") - asked) * 1000)
                    info["lowest"] = round(info["lowest"], 2)
                self.report[leg.name]["stream"] = info
        if self.measure:
            self.report["wake_words"] = self.wake_words
            self.report["heard"] = self.heard
            try:
                for leg in self.legs:
                    if leg.sends and leg.peer.sends and leg.peer.plays:
                        self.report[f"{leg.name} to {leg.peer.name}"] = (
                            await self.hass.async_add_executor_job(
                                measure, list(leg.kept), list(leg.peer.kept)
                            )
                        )
            except Exception as err:  # noqa: BLE001
                self.report["measure_error"] = str(err)
        _LOGGER.debug("Intercom report: %s", self.report)


def _get_wake_words(hass: HomeAssistant, leg: Leg) -> list[str]:
    """Return the wake words that are chosen on a satellite."""
    if leg.entity is None:
        return []
    return [
        state.state.replace("_", " ")
        for entry in er.async_entries_for_device(
            er.async_get(hass), leg.entity.registry_entry.device_id
        )
        if entry.domain == "select"
        and entry.translation_key in WAKE_WORD_SELECTS
        and (state := hass.states.get(entry.entity_id))
        and state.state.casefold()
        not in ("none", "no_wake_word", "unknown", "unavailable")
    ]


def _get_leg(
    hass: HomeAssistant, entity_id: str, sends: bool, plays: bool, idle: bool = True
) -> Leg:
    """Get a display, or say why it cannot take a call."""
    from homeassistant.components.assist_satellite import (  # noqa: PLC0415
        DOMAIN as SATELLITE_DOMAIN,
    )

    if entity_id == TEST_ENTITY:
        return Leg(entity=None, name="Test sound", sends=sends, plays=False, kind=TEST_SOUND)
    component = hass.data.get("entity_components", {}).get(SATELLITE_DOMAIN)
    entity = component.get_entity(entity_id) if component else None
    kind = entity.platform.platform_name if entity else None
    if kind not in (VACA, VOICE_PE):
        raise DropInError("unsupported", f"{entity_id} cannot take a drop in")
    if kind == VACA:
        name = entity._get_area_name() or entity_id  # noqa: SLF001
        client = entity._client  # noqa: SLF001
        connected = client is not None and client.can_write_event()
    else:
        device = dr.async_get(hass).async_get(entity.registry_entry.device_id)
        area_id = entity.registry_entry.area_id or (device and device.area_id)
        area = ar.async_get(hass).async_get_area(area_id) if area_id else None
        name = area.name if area else entity_id
        connected = entity.available
    if not connected:
        raise DropInError("not_connected", f"{name} is not connected", name)
    if idle and entity.state != "idle":
        raise DropInError("busy", f"{name} is busy", name)
    leg = Leg(entity=entity, name=name, sends=sends, plays=plays, kind=kind)
    for entry in er.async_entries_for_device(
        er.async_get(hass), entity.registry_entry.device_id
    ):
        if entry.domain == "switch" and (
            entry.translation_key == "mute"
            if kind == VACA
            else entry.platform == VOICE_PE and entry.original_name == "Mute"
        ):
            leg.mute_switch = entry.entity_id
        elif entry.domain == "media_player" and entry.platform == VOICE_PE:
            leg.media_player = entry.entity_id
    if kind == VOICE_PE and plays and not leg.media_player:
        raise DropInError("unsupported", f"The {name} has no media player", name)
    if sends and (
        (kind == VACA and entity.device.is_muted) or not mic_allowed(hass, leg)
    ):
        raise DropInError("muted", f"The microphone is muted in the {name}", name)
    return leg


async def _screen(hass: HomeAssistant, leg: Leg, on: bool) -> None:
    """Turn a dark screen on for the call, and off again after it."""
    if on and leg.kind == VACA:
        device_id = leg.entity.registry_entry.device_id
        for entry in er.async_entries_for_device(er.async_get(hass), device_id):
            if entry.domain == "switch" and entry.entity_id.endswith("_screen"):
                state = hass.states.get(entry.entity_id)
                if state and state.state == "off":
                    leg.dark_screen = entry.entity_id
    if leg.dark_screen:
        await hass.services.async_call(
            "switch",
            "turn_on" if on else "turn_off",
            {"entity_id": leg.dark_screen},
            blocking=True,
        )


def _get_navigation(hass: HomeAssistant, leg: Leg) -> tuple[Any, Any] | None:
    """Return what opens views on a display, and its settings."""
    if leg.kind != VACA:
        return None
    from ..devices.navigation import NavigationManager  # noqa: PLC0415, TID252
    from ..helpers import get_config_entry_by_conversation_device_id  # noqa: PLC0415, TID252

    entry = get_config_entry_by_conversation_device_id(
        hass, leg.entity.registry_entry.device_id
    )
    navigation = NavigationManager.get(hass, entry) if entry else None
    return (navigation, entry) if navigation else None


@callback
def _show(call: IntercomCall, leg: Leg, title: str, label: str) -> None:
    """Turn the info view into the call screen: who is on, and a hang up button."""
    if not (found := _get_navigation(call.hass, leg)):
        return
    from ..devices.status import StatusManager  # noqa: PLC0415, TID252
    from ..typed import VAEventType  # noqa: PLC0415, TID252

    navigation, entry = found

    @callback
    def view_opened(event: Any) -> None:
        if event.event_name == VAEventType.VIEW_UPDATE and (
            event.payload.get("path") or ""
        ).endswith(f"/{HANG_UP_PATH}"):
            call.end("hung up")

    if not leg.stop_listening:
        status = StatusManager.get(call.hass, entry)
        leg.was_held = bool(status and status.hold)
        leg.stop_listening = async_dispatcher_connect(
            call.hass, f"{DOMAIN}_{entry.entry_id}_event", view_opened
        )
    dashboard = entry.runtime_data.dashboard.dashboard.strip("/")
    # Smaller letters for a label that would not fit
    button = BUTTON.format(
        size=min(62, round(570 / max(len(label), 1))), label=escape(label)
    )
    navigation.browser_navigate(
        path=navigation.get_view_path(CALL_VIEW) or f"/{dashboard}/{CALL_VIEW}",
        view_data={
            **CALL_LOOK,
            "button_image": f"data:image/svg+xml,{quote(button)}",
            "title": title,
            "message": leg.peer.name,
        },
        # The end of the call closes it. This is for when that goes wrong.
        timeout=call.duration + 60,
    )


@callback
def _hide(hass: HomeAssistant, leg: Leg) -> None:
    """Close the call screen, and leave the info view as it was for other messages."""
    if leg.stop_listening:
        leg.stop_listening()
        leg.stop_listening = None
    if found := _get_navigation(hass, leg):
        from ..devices.status import StatusManager  # noqa: PLC0415, TID252
        from ..typed import VAEvent, VAEventType  # noqa: PLC0415, TID252

        navigation, entry = found
        # A tap holds a view, which would keep a display on the screen of a past call
        status = StatusManager.get(hass, entry)
        if status and status.hold and not leg.was_held:
            status.hold = False
        navigation.navigate_home()
        async_dispatcher_send(
            hass,
            f"{DOMAIN}_{entry.entry_id}_event",
            VAEvent(
                VAEventType.INTENT_UPDATE,
                {
                    "view_data": dict.fromkeys(
                        [*CALL_LOOK, "button_image", "title", "message"], ""
                    )
                },
            ),
        )


async def async_start_call(hass: HomeAssistant, data: dict[str, Any]) -> dict[str, Any]:
    """Start a call. The other room always gets a spoken and a visible notice first."""
    from .intent_handlers.hass_broadcast import _is_do_not_disturb  # noqa: PLC0415

    if data["source"] == data["target"]:
        raise HomeAssistantError("Choose two different satellites")
    if hass.data[DOMAIN].get(DATA_CALL):
        raise DropInError("in_call", "Another drop in is active")

    two_way = data["mode"] != MODE_ONE_WAY
    source = _get_leg(hass, data["source"], sends=True, plays=two_way)
    # Measuring a one way call needs the far microphone, but nobody hears it
    target = _get_leg(
        hass, data["target"], sends=two_way or data["measure"], plays=True
    )
    if _is_do_not_disturb(hass, target.entity.registry_entry.device_id):
        raise DropInError(
            "do_not_disturb",
            f"Do not disturb is on in the {target.name}",
            target.name,
        )

    if VOICE_PE in (source.kind, target.kind) and (
        hass.data[DOMAIN].get(DATA_VIEW) != IntercomStreamView.url
    ):
        hass.http.register_view(IntercomStreamView)
        hass.data[DOMAIN][DATA_VIEW] = IntercomStreamView.url

    call = IntercomCall(hass, source, target, data)
    hass.data[DOMAIN][DATA_CALL] = call
    try:
        notice = await get_text(hass, target, "satellite_call_notice", source.name)
        incoming = await get_text(hass, target, "satellite_call_incoming_title")
        target_button = await get_text(hass, target, "satellite_call_button")
        calling = await get_text(hass, source, "satellite_call_calling_title")
        connected = await get_text(hass, source, "satellite_call_connected_title")
        source_button = await get_text(hass, source, "satellite_call_button")
        for leg in call.legs:
            await _screen(hass, leg, True)
        _show(call, target, incoming, target_button)
        _show(call, source, calling, source_button)
        await hass.services.async_call(
            "assist_satellite",
            "announce",
            {"message": notice},
            blocking=True,
            target={"entity_id": data["target"]},
        )
        if call.ended.is_set():
            raise DropInError("stopped", "The drop in was ended")
        _show(call, source, connected, source_button)
    except BaseException:
        hass.data[DOMAIN].pop(DATA_CALL, None)
        for leg in call.legs:
            _hide(hass, leg)
            await _screen(hass, leg, False)
        raise

    async def _run() -> None:
        try:
            await call.run()
        finally:
            hass.data[DOMAIN].pop(DATA_CALL, None)
            hass.data[DOMAIN]["intercom_last_report"] = call.report
            hass.data[DOMAIN][DATA_ENDED] = (
                time.monotonic(),
                {data["source"], data["target"]},
            )
            for leg in call.legs:
                _hide(hass, leg)
                await _screen(hass, leg, False)

    call.task = hass.async_create_background_task(_run(), "view assist intercom")
    return {"connected": [source.name, target.name], "mode": data["mode"]}


async def async_stop_call(hass: HomeAssistant) -> dict[str, Any]:
    """End the call, if there is one, and return the last report."""
    if call := hass.data[DOMAIN].get(DATA_CALL):
        call.end("stopped")
        if call.task:
            await asyncio.wait([call.task], timeout=10)
    return hass.data[DOMAIN].get("intercom_last_report") or {"ended": "no call"}


def _find_target(hass: HomeAssistant, source: str, area_name: str) -> tuple[str, str]:
    """Return the satellite to call in an area, and the area's name."""
    from ..helpers import get_entity_id_from_conversation_device_id  # noqa: PLC0415, TID252
    from .intent_handlers.hass_broadcast import (  # noqa: PLC0415
        _get_entity_area_id,
        _is_do_not_disturb,
    )

    area = ar.async_get(hass).async_get_area_by_name(area_name)
    if not area:
        raise DropInError("area_not_found", f"No area {area_name}", area_name)
    entities, devices = er.async_get(hass), dr.async_get(hass)
    problems: dict[str, DropInError] = {}
    for entity_id in hass.states.async_entity_ids("assist_satellite"):
        entry = entities.async_get(entity_id)
        if (
            entry is None
            or _get_entity_area_id(devices, entry) != area.id
            or get_entity_id_from_conversation_device_id(hass, entry.device_id) is None
        ):
            continue
        try:
            if entity_id == source:
                raise DropInError("same_room", "Already there", area.name)
            _get_leg(hass, entity_id, sends=True, plays=True)
            if _is_do_not_disturb(hass, entry.device_id):
                raise DropInError("do_not_disturb", "Do not disturb is on", area.name)
        except DropInError as err:
            err.room = area.name
            problems[err.code] = err
        else:
            return entity_id, area.name
    # With several satellites in a room, give the reason that somebody can do most about
    for code in ("do_not_disturb", "muted", "busy", "not_connected", "same_room"):
        if code in problems:
            raise problems[code]
    raise DropInError("no_satellite", f"No satellite in {area.name}", area.name)


@callback
def async_voice_start(hass: HomeAssistant, source: str | None, area_name: str) -> str:
    """Start a call by voice, after the reply is spoken. Returns the area's name.

    Raises DropInError at once if it cannot work, so that the reply can say why.
    """
    data = hass.data[DOMAIN]
    if not source:
        raise DropInError("unsupported", "Not asked on a satellite")
    if data.get(DATA_CALL) or data.get(DATA_WAITING):
        raise DropInError("in_call", "Another drop in is active")
    try:
        # Still busy with this command
        caller = _get_leg(hass, source, sends=True, plays=True, idle=False)
    except DropInError as err:
        if err.code == "muted":
            err.code = "muted_here"
        raise
    target, area = _find_target(hass, source, area_name)

    async def _start() -> None:
        try:
            async with asyncio.timeout(IDLE_TIMEOUT):
                while (state := hass.states.get(source)) and state.state != "idle":
                    await asyncio.sleep(0.1)
            await async_start_call(
                hass,
                START_SCHEMA(
                    {
                        "source": source,
                        "target": target,
                        "mode": MODE_HALF,
                        "duration": MAX_DURATION,
                    }
                ),
            )
        except (HomeAssistantError, TimeoutError, OSError) as err:
            _LOGGER.warning("Drop in on %s failed: %s", area, err)
            if getattr(err, "code", None) != "stopped":
                await hass.services.async_call(
                    "assist_satellite",
                    "announce",
                    {"message": await get_text(hass, caller, "satellite_call_failed", area)},
                    target={"entity_id": source},
                )
        finally:
            data.pop(DATA_WAITING, None)

    data[DATA_WAITING] = (
        hass.async_create_background_task(_start(), "view assist drop in"),
        source,
    )
    return area


@callback
def async_voice_stop(hass: HomeAssistant, source: str | None) -> bool:
    """End the call that a satellite is in. Returns if there was one.

    Only the two satellites in a call can end it. Typing it in the Home Assistant web
    page or app has no satellite, so it does nothing.
    """
    if not source:
        return False
    data = hass.data[DOMAIN]
    if call := data.get(DATA_CALL):
        ids = {leg.entity.entity_id for leg in call.legs if leg.entity}
        if source in ids:
            call.end("hung up")
            return True
        return False
    if (waiting := data.get(DATA_WAITING)) and waiting[1] == source:
        waiting[0].cancel()
        return True
    ended, ids = data.get(DATA_ENDED, (-HANG_UP_SECONDS, set()))
    return source in ids and time.monotonic() - ended < HANG_UP_SECONDS


class IntercomStreamView(HomeAssistantView):
    """Serves a live call to a Voice PE, which cannot sign in."""

    url = STREAM_PATH + "{token}.flac"
    name = "api:view_assist:intercom"
    requires_auth = False

    async def get(self, request: web.Request, token: str) -> web.StreamResponse:
        """Serve the call that the secret address belongs to."""
        hass = request.app[KEY_HASS]
        found = hass.data[DOMAIN].get(DATA_STREAMS, {}).get(token)
        if not found:
            return web.Response(status=404)
        call, leg = found
        return await call.serve(leg, request)


class IntercomManager:
    """Registers the intercom actions."""

    def __init__(self, hass: HomeAssistant, config: Any) -> None:
        """Initialise."""
        self.hass = hass
        self.config = config

    async def async_setup(self) -> bool:
        """Register the actions."""
        for service, handler, schema in (
            (SERVICE_START, self._handle_start, START_SCHEMA),
            (SERVICE_STOP, self._handle_stop, STOP_SCHEMA),
        ):
            self.hass.services.async_register(
                DOMAIN,
                service,
                handler,
                schema=schema,
                supports_response=SupportsResponse.OPTIONAL,
            )
        return True

    async def async_unload(self) -> bool:
        """End any call and remove the actions."""
        if waiting := self.hass.data[DOMAIN].get(DATA_WAITING):
            waiting[0].cancel()
        await async_stop_call(self.hass)
        for service in (SERVICE_START, SERVICE_STOP):
            self.hass.services.async_remove(DOMAIN, service)
        return True

    async def _handle_start(self, call: ServiceCall) -> dict[str, Any]:
        """Start a call."""
        return await async_start_call(self.hass, dict(call.data))

    async def _handle_stop(self, call: ServiceCall) -> dict[str, Any]:
        """End the call and return its report."""
        return await async_stop_call(self.hass)
