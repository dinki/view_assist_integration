"""Add, remove and read calendar events.

Adding and removing always ask for a spoken yes first, see core/calendar.
"""

import datetime as dt
import logging
import re
from typing import override

import voluptuous as vol
from homeassistant.components.calendar import DOMAIN as CALENDAR_DOMAIN
from homeassistant.components.calendar.const import CalendarEntityFeature
from homeassistant.const import ATTR_SUPPORTED_FEATURES
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.intent import (
    Intent,
    IntentResponseErrorCode,
    MatchTargetsConstraints,
    async_get_entity_aliases,
    async_match_targets,
)
from homeassistant.util import dt as dt_util

from ...const import LAST_READ_CALENDAR, LAST_READ_LIST  # noqa: TID252
from ...devices.status import StatusManager  # noqa: TID252
from ...helpers import get_assist_satellite_entity_id_from_device_id  # noqa: TID252
from ..calendar import (
    AddEventDialog,
    CalendarChoice,
    CalendarDialog,
    CalendarDialogManager,
    ReadCalendarDialog,
    RemoveEventDialog,
    build_view_data,
    get_events,
    uses_24_hours,
)
from ..calendar.parser import Period, parse_period
from . import IntentOverrideHandler, IntentOverrideResponse, VAIntentResponseErrorCode

_LOGGER = logging.getLogger(__name__)

CONVERSATION_PLATFORM = "conversation"
EVENT_SUBSET_ITEM_COUNT = 5
JOINING_WORDS = re.compile(r"\s(?:to|on|onto|in|into|from|off|for)\s", re.IGNORECASE)
# Read by an AI agent, not spoken
AGENT_NOTE = (
    "Nothing has been changed yet. The device is now asking the user to confirm. "
    "Do not say that it is done. Reply with only *"
)


# The shared classes are not handlers themselves, as every handler in a module is
# registered as an intent
class CalendarCommand:
    """Shared parts of the calendar commands."""

    def get_choices(
        self, intent_obj: Intent, features: int = 0
    ) -> list[CalendarChoice]:
        """Return the exposed calendars that support what is needed."""
        result = async_match_targets(
            intent_obj.hass,
            MatchTargetsConstraints(
                domains={CALENDAR_DOMAIN}, assistant=intent_obj.assistant
            ),
        )
        ent_reg = er.async_get(intent_obj.hass)
        choices = []
        for state in result.states:
            if state.attributes.get(ATTR_SUPPORTED_FEATURES, 0) & features != features:
                continue
            entry = ent_reg.async_get(state.entity_id)
            aliases = async_get_entity_aliases(intent_obj.hass, entry, state=state)
            choices.append(
                CalendarChoice(
                    state.entity_id, state.name, list({state.name, *aliases})
                )
            )
        return sorted(choices, key=lambda choice: choice.name)

    def match_calendar(
        self,
        manager: CalendarDialogManager,
        choices: list[CalendarChoice],
        text: str,
    ) -> tuple[CalendarChoice | None, str, str]:
        """Find the calendar at the end of a text.

        Returns it, the text before it and the calendar name that was said.
        """
        splits = [(0, 0), *(m.span() for m in JOINING_WORDS.finditer(text))]
        for end, start in splits:
            said = manager.speech.strip_calendar_words(text[start:])
            for choice in choices:
                if said in map(manager.speech.strip_calendar_words, choice.names):
                    return choice, text[:end], text[start:]
        end, start = splits[-1]
        return None, text[:end], text[start:]

    def fail(
        self,
        intent_obj: Intent,
        error: VAIntentResponseErrorCode,
        name: str | None = None,
    ) -> IntentOverrideResponse:
        """Return an error. FAILED_TO_HANDLE keeps it from being sent to an LLM."""
        response = self.create_override_handler_response(intent_obj)
        response.async_set_error(
            IntentResponseErrorCode.FAILED_TO_HANDLE,
            slots={"error": error, "name": name},
        )
        return response


class CalendarChangeCommand(CalendarCommand):
    """Shared parts of the commands that change a calendar."""

    dialog: type[CalendarDialog]
    feature: CalendarEntityFeature

    @property
    def slot_schema(self) -> dict | None:
        """Return a slot schema."""
        return {
            vol.Required("request"): str,
            vol.Optional("name"): str,
            vol.Optional("when"): str,
            vol.Optional("ends_with_calendar"): bool,
            vol.Optional("amount"): vol.Coerce(int),
            vol.Optional("unit"): str,
        }

    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Check the calendar and start the questions."""
        hass = intent_obj.hass
        slots = self.async_validate_slots(intent_obj.slots)
        request = slots["request"]["value"].strip()
        name = slots.get("name", {}).get("value", "").strip()
        when = slots.get("when", {}).get("value", "").strip()
        ends_with_calendar = slots.get("ends_with_calendar", {}).get("value", False)
        if "amount" in slots and "unit" in slots:
            when = f"in {slots['amount']['value']} {slots['unit']['value']}"

        manager = CalendarDialogManager.get(hass)
        satellite_id = intent_obj.satellite_id or (
            get_assist_satellite_entity_id_from_device_id(hass, intent_obj.device_id)
            if intent_obj.device_id
            else None
        )
        if manager is None or not manager.can_ask(satellite_id):
            return self.fail(intent_obj, VAIntentResponseErrorCode.CANNOT_ASK)

        choices = self.get_choices(intent_obj, self.feature)
        if not choices:
            return self.fail(intent_obj, VAIntentResponseErrorCode.NO_CALENDARS)

        calendar = None
        if name or ends_with_calendar:
            text = f"{request} to {name}" if name else request
            calendar, before, said = self.match_calendar(manager, choices, text)
            if calendar is None and before and not manager.speech.is_unnamed(said):
                other, _, _ = self.match_calendar(
                    manager, self.get_choices(intent_obj), text
                )
                if other:
                    return self.fail(
                        intent_obj, VAIntentResponseErrorCode.READ_ONLY, other.name
                    )
                return self.fail(intent_obj, VAIntentResponseErrorCode.NOT_FOUND, said)
            if calendar or before:
                request = before

        manager.start(
            self.dialog,
            satellite_id,
            intent_obj.device_id,
            self.get_device_info(intent_obj).entry if intent_obj.device_id else None,
            sentence=f"{request} {when}".strip(),
            calendar=calendar,
            choices=choices,
        )

        response = self.create_override_handler_response(intent_obj)
        if intent_obj.platform != CONVERSATION_PLATFORM:
            response.async_set_speech(AGENT_NOTE)
        return response


class VACalendarAddIntentHandler(CalendarChangeCommand, IntentOverrideHandler):
    """Add an event to a calendar."""

    intent_type = "ViewAssistCalendarAdd"
    description = """
        Adds an event to a calendar, after the device has asked the user to confirm.
        The request slot holds the title, day, time and length in plain words, such as
        'business review tomorrow at 3 pm for 30 minutes'. The name slot is the calendar.
        """
    dialog = AddEventDialog
    feature = CalendarEntityFeature.CREATE_EVENT


class VACalendarRemoveIntentHandler(CalendarChangeCommand, IntentOverrideHandler):
    """Remove an event from a calendar."""

    intent_type = "ViewAssistCalendarRemove"
    description = """
        Removes an event from a calendar, after the device has asked the user to confirm.
        The request slot holds the title and optionally the day and time in plain words,
        such as 'dentist on friday'. The name slot is the calendar.
        """
    dialog = RemoveEventDialog
    feature = CalendarEntityFeature.DELETE_EVENT


class VAShowCalendarIntentHandler(CalendarCommand, IntentOverrideHandler):
    """Show a calendar and read its events."""

    intent_type = "ViewAssistShowCalendar"
    description = """
        Shows a calendar and reads its events. The name slot is the calendar. The when
        slot is the day in plain words, such as 'tomorrow' or 'next week'.
        """

    @property
    @override
    def slot_schema(self) -> dict | None:
        """Return a slot schema."""
        return {
            vol.Optional("name"): str,
            vol.Optional("when"): str,
            vol.Optional("rest"): bool,
        }

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Read the events of a calendar."""
        hass = intent_obj.hass
        slots = self.async_validate_slots(intent_obj.slots)
        name = slots.get("name", {}).get("value", "").strip()
        when = slots.get("when", {}).get("value", "").strip()
        rest = slots.get("rest", {}).get("value", False)

        manager = CalendarDialogManager.get(hass)
        choices = self.get_choices(intent_obj)
        if manager is None or not choices:
            return self.fail(intent_obj, VAIntentResponseErrorCode.NO_CALENDARS)

        entry = self.get_device_info(intent_obj).entry if intent_obj.device_id else None
        sm = StatusManager.get(hass, entry) if entry else None
        now = dt_util.now()

        calendar = None
        if name:
            calendar, _, _ = self.match_calendar(manager, choices, name)
            if calendar is None and not manager.speech.is_unnamed(name):
                return self.fail(intent_obj, VAIntentResponseErrorCode.NOT_FOUND, name)

        if rest:
            return self._read_rest(intent_obj, sm, calendar)

        period, _ = parse_period(when, now)

        if calendar is None and len(choices) == 1:
            calendar = choices[0]
        if calendar is None:
            if not manager.can_ask(intent_obj.satellite_id):
                return self.fail(intent_obj, VAIntentResponseErrorCode.WHICH_CALENDAR)
            manager.start(
                ReadCalendarDialog,
                intent_obj.satellite_id,
                intent_obj.device_id,
                entry,
                when=when,
                choices=choices,
            )
            response = self.create_override_handler_response(intent_obj)
            response.async_set_speech_slots({"asking": True})
            return response

        return await self._read(intent_obj, manager, calendar, period, sm, now)

    def _read_rest(
        self,
        intent_obj: Intent,
        sm: StatusManager | None,
        calendar: CalendarChoice | None,
    ) -> IntentOverrideResponse:
        """Return the events that were not read out yet."""
        last = sm.memory.recall(LAST_READ_CALENDAR) if sm else None
        if not last or (calendar and calendar.entity_id != last["entity_id"]):
            return self.fail(intent_obj, VAIntentResponseErrorCode.NOT_ACTIVE_LIST)
        sm.memory.forget(LAST_READ_CALENDAR)
        events = last["items"][EVENT_SUBSET_ITEM_COUNT:]
        response = self.create_override_handler_response(intent_obj)
        response.async_set_speech_slots(
            {"name": last["name"], "count": len(events), "events": events, "rest": True}
        )
        response.async_set_view_data(last["view_data"])
        return response

    async def _read(
        self,
        intent_obj: Intent,
        manager: CalendarDialogManager,
        calendar: CalendarChoice,
        period: Period,
        sm: StatusManager | None,
        now: dt.datetime,
    ) -> IntentOverrideResponse:
        """Return the events as speech slots and show the calendar."""
        hass = intent_obj.hass
        speech = manager.speech
        entry = self.get_device_info(intent_obj).entry if intent_obj.device_id else None
        h24 = uses_24_hours(entry)

        start = dt_util.start_of_local_day(period.start)
        end = dt_util.start_of_local_day(period.start + dt.timedelta(days=period.days))
        try:
            events = await get_events(hass, calendar.entity_id, start, end)
            events = [e for e in events if e.end_datetime_local > now]
        except HomeAssistantError:
            _LOGGER.warning("Could not read %s", calendar.entity_id)
            return self.fail(
                intent_obj, VAIntentResponseErrorCode.UNAVAILABLE, calendar.name
            )

        first_day = period.start
        if events:
            first_day = max(period.start, events[0].start_datetime_local.date())
        view_data = build_view_data(calendar, first_day)

        items = []
        for event in events:
            text = speech.short_event(event, h24)
            if period.days > 1:
                day = max(event.start_datetime_local.date(), period.start)
                text = f"{speech.day(day, now.date())}, {text}"
                text = text[:1].upper() + text[1:]
            items.append(text)

        # Without a View Assist device there is no memory for "read the rest"
        shown = items
        if sm:
            shown = items[:EVENT_SUBSET_ITEM_COUNT]
            sm.memory.forget(LAST_READ_LIST)
            sm.memory.memorise(
                LAST_READ_CALENDAR,
                {
                    "entity_id": calendar.entity_id,
                    "name": calendar.name,
                    "items": items,
                    "view_data": view_data,
                },
            )

        response = self.create_override_handler_response(intent_obj)
        response.async_set_speech_slots(
            {
                "name": calendar.name,
                "count": len(items),
                "events": shown,
                "day": speech.day(period.start, now.date())
                if period.days == 1
                else None,
                "is_default": period.is_default,
                "rest": False,
            }
        )
        response.async_set_view_data(view_data)
        return response
