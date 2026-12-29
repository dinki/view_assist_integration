"""Integration services."""

from __future__ import annotations

from asyncio import TimerHandle
import logging

import voluptuous as vol

from homeassistant.const import ATTR_ENTITY_ID
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv

from ..const import ATTR_EVENT_DATA, ATTR_EVENT_NAME, DOMAIN  # noqa: TID252
from ..helpers import (  # noqa: TID252
    get_integration_entries,
    get_sensor_entity_from_instance,
)
from ..typed import DISPLAY_DEVICE_TYPES, VAConfigEntry, VAType  # noqa: TID252
from .timers import TimerManager

_LOGGER = logging.getLogger(__name__)


BROADCAST_EVENT_SERVICE_SCHEMA = vol.Schema(
    {
        vol.Required(ATTR_EVENT_NAME): str,
        vol.Required(ATTR_EVENT_DATA): dict,
    }
)

ATTR_COMMAND = "command"
ATTR_DEVICE_GROUP = "device_group"
ATTR_SILENT = "silent"

# Device group -> View Assist device types, None for all of them
DEVICE_GROUPS = {
    "all": None,
    "display": DISPLAY_DEVICE_TYPES,
    "audio_only": [VAType.AUDIO_ONLY],
}

SIMULATE_VOICE_COMMAND_SERVICE_SCHEMA = vol.All(
    vol.Schema(
        {
            vol.Exclusive(ATTR_ENTITY_ID, "target"): vol.All(
                cv.entity_ids, vol.Length(min=1)
            ),
            vol.Exclusive(ATTR_DEVICE_GROUP, "target"): vol.In(DEVICE_GROUPS),
            vol.Required(ATTR_COMMAND): vol.All(
                cv.string, vol.Strip, vol.Length(min=1)
            ),
            vol.Optional(ATTR_SILENT, default=False): cv.boolean,
        }
    ),
    cv.has_at_least_one_key(ATTR_ENTITY_ID, ATTR_DEVICE_GROUP),
)


class Services:
    """Class to manage services."""

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialise."""
        self.hass = hass
        self.config = config

        self.navigate_task: dict[str, TimerHandle] = {}

    async def async_setup(self) -> bool:
        """Initialise VA services."""

        self.hass.services.async_register(
            DOMAIN,
            "broadcast_event",
            self._handle_broadcast_event,
            schema=BROADCAST_EVENT_SERVICE_SCHEMA,
        )
        self.hass.services.async_register(
            DOMAIN,
            "simulate_voice_command",
            self._handle_simulate_voice_command,
            schema=SIMULATE_VOICE_COMMAND_SERVICE_SCHEMA,
        )
        return True

    async def async_unload(self) -> bool:
        """Stop the services."""
        self.hass.services.async_remove(DOMAIN, "broadcast_event")
        self.hass.services.async_remove(DOMAIN, "simulate_voice_command")
        return True

    @callback
    def _handle_broadcast_event(self, call: ServiceCall):
        """Fire an event with the provided name and data.

        name: View Assist Broadcast Event
        description: Immediately fires an event with the provided name and data
        """
        event_name = call.data.get(ATTR_EVENT_NAME)
        event_data = call.data.get(ATTR_EVENT_DATA, {})
        # Fire the event
        self.hass.bus.fire(event_name, event_data)

    @callback
    def _handle_simulate_voice_command(self, call: ServiceCall) -> None:
        """Run a command as if it was said to one or more View Assist satellites."""
        if (timers := TimerManager.get(self.hass)) is None:
            raise HomeAssistantError("View Assist is still starting")

        group = call.data.get(ATTR_DEVICE_GROUP)
        if group:
            entity_ids = [
                entity_id
                for entry in get_integration_entries(self.hass, DEVICE_GROUPS[group])
                if (
                    entity_id := get_sensor_entity_from_instance(
                        self.hass, entry.entry_id
                    )
                )
            ]
        else:
            entity_ids = call.data[ATTR_ENTITY_ID]

        timers.simulate_voice_command(
            entity_ids,
            call.data[ATTR_COMMAND],
            silent=call.data[ATTR_SILENT],
            skip_missing=bool(group),
        )
