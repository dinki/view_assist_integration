"""One game on one satellite: who plays, whose turn it is, the time and the score."""

import asyncio
import contextlib
import logging
import random
from collections.abc import Coroutine
from dataclasses import dataclass
from time import monotonic
from typing import Any

from homeassistant.components.assist_satellite import DOMAIN as ASSIST_SATELLITE_DOMAIN
from homeassistant.components.assist_satellite.entity import AssistSatelliteState
from homeassistant.const import ATTR_ENTITY_ID, STATE_ON
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.dispatcher import async_dispatcher_send

from ...const import DOMAIN, URL_BASE  # noqa: TID252
from ...devices.navigation import NavigationManager  # noqa: TID252
from ...devices.status import StatusManager  # noqa: TID252
from ...helpers import get_mute_switch_entity_id  # noqa: TID252
from ...typed import VAConfigEntry, VAEvent, VAEventType  # noqa: TID252
from ..intercom import DATA_CALL
from ..plugin_game import ANY_CATEGORY
from ..plugins import SOURCE_ERRORS, ViewAssistPlugin, async_render_plugin
from .answers import LETTERS, Words, read_setup, simplify
from .rounds import Round
from .sources import get_round_source

_LOGGER = logging.getLogger(__name__)

MAX_PLAYERS = 6
MAX_QUESTIONS = 20
CHECK_SECONDS = 0.25
IDLE_TIMEOUT = 30
MUTED_CHECK_SECONDS = 1
# How long reading a question may take before the time starts anyway
READ_TIMEOUT = 45
# An answer that was said in time may still have to be turned into text
GRACE_SECONDS = 2.5
REVEAL_SECONDS = 3
SETUP_SECONDS = 180
# The microphone closes sooner than the screen, as nobody may be there
SETUP_LISTEN_SECONDS = 45
FINISHED_SECONDS = 60
FINISHED_LISTEN_SECONDS = 20
ERROR_SECONDS = 6
PAUSE_TIMEOUT = 15 * 60
SOUNDS_URL = f"/{URL_BASE}/js/sounds"

# What was touched, and a value such as the number of a choice
Action = tuple[str, str]


class GameEnd(Exception):
    """The players stopped."""


class GamePaused(Exception):
    """Something more important needs the screen, such as an alarm or a call."""


@dataclass
class Player:
    """Someone who plays."""

    name: str
    score: int = 0


class GameSession:
    """Runs a game from the first screen to the last."""

    _points_per_round = 1

    def __init__(
        self,
        hass: HomeAssistant,
        entry: VAConfigEntry,
        plugin: ViewAssistPlugin,
        category: str = "",
        players: int = 0,
    ) -> None:
        """Initialise."""
        self.hass = hass
        self.entry = entry
        self.plugin = plugin
        self._satellite_id: str = entry.runtime_data.core.mic_device
        self._text = plugin.text
        self._words = Words(plugin.text.get("words") or {})
        self._source = get_round_source(hass, plugin, entry)
        self._category = category or ANY_CATEGORY
        self._count = max(1, min(players, MAX_PLAYERS))
        self._skip_setup = bool(category or players)
        self._asked = ""
        self._last_said: dict[str, str] = {}
        self._questions = self._get_number("questions", 5, 1, MAX_QUESTIONS)
        self._seconds = self._get_number("seconds", 20, 5, 120)
        self._chosen_names: list[str] = []
        # The part of the setup screen that is open, if the plugin has parts
        self._page = ""
        self._players: list[Player] = []
        # How many questions everyone got
        self._each = 0
        self._turn: Player | None = None
        self._actions: asyncio.Queue[Action] = asyncio.Queue()
        self._listening: asyncio.Task[str | None] | None = None
        self._state: dict[str, Any] = {"phase": "loading"}
        self._html = ""
        self._visible = False
        self._ends_at: float | None = None

    def _get_number(self, key: str, default: int, low: int, high: int) -> int:
        """Return a setting that is a number."""
        try:
            return max(low, min(int(self.plugin.settings.get(key, default)), high))
        except (TypeError, ValueError):
            return default

    def _say_text(self, key: str, **values: Any) -> str:
        """Return a text from the sentence file with its values.

        Of a list it is one by chance, but never the same one twice in a row.
        """
        text = self._text.get(key, "")
        if isinstance(text, list):
            last = self._last_said.get(key)
            text = random.choice([item for item in text if item != last] or text or [""])
            self._last_said[key] = text
        return str(text).format(**values).strip()

    @property
    def _household(self) -> list[str]:
        """Return the names that were saved in the settings."""
        names = self.plugin.settings.get("names") or []
        return [str(name).strip() for name in names if str(name).strip()]

    # What the display sends

    def handle_action(self, action: str, value: str) -> None:
        """Handle a touch of a button."""
        self._actions.put_nowait((action, value))

    def send(self) -> None:
        """Send the screen to the display, also when it has connected again."""
        remaining = (
            None if self._ends_at is None else max(0, self._ends_at - monotonic())
        )
        async_dispatcher_send(
            self.hass,
            f"{DOMAIN}_{self.entry.entry_id}_event",
            VAEvent(
                VAEventType.GAME,
                {
                    "visible": self._visible,
                    "html": self._html if self._visible else "",
                    "remaining": remaining,
                    "seconds": self._seconds,
                },
            ),
        )

    async def _show(self, phase: str | None = None, **state: Any) -> None:
        """Show a screen, or change the one that is there."""
        if phase:
            self._state = {"phase": phase}
            self._ends_at = None
        self._state |= state
        best = max((player.score for player in self._players), default=0)
        values = {
            "players": [
                {
                    "name": player.name,
                    "score": player.score,
                    "is_turn": player is self._turn,
                    "is_winner": player.score == best > 0,
                }
                for player in self._players
            ],
            "category": self._get_category_name(self._category),
            "questions_each": self._questions,
            "heard": "",
            "result": "",
            "is_muted": self._is_muted,
            **self._state,
        }
        self._html = await async_render_plugin(self.hass, self.plugin, values)
        self._visible = True
        self.send()

    def _hide(self) -> None:
        """Take the game off the screen."""
        self._visible = False
        self.send()

    @property
    def _category_names(self) -> dict[str, list[str]]:
        """Return what can be said for each category."""
        return (self._text.get("categories") or {}) | self._source.category_names

    def _find_category(self) -> bool:
        """Find what was asked for, such as the name of a playlist."""
        known = (ANY_CATEGORY, *self._source.categories)
        if self._category not in known:
            names = {key: self._category_names.get(key) or [] for key in known}
            found = read_setup(self._category, self._words, names, []).category
            self._category = found or self._category
        return self._category in known

    @property
    def _pages(self) -> dict[str, list[str]]:
        """Return the parts of the setup screen, and what can be said to open them."""
        return self._text.get("pages") or {}

    def _find_page(self, heard: str) -> str | None:
        """Return the part of the setup screen that was asked for."""
        return read_setup(heard, self._words, self._pages, []).category

    def _get_category_name(self, category: str) -> str:
        """Return what a category is called."""
        words = self._category_names.get(category) or []
        return str(words[0]) if words else category

    # Speaking and listening

    @property
    def _is_muted(self) -> bool:
        """Return if the microphone is off. Home Assistant would open it anyway."""
        switch = get_mute_switch_entity_id(self.hass, self._satellite_id)
        return bool(switch) and self.hass.states.is_state(switch, STATE_ON)

    async def _wait_until_idle(self) -> None:
        """Wait until the satellite has finished what it is saying."""
        with contextlib.suppress(TimeoutError):
            async with asyncio.timeout(IDLE_TIMEOUT):
                while (
                    state := self.hass.states.get(self._satellite_id)
                ) and state.state != AssistSatelliteState.IDLE:
                    self._check_paused()
                    await asyncio.sleep(0.1)

    async def _play(self, message: str, sound: str) -> None:
        """Say something, or play a sound if the questions are not read aloud."""
        await self._stop_listening()
        if self.plugin.settings.get("read_question", True) and message:
            await self._announce(message=message)
        else:
            await self._announce(media_id=f"{SOUNDS_URL}/{sound}.wav")

    async def _announce(self, **what: str) -> None:
        """Play something on the satellite, without listening after it."""
        try:
            async with asyncio.timeout(IDLE_TIMEOUT):
                await self.hass.services.async_call(
                    ASSIST_SATELLITE_DOMAIN,
                    "announce",
                    {ATTR_ENTITY_ID: self._satellite_id, "preannounce": False, **what},
                    blocking=True,
                )
        except (HomeAssistantError, OSError, TimeoutError) as err:
            _LOGGER.debug("Could not speak on %s: %s", self._satellite_id, err)

    def _listen(self, message: str = "", media_id: str = "") -> None:
        """Say or play something, and open the microphone without a wake word."""
        what = (
            {"question": message}
            if message
            else {"question_media_id": media_id or f"{SOUNDS_URL}/silence.wav"}
        )

        async def ask() -> str | None:
            if self._is_muted:
                if message:
                    await self._announce(message=message)
                elif media_id:
                    await self._announce(media_id=media_id)
                await asyncio.sleep(MUTED_CHECK_SECONDS)
                return None
            try:
                answer = await self.hass.services.async_call(
                    ASSIST_SATELLITE_DOMAIN,
                    "ask_question",
                    {ATTR_ENTITY_ID: self._satellite_id, "preannounce": False, **what},
                    blocking=True,
                    return_response=True,
                )
            except (HomeAssistantError, OSError) as err:
                # Nothing was said, or the satellite is busy or gone
                _LOGGER.debug("No answer on %s: %s", self._satellite_id, err)
                await asyncio.sleep(0.5)
                return None
            return (answer.get("sentence") or "").strip() or None

        self._listening = self.entry.async_create_background_task(
            self.hass, ask(), "view_assist_game_listen"
        )

    async def _stop_listening(self) -> None:
        """Close the microphone."""
        if task := self._listening:
            self._listening = None
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task

    def _take_heard(self, choices: tuple[str, ...] = ()) -> str | None:
        """Return what was said, once there is something."""
        if not self._listening or not self._listening.done():
            return None
        task, self._listening = self._listening, None
        heard = None if task.cancelled() else task.result()
        if self._is_muted:
            return None
        if heard:
            # "The End" can be the answer too
            is_choice = simplify(heard) in map(simplify, choices)
            if not is_choice and self._words.is_any("end", heard):
                raise GameEnd
        return heard

    def _take_action(self) -> Action | None:
        """Return the next button that was touched."""
        try:
            action = self._actions.get_nowait()
        except asyncio.QueueEmpty:
            return None
        if action[0] == "end":
            raise GameEnd
        return action

    def _forget_actions(self) -> None:
        """Leave out touches that were meant for the screen before this one."""
        while self._take_action():
            pass

    @property
    def _is_interrupted(self) -> bool:
        """Return if an alarm or a call needs the satellite."""
        sm = StatusManager.get(self.hass, self.entry)
        call = self.hass.data[DOMAIN].get(DATA_CALL)
        return bool((sm and sm.alarm_sounding) or call)

    def _check_paused(self) -> None:
        """Stop what is going on if something else needs the satellite."""
        if self._is_interrupted:
            raise GamePaused

    async def _with_pauses(self, step: Any) -> Any:
        """Run a part of the game, and again if it was interrupted."""
        while True:
            try:
                self._check_paused()
                return await step()
            except GamePaused:
                _LOGGER.debug("The game on %s is paused", self._satellite_id)
                await self._stop_listening()
                self._hide()
                try:
                    async with asyncio.timeout(PAUSE_TIMEOUT):
                        while self._is_interrupted:
                            await asyncio.sleep(1)
                except TimeoutError as err:
                    raise GameEnd from err
                await asyncio.sleep(1)

    async def _wait(self, step: Coroutine[Any, Any, Any], seconds: float) -> None:
        """Do something for at least a number of seconds, unless the game ends."""
        task = self.entry.async_create_background_task(
            self.hass, step, "view_assist_game_step"
        )
        end = monotonic() + seconds
        try:
            while not task.done() or monotonic() < end:
                self._take_action()
                self._check_paused()
                await asyncio.sleep(CHECK_SECONDS)
        finally:
            task.cancel()

    # The game

    async def async_run(self) -> None:
        """Play until the players stop."""
        sm = StatusManager.get(self.hass, self.entry)
        sm.game_active = True
        try:
            if self._skip_setup:
                self._create_players()
            await self._show("loading")
            await self._wait_until_idle_or_pause()
            await self._source.async_prepare()
            if not self._find_category():
                # Shows what was asked for, and what there is
                self._asked = self._get_category_name(self._category)
                self._category = ANY_CATEGORY
                self._skip_setup = False
            if not self._skip_setup:
                await self._with_pauses(self._set_up)
            while True:
                await self._play_game()
                if not await self._with_pauses(self._finish):
                    break
        except GameEnd:
            _LOGGER.debug("The game on %s was ended", self._satellite_id)
        except SOURCE_ERRORS as err:
            _LOGGER.warning("The game %s failed: %s", self.plugin.name, err)
            with contextlib.suppress(GameEnd, GamePaused, *SOURCE_ERRORS):
                await self._show("error")
                await self._wait(
                    self._play(self._say_text("say_error"), "wrong"), ERROR_SECONDS
                )
        finally:
            sm.game_active = False
            if self._listening:
                self._listening.cancel()
            self._hide()
            # Goes home, whatever was opened under the game
            sm.register_activity()
            if nm := NavigationManager.get(self.hass, self.entry):
                nm.navigate_home()

    async def _wait_until_idle_or_pause(self) -> None:
        """Wait for the spoken reply to the command that started the game."""
        # The reply starts only after the command was handled
        await asyncio.sleep(0.5)
        with contextlib.suppress(GamePaused):
            await self._wait_until_idle()

    def _create_players(self) -> None:
        """Make the players, with their names if those were chosen."""
        names = self._chosen_names or [
            f"{self._text.get('player', '')} {number}".strip()
            for number in range(1, self._count + 1)
        ]
        self._players = [Player(name) for name in names]

    async def _show_setup(self, heard: str = "") -> None:
        """Show the choices for a game."""
        await self._show(
            "setup",
            heard=heard,
            count=self._count,
            max_players=MAX_PLAYERS,
            max_questions=MAX_QUESTIONS,
            page=self._page,
            household=[
                {"name": name, "is_playing": name in self._chosen_names}
                for name in self._household[:MAX_PLAYERS]
            ],
            categories=[
                {
                    "id": category,
                    "name": self._get_category_name(category),
                    "is_chosen": category == self._category,
                    "size": self._source.category_sizes.get(category),
                }
                for category in (ANY_CATEGORY, *self._source.categories)
            ],
        )

    async def _set_up(self) -> None:
        """Let the players choose, by touch or by voice."""
        self._players = []
        self._turn = None
        self._forget_actions()
        await self._show_setup(self._asked)
        question = ""
        if self.plugin.settings.get("read_question", True):
            question = self._say_text("say_setup")
        self._listen(question)
        now = monotonic()
        end, listen_end = now + SETUP_SECONDS, now + SETUP_LISTEN_SECONDS
        while monotonic() < end:
            self._check_paused()
            used = None
            if action := self._take_action():
                if action[0] == "start":
                    break
                self._choose(*action)
                used = ""
            elif self._listening and self._listening.done():
                if heard := self._take_heard():
                    request = read_setup(
                        heard,
                        self._words,
                        self._category_names,
                        self._household,
                    )
                    if not request.has_choice and (page := self._find_page(heard)):
                        # Not a start, as "go back" has a word for that in it
                        self._page = page
                        request.start = False
                        heard = ""
                    if request.category:
                        # Shows what was chosen, and not a part without it
                        self._page = ""
                    self._category = request.category or self._category
                    self._questions = min(
                        request.questions or self._questions, MAX_QUESTIONS
                    )
                    if request.names:
                        self._chosen_names = request.names[:MAX_PLAYERS]
                    elif request.players:
                        self._count = max(1, min(request.players, MAX_PLAYERS))
                        self._chosen_names = []
                    if request.start:
                        break
                    used = "" if request.is_understood else heard
            if used is not None:
                await self._show_setup(used)
                now = monotonic()
                end, listen_end = now + SETUP_SECONDS, now + SETUP_LISTEN_SECONDS
            if not self._listening and monotonic() < listen_end:
                self._listen()
            await asyncio.sleep(CHECK_SECONDS)
        else:
            raise GameEnd
        await self._stop_listening()
        self._create_players()

    def _choose(self, action: str, value: str) -> None:
        """Handle a button on the setup screen."""
        if action == "category" and value in (ANY_CATEGORY, *self._source.categories):
            self._category = value
        elif action == "page" and value in self._pages:
            self._page = value
        elif action == "players" and value.isdecimal():
            self._count = max(1, min(int(value), MAX_PLAYERS))
            self._chosen_names = []
        elif action == "questions" and value.isdecimal():
            self._questions = max(1, min(int(value), MAX_QUESTIONS))
        elif action == "name" and value in self._household:
            if value in self._chosen_names:
                self._chosen_names.remove(value)
            elif len(self._chosen_names) < MAX_PLAYERS:
                self._chosen_names.append(value)

    async def _play_game(self) -> None:
        """Ask every player as many questions."""
        self._create_players()
        self._turn = None
        await self._show("loading")
        rounds = await self._source.async_get_rounds(
            self._category, self._questions * len(self._players)
        )
        # A small category can have less, and then everyone gets as many
        self._each = each = len(rounds) // len(self._players)
        if not each:
            raise ValueError("There are not enough questions")
        for number in range(each):
            for index, player in enumerate(self._players):
                self._turn = player
                item = rounds[number * len(self._players) + index]

                async def play(item: Round = item, number: int = number) -> None:
                    await self._play_round(item, number + 1, each)

                await self._with_pauses(play)

    async def _play_round(self, item: Round, number: int, total: int) -> None:
        """Ask one question and show what was right."""
        player = self._turn
        self._forget_actions()

        def describe(chosen: int | None, is_over: bool) -> list[dict[str, Any]]:
            return [
                {
                    "index": index,
                    "letter": LETTERS[index],
                    "text": choice,
                    "is_right": is_over and index == item.right,
                    "is_chosen": index == chosen,
                }
                for index, choice in enumerate(item.choices)
            ]

        await self._show(
            "question",
            question=item.question,
            choices=describe(None, False),
            question_category=self._get_category_name(item.category),
            number=number,
            total=total,
        )
        chosen = await self._ask(player, item)
        is_right = chosen == item.right
        player.score += is_right
        answer = item.choices[item.right]
        result = "right" if is_right else "time_up" if chosen is None else "wrong"
        self._ends_at = None
        await self._show(
            result=result,
            heard="",
            answer=answer,
            choices=describe(chosen, True),
        )
        try:
            await self._wait(
                self._play(self._say_text(f"say_{result}", answer=answer), result),
                REVEAL_SECONDS,
            )
        except GamePaused:
            # This question is done, so the pause is for the next one
            _LOGGER.debug("Paused after a question")

    async def _ask(self, player: Player, item: Round) -> int | None:
        """Return the choice of a player, or nothing if the time is up."""
        await self._wait_until_idle()
        self._listen(self._get_question_speech(player, item))
        read_end = monotonic() + READ_TIMEOUT
        while True:
            self._check_paused()
            if (action := self._take_action()) and action[0] == "answer":
                if action[1].isdecimal() and int(action[1]) < len(item.choices):
                    return int(action[1])
            now = monotonic()
            is_heard = self._listening is not None and self._listening.done()
            if self._ends_at is None and (
                is_heard or now > read_end or self._is_microphone_open
            ):
                # The time starts once the question has been read
                self._ends_at = now + self._seconds
                self.send()
            if is_heard and (heard := self._take_heard(item.choices)):
                chosen = self._words.find_choice(heard, list(item.choices))
                if chosen is not None:
                    return chosen
                await self._show(heard=heard)
            if self._ends_at is not None:
                if now > self._ends_at + (GRACE_SECONDS if self._listening else 0):
                    return None
                if not self._listening and now < self._ends_at:
                    self._listen()
            await asyncio.sleep(0.1)

    @property
    def _is_microphone_open(self) -> bool:
        """Return if the satellite listens."""
        state = self.hass.states.get(self._satellite_id)
        return bool(state and state.state == AssistSatelliteState.LISTENING)

    def _get_question_speech(self, player: Player, item: Round) -> str:
        """Return what is read aloud for a question."""
        settings = self.plugin.settings
        if not settings.get("read_question", True):
            return ""
        parts = []
        if len(self._players) > 1:
            parts.append(self._say_text("say_turn", player=player.name))
        parts.append(item.question)
        if settings.get("read_choices", False):
            parts += [
                f"{letter}: {choice}."
                for letter, choice in zip(LETTERS, item.choices, strict=False)
            ]
        return " ".join(parts)

    async def _finish(self) -> bool:
        """Show who won. Returns if they want to play again."""
        self._turn = None
        self._forget_actions()
        best = max(player.score for player in self._players)
        winners = [player.name for player in self._players if player.score == best]
        if len(self._players) == 1:
            title = self._say_text("say_score", score=best, total=self._each * self._points_per_round)
        elif not best:
            title = self._say_text("say_no_winner")
        elif len(winners) == 1:
            title = self._say_text("say_winner", player=winners[0], score=best)
        else:
            names = f" {self._text.get('and', '')} ".join(winners)
            title = self._say_text("say_tie", players=names, score=best)
        await self._show("finished", title=title)
        await self._play(title, "finished")
        now = monotonic()
        end, listen_end = now + FINISHED_SECONDS, now + FINISHED_LISTEN_SECONDS
        self._listen()
        while monotonic() < end:
            self._check_paused()
            if (action := self._take_action()) and action[0] == "again":
                await self._stop_listening()
                return True
            if self._listening and self._listening.done():
                heard = self._take_heard()
                if heard and self._words.is_any("again", heard):
                    return True
                if heard and self._words.is_any("done", heard):
                    return False
                if monotonic() < listen_end:
                    self._listen()
            await asyncio.sleep(CHECK_SECONDS)
        return False
