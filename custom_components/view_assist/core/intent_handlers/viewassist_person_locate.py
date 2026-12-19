"""Locate a person: show where a Home Assistant person is on a View Assist satellite.

Matches friendly names and the aliases set on the person's entity.
Overrides HassGetState, but only for locate phrases that name a person entity.
Everything else is passed on to the original Home Assistant handler.
"""

from datetime import datetime
import logging
import re
from typing import override
from dataclasses import dataclass

import voluptuous as vol

from homeassistant.core import HomeAssistant, State
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.intent import Intent
from homeassistant.components.person import DOMAIN as PERSON_DOMAIN
from homeassistant.util import dt as dt_util

from ...const import CONF_HOME, DOMAIN  # noqa: TID252
from . import IntentOverrideHandler, IntentOverrideResponse, VAIntentResponseErrorCode

_LOGGER = logging.getLogger(__name__)

# Only these command starts are locate requests. "Is Sarah home?" keeps the built-in answer.
LOCATE_PATTERN = re.compile(r"^\s*(locate|map|where is|where's)\b", re.IGNORECASE)
# Fixed for now. Becomes a master config setting later.
LOCATE_MAP_MODE = "dark"
LOCATE_VIEW = "locate"
UNAVAILABLE_STATES = ("unknown", "unavailable", "None")


@dataclass
class LocationResult:
    """Location information for a person entity."""

    away: bool
    tracker: str | None = None
    location: str = "Unknown"
    last_updated: datetime | None = None


def _get_location_info(hass: HomeAssistant, state: State) -> LocationResult:
    """Return location information for a person."""

    result = LocationResult(
        away=state.state != CONF_HOME, last_updated=state.last_updated
    )

    # Set location info
    if zones := state.attributes.get("in_zones") or []:
        zone = hass.states.get(zones[0])
        if zone and zone.state not in UNAVAILABLE_STATES:
            result.location = zone.name
    elif source := state.attributes.get("source") or "":
        result.tracker = source
        if geocoded_entity := (
            f"sensor.{source.split('.', 1)[1]}_geocoded_location"
            if "." in source
            else None
        ):
            geo_state = hass.states.get(geocoded_entity)
            if geo_state and geo_state.state not in UNAVAILABLE_STATES:
                result.location = geo_state.state

    return result


class VALocatePersonIntentHandler(IntentOverrideHandler):
    """Show a person's location, or pass the intent on to the built-in handler."""

    intent_type = "ViewAssistLocatePerson"
    description = """
        Overrides the built-in state query only for locate commands, such as
        'where is Sarah', that name a person. Shows the person's location on the
        locate view. Other state queries use the built-in handler.
        """

    @property
    @override
    def slot_schema(self) -> dict | None:
        """Return a slot schema. The built-in slots are used as they are."""
        return {
            vol.Required("name"): str,
        }

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Locate the person, or pass the intent on."""
        hass = intent_obj.hass
        name = (intent_obj.slots.get("name") or {}).get("value") or ""

        match_result = self.get_matched_targets(
            intent_obj,
            domains={PERSON_DOMAIN},
            single_target=True,
            raise_on_no_match=False,
        )

        response = self.create_override_handler_response(intent_obj)

        if not match_result.is_match:
            response.async_set_error(VAIntentResponseErrorCode.NOT_FOUND)
            return response

        target = match_result.states[0]
        location_info = _get_location_info(hass, target)
        duration = max(
            0, int((dt_util.utcnow() - location_info.last_updated).total_seconds())
        )

        response.async_set_view_data(
            {
                "locate_data": {
                    "name": target.name,
                    "entity_id": target.entity_id,
                    "tracker": location_info.tracker,
                    "location": location_info.location,
                    "last_changed": location_info.last_updated.isoformat(),
                    "map_mode": LOCATE_MAP_MODE,
                }
            },
        )

        # Speech text lives in the custom sentence responses, not here
        response.async_set_speech_slots(
            {
                "name": name,
                "away": location_info.away,
                "location": location_info.location,
                "seconds": duration,
            }
        )

        return response
