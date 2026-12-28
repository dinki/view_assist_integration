"""Calendar changes by voice, with a spoken confirmation before each one.

Home Assistant only keeps listening after a local command if it is asked to, so the
questions run in a background task once the satellite has finished that command.
"""

import asyncio
import datetime as dt
import json
import logging
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from homeassistant.components.assist_satellite import DOMAIN as ASSIST_SATELLITE_DOMAIN
from homeassistant.components.assist_satellite import AssistSatelliteEntityFeature
from homeassistant.components.assist_satellite.entity import AssistSatelliteState
from homeassistant.components.calendar import CalendarEntity, CalendarEvent
from homeassistant.components.calendar.const import DATA_COMPONENT
from homeassistant.components.conversation import HOME_ASSISTANT_AGENT, async_converse
from homeassistant.const import ATTR_ENTITY_ID, ATTR_SUPPORTED_FEATURES
from homeassistant.core import Context, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

from ...const import CONF_CALENDAR, DOMAIN  # noqa: TID252
from ...devices.navigation import NavigationManager  # noqa: TID252
from ...typed import VAConfigEntry, VATimeFormat  # noqa: TID252
from .parser import EventRequest, parse_event, parse_length, parse_time
from .speech import CalendarSpeech

_LOGGER = logging.getLogger(__name__)

SEARCH_DAYS = 90
MAX_CHOICES = 3
# How long the first command may take to finish speaking
IDLE_TIMEOUT = 30
# Covers speaking the question, listening and turning the answer into text
ANSWER_TIMEOUT = 90


class DialogEnd(Exception):
    """Ends a dialog without a change. The message, if any, is spoken."""

    def __init__(self, message: str | None = None) -> None:
        """Initialise."""
        super().__init__(message)
        self.message = message


@dataclass
class Answer:
    """An answer to a question."""

    id: str | None
    sentence: str


@dataclass
class CalendarChoice:
    """A calendar that a command may use."""

    entity_id: str
    name: str
    names: list[str]


def get_calendar(hass: HomeAssistant, entity_id: str) -> CalendarEntity:
    """Return a calendar entity."""
    if (entity := hass.data[DATA_COMPONENT].get_entity(entity_id)) is None:
        raise HomeAssistantError(f"Calendar {entity_id} is not available")
    return entity


async def get_events(
    hass: HomeAssistant, entity_id: str, start: dt.datetime, end: dt.datetime
) -> list[CalendarEvent]:
    """Return a calendar's events between two times, in order."""
    events = await get_calendar(hass, entity_id).async_get_events(hass, start, end)
    return sorted(events, key=lambda event: event.start_datetime_local)


def find_events(events: list[CalendarEvent], title: str) -> list[CalendarEvent]:
    """Return the events that fit a spoken title, one for each repeating event."""

    def words(text: str) -> list[str]:
        cleaned = "".join(c if c.isalnum() or c == "'" else " " for c in text.lower())
        return [w for w in cleaned.replace("'", "").split() if w not in ("the", "a")]

    wanted = words(title)
    unique: dict[Any, CalendarEvent] = {}
    for event in events:
        unique.setdefault(event.uid or id(event), event)
    exact = [e for e in unique.values() if words(e.summary) == wanted]
    if exact or not wanted:
        return exact
    return [e for e in unique.values() if set(wanted) <= set(words(e.summary))]


class CalendarDialogManager:
    """Runs the questions for calendar commands, one dialog per satellite."""

    @classmethod
    def get(cls, hass: HomeAssistant) -> CalendarDialogManager | None:
        """Get the instance for the master config entry."""
        try:
            return hass.data[DOMAIN][cls.__name__]
        except KeyError:
            return None

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialise."""
        self.hass = hass
        self.config = config
        self.speech = CalendarSpeech({})
        self._tasks: dict[str, asyncio.Task] = {}

    async def async_setup(self) -> bool:
        """Load the spoken text."""
        self.speech = CalendarSpeech(
            await self.hass.async_add_executor_job(
                self._load_language_pack, self.hass.config.language
            )
        )
        return True

    async def async_unload(self) -> bool:
        """Stop all dialogs."""
        for task in list(self._tasks.values()):
            task.cancel()
        self._tasks.clear()
        return True

    def _load_language_pack(self, language: str) -> dict[str, Any]:
        """Load the spoken text, in English if there is no translation."""
        path = Path(
            self.hass.config.path("custom_components", DOMAIN),
            "translations",
            "calendar",
        )
        file = path / f"{language.split('-', 1)[0]}.json"
        if not file.is_file():
            file = path / "en.json"
        return json.loads(file.read_text(encoding="utf-8"))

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
        self,
        flow: type[CalendarDialog],
        satellite_id: str,
        device_id: str | None,
        entry: VAConfigEntry | None,
        **kwargs: Any,
    ) -> None:
        """Start a dialog. It replaces one still open on the same satellite."""
        if task := self._tasks.get(satellite_id):
            task.cancel()
        dialog = flow(self, satellite_id, device_id, entry)
        task = self.config.async_create_background_task(
            self.hass, dialog.async_start(**kwargs), f"{DOMAIN} calendar dialog"
        )
        self._tasks[satellite_id] = task

        @callback
        def _done(done: asyncio.Task) -> None:
            if self._tasks.get(satellite_id) is done:
                del self._tasks[satellite_id]

        task.add_done_callback(_done)


class CalendarDialog:
    """Base for a dialog about a calendar."""

    def __init__(
        self,
        manager: CalendarDialogManager,
        satellite_id: str,
        device_id: str | None,
        entry: VAConfigEntry | None,
    ) -> None:
        """Initialise."""
        self.manager = manager
        self.hass = manager.hass
        self.speech = manager.speech
        self.satellite_id = satellite_id
        self.device_id = device_id
        self.entry = entry
        self.calendar: CalendarChoice | None = None

    @property
    def h24(self) -> bool:
        """Return whether the device uses a 24 hour clock."""
        return uses_24_hours(self.entry)

    async def async_start(self, **kwargs: Any) -> None:
        """Run the dialog and speak how it ended."""
        try:
            await self._wait_until_idle()
            await self.async_run(**kwargs)
        except DialogEnd as end:
            if end.message:
                await self.say(end.message)
        # Calendar integrations can raise the errors of their own library here, and
        # the user must hear that the change was not made
        except Exception:
            _LOGGER.exception("Calendar command failed on %s", self.satellite_id)
            await self.say(self.speech.text("failed"))

    async def async_run(self, **kwargs: Any) -> None:
        """Run the dialog."""
        raise NotImplementedError

    async def _wait_until_idle(self) -> None:
        """Wait until the satellite has finished the command that started this."""
        async with asyncio.timeout(IDLE_TIMEOUT):
            while (
                state := self.hass.states.get(self.satellite_id)
            ) and state.state != AssistSatelliteState.IDLE:
                await asyncio.sleep(0.1)

    async def say(self, message: str) -> None:
        """Speak a message."""
        try:
            await self.hass.services.async_call(
                ASSIST_SATELLITE_DOMAIN,
                "announce",
                {
                    ATTR_ENTITY_ID: self.satellite_id,
                    "message": message,
                    "preannounce": False,
                },
                blocking=True,
            )
        except HomeAssistantError:
            _LOGGER.warning("Could not speak on %s", self.satellite_id)

    async def ask(self, question: str, answers: str | None = None) -> Answer:
        """Ask a question. No reply ends the dialog."""
        data = {
            ATTR_ENTITY_ID: self.satellite_id,
            "question": question,
            "preannounce": False,
        }
        if answers:
            data["answers"] = self.speech.answers(answers)
        try:
            async with asyncio.timeout(ANSWER_TIMEOUT):
                result = await self.hass.services.async_call(
                    ASSIST_SATELLITE_DOMAIN,
                    "ask_question",
                    data,
                    blocking=True,
                    return_response=True,
                )
        except (HomeAssistantError, TimeoutError) as err:
            _LOGGER.debug("No reply on %s: %s", self.satellite_id, err)
            raise DialogEnd from err

        result = result.get(self.satellite_id, result)
        return Answer(result.get("id"), (result.get("sentence") or "").strip())

    async def ask_until[T](
        self,
        question: str,
        understand: Callable[[Answer], T | None],
        answers: str | None = None,
    ) -> T:
        """Ask a question, and once more if the answer is not clear."""
        for prompt in (question, self.speech.text("ask_again", question=question)):
            answer = await self.ask(prompt, answers)
            if (value := understand(answer)) is not None:
                return value
            if self.speech.is_cancel(answer.sentence):
                raise DialogEnd(self.speech.text("cancelled"))
        raise DialogEnd(self.speech.text("not_understood"))

    async def confirm(self, question: str) -> None:
        """Ask for a yes. Anything else ends the dialog without a change."""
        if not await self.ask_until(
            question, lambda a: {"yes": True, "no": False}.get(a.id), "confirm"
        ):
            raise DialogEnd(self.speech.text("cancelled"))

    async def choose_calendar(self, choices: list[CalendarChoice]) -> CalendarChoice:
        """Ask which calendar to use."""

        def understand(answer: Answer) -> CalendarChoice | None:
            said = self.speech.strip_calendar_words(answer.sentence)
            for choice in choices:
                if said in map(self.speech.strip_calendar_words, choice.names):
                    return choice
            return None

        if len(choices) == 1:
            return choices[0]
        names = self.speech.join([c.name for c in choices], "or")
        return await self.ask_until(
            self.speech.text("which_calendar", calendars=names), understand
        )

    def _show(self, day: dt.date) -> None:
        """Show the calendar from a day on."""
        if not self.calendar or not self.entry:
            return
        if nm := NavigationManager.get(self.hass, self.entry):
            nm.navigate_to_view(
                view=CONF_CALENDAR, view_data=build_view_data(self.calendar, day)
            )


class AddEventDialog(CalendarDialog):
    """Asks for what is missing, confirms and adds an event."""

    async def async_run(
        self,
        sentence: str,
        calendar: CalendarChoice | None,
        choices: list[CalendarChoice],
    ) -> None:
        """Add an event."""
        now = dt_util.now()
        request = parse_event(sentence, now)
        self.calendar = calendar or await self.choose_calendar(choices)
        self._show(request.day or now.date())
        await self._complete(request, now)

        event = self._build_event(request)
        self._show(request.day)

        when = self.speech.when(event, now.date(), self.h24)
        details = {
            "title": event.summary,
            "calendar": self.calendar.name,
            "when": when,
            "repeat": self.speech.repeat(event.rrule),
        }
        question = self.speech.text("confirm_add", **details)
        if overlaps := await self._get_overlaps(event):
            question = self.speech.text(
                "confirm_add_overlap",
                **details,
                overlaps=self.speech.join(
                    [
                        self.speech.short_event(e, self.h24)
                        for e in overlaps[:MAX_CHOICES]
                    ]
                ),
            )
        await self.confirm(question)

        data: dict[str, Any] = {
            "dtstart": event.start,
            "dtend": event.end,
            "summary": event.summary,
        }
        if event.rrule:
            data["rrule"] = event.rrule
        await get_calendar(self.hass, self.calendar.entity_id).async_create_event(
            **data
        )
        self._show(request.day)
        await self.say(self.speech.text("added", **details))

    async def _complete(self, request: EventRequest, now: dt.datetime) -> None:
        """Ask for each part of the event that was not said."""
        if not request.title:
            request.title = await self.ask_until(
                self.speech.text("which_title"),
                lambda a: (
                    None
                    if not a.sentence or self.speech.is_cancel(a.sentence)
                    else a.sentence[:1].upper() + a.sentence[1:].rstrip(".")
                ),
            )

        if request.day is None:
            found = await self.ask_until(
                self.speech.text("which_day", title=request.title),
                lambda a: (
                    r if (r := parse_event(a.sentence, now)).day is not None else None
                ),
            )
            request.day = found.day
            request.time = request.time or found.time
            request.length = request.length or found.length
            request.all_day = request.all_day or found.all_day

        if request.time is None and not request.all_day:

            def understand(answer: Answer) -> EventRequest | None:
                if self.speech.is_all_day(answer.sentence):
                    return EventRequest(all_day=True)
                found = parse_time(answer.sentence, now)
                return found if found.time or found.all_day else None

            found = await self.ask_until(self.speech.text("which_time"), understand)
            request.time = found.time
            request.all_day = found.all_day
            request.length = request.length or found.length

        if request.length is None and not request.all_day:
            request.length = await self.ask_until(
                self.speech.text("which_length"), lambda a: parse_length(a.sentence)
            )

    def _build_event(self, request: EventRequest) -> CalendarEvent:
        """Build the event to add."""
        if request.all_day:
            days = max(1, request.length.days) if request.length else 1
            start: dt.date = request.day
            end: dt.date = start + dt.timedelta(days=days)
        else:
            start = dt.datetime.combine(
                request.day, request.time, dt_util.get_default_time_zone()
            )
            # Add in UTC so that the length is right across a clock change
            end = dt_util.as_local(dt_util.as_utc(start) + request.length)
        return CalendarEvent(
            start=start, end=end, summary=request.title, rrule=request.rrule
        )

    async def _get_overlaps(self, event: CalendarEvent) -> list[CalendarEvent]:
        """Return timed events at the same time. All day events do not count."""
        if event.all_day:
            return []
        events = await get_events(
            self.hass, self.calendar.entity_id, event.start, event.end
        )
        return [
            e
            for e in events
            if not e.all_day
            and e.start_datetime_local < event.end
            and e.end_datetime_local > event.start
        ]


class RemoveEventDialog(CalendarDialog):
    """Finds an event, confirms and removes it."""

    async def async_run(
        self,
        sentence: str,
        calendar: CalendarChoice | None,
        choices: list[CalendarChoice],
    ) -> None:
        """Remove an event."""
        now = dt_util.now()
        request = parse_event(sentence, now)
        self.calendar = calendar or await self.choose_calendar(choices)
        self._show(request.day or now.date())

        matches = await self._find(request, now)
        event = await self._choose_event(matches, now)
        day = event.start_datetime_local.date()
        self._show(day)

        whole_series = False
        if event.recurrence_id or event.rrule:
            answer = await self.ask_until(
                self.speech.text("one_or_all", title=event.summary),
                lambda a: a.id,
                "one_or_all",
            )
            if answer == "no":
                raise DialogEnd(self.speech.text("cancelled"))
            whole_series = answer == "all"

        details = {
            "title": event.summary,
            "calendar": self.calendar.name,
            "when": self.speech.when(event, now.date(), self.h24),
        }
        await self.confirm(
            self.speech.text(
                "confirm_remove_all" if whole_series else "confirm_remove", **details
            )
        )
        await get_calendar(self.hass, self.calendar.entity_id).async_delete_event(
            event.uid, recurrence_id=None if whole_series else event.recurrence_id
        )
        self._show(day)
        await self.say(
            self.speech.text("removed_all" if whole_series else "removed", **details)
        )

    async def _find(
        self, request: EventRequest, now: dt.datetime
    ) -> list[CalendarEvent]:
        """Return the events that fit the request."""
        start, end = now, now + dt.timedelta(days=SEARCH_DAYS)
        # A time without a day was not a request for a certain day
        if request.day and (request.day != now.date() or not request.time):
            start = max(now, dt_util.start_of_local_day(request.day))
            end = dt_util.start_of_local_day(request.day + dt.timedelta(days=1))
        events = await get_events(self.hass, self.calendar.entity_id, start, end)
        if request.time:
            timed = [
                e
                for e in events
                if not e.all_day
                and e.start_datetime_local.time().replace(second=0, tzinfo=None)
                == request.time
            ]
            events = timed or ([] if not request.title else events)
        found = find_events(events, request.title) if request.title else events
        # An event without an id cannot be removed
        found = [e for e in found if e.uid]
        if not found:
            raise DialogEnd(
                self.speech.text(
                    "none_found" if request.title else "none_found_untitled",
                    title=request.title,
                    calendar=self.calendar.name,
                )
            )
        return found

    async def _choose_event(
        self, events: list[CalendarEvent], now: dt.datetime
    ) -> CalendarEvent:
        """Ask which event is meant if there are more."""
        if len(events) == 1:
            return events[0]
        choices = events[:MAX_CHOICES]
        listed = self.speech.numbered(
            [
                f"{e.summary}, {self.speech.when(e, now.date(), self.h24)}"
                for e in choices
            ]
        )
        self._show(choices[0].start_datetime_local.date())

        def understand(answer: Answer) -> int | None:
            if answer.id == "no":
                return -1
            if answer.id == "last":
                return len(choices) - 1
            if answer.id is None or int(answer.id) >= len(choices):
                return None
            return int(answer.id)

        index = await self.ask_until(
            self.speech.text(
                "which_event" if len(events) <= MAX_CHOICES else "which_event_more",
                count=len(events),
                events=listed,
            ),
            understand,
            "choice",
        )
        if index < 0:
            raise DialogEnd(self.speech.text("cancelled"))
        return choices[index]


class ReadCalendarDialog(CalendarDialog):
    """Asks which calendar to read, then runs the command again with its name."""

    async def async_run(self, when: str, choices: list[CalendarChoice]) -> None:
        """Ask for the calendar and read it."""
        choice = await self.choose_calendar(choices)
        result = await async_converse(
            self.hass,
            self.speech.text("read_command", calendar=choice.name, when=when).strip(),
            conversation_id=None,
            context=Context(),
            agent_id=HOME_ASSISTANT_AGENT,
            device_id=self.device_id,
            satellite_id=self.satellite_id,
        )
        if message := result.response.speech.get("plain", {}).get("speech"):
            await self.say(message)


def uses_24_hours(entry: VAConfigEntry | None) -> bool:
    """Return whether a device uses a 24 hour clock."""
    dashboard = getattr(getattr(entry, "runtime_data", None), "dashboard", None)
    if dashboard is None:
        return False
    return dashboard.display_settings.time_format == VATimeFormat.HOUR_24


def build_view_data(calendar: CalendarChoice, day: dt.date) -> dict[str, Any]:
    """Return what the calendar view needs to show a calendar from a day on."""
    return {
        "calendar_data": {
            "name": calendar.name,
            "entity_id": calendar.entity_id,
            "start_date": day.isoformat(),
        }
    }
