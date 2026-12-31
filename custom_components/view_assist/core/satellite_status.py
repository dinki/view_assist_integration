"""Tells the settings panel how each satellite is doing and what it looks like."""

from enum import StrEnum
from typing import Any

import voluptuous as vol

from homeassistant.components.websocket_api import (
    ActiveConnection,
    async_register_command,
    async_response,
    require_admin,
    websocket_command,
)
from homeassistant.const import (
    ATTR_ENTITY_ID,
    CONF_TYPE,
    SERVICE_TURN_ON,
    STATE_OFF,
    STATE_ON,
    STATE_UNAVAILABLE,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import (
    area_registry as ar,
    device_registry as dr,
    entity_registry as er,
)

from ..const import CONF_MIC_DEVICE, DOMAIN, VADeviceStyle  # noqa: TID252
from ..helpers import (  # noqa: TID252
    get_connected_sensor_entity_id,
    get_integration_entries,
    get_screen_switch_entity_id,
)
from ..typed import DISPLAY_DEVICE_TYPES, VAConfigEntry, VAType  # noqa: TID252
from .mirror import is_display_connected


class SatelliteState(StrEnum):
    """How a satellite is doing."""

    CONNECTED = "connected"
    # The companion app is connected, but its screen is off
    SCREEN_OFF = "screen_off"
    # The companion app is connected and its screen is on, but shows something else
    NO_VIEW = "no_view"
    DISCONNECTED = "disconnected"


def _get_mic(
    hass: HomeAssistant, entry: VAConfigEntry
) -> tuple[er.RegistryEntry | None, dr.DeviceEntry | None]:
    """Return the satellite entity of a config entry, and its device."""
    entity = er.async_get(hass).async_get(entry.data.get(CONF_MIC_DEVICE) or "")
    if entity is None or entity.device_id is None:
        return entity, None
    return entity, dr.async_get(hass).async_get(entity.device_id)


def _get_area(hass: HomeAssistant, entry: VAConfigEntry) -> str | None:
    """Return the name of the area that a satellite is in."""
    entity, device = _get_mic(hass, entry)
    area_id = (entity and entity.area_id) or (device and device.area_id)
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    return area.name if area else None


def _get_state(hass: HomeAssistant, entry: VAConfigEntry) -> SatelliteState:
    """Return how a satellite is doing.

    A display that turns its screen off may close its page, so a page that is gone does
    not mean that the satellite is.
    """
    mic = entry.data.get(CONF_MIC_DEVICE) or ""
    if entry.data[CONF_TYPE] not in DISPLAY_DEVICE_TYPES:
        state = hass.states.get(mic)
        if state is None or state.state == STATE_UNAVAILABLE:
            return SatelliteState.DISCONNECTED
        return SatelliteState.CONNECTED

    # Only the companion app has these
    sensor = get_connected_sensor_entity_id(hass, mic)
    if sensor and hass.states.is_state(sensor, STATE_ON):
        screen = get_screen_switch_entity_id(hass, mic)
        if screen and hass.states.is_state(screen, STATE_OFF):
            return SatelliteState.SCREEN_OFF
        if not is_display_connected(hass, entry):
            return SatelliteState.NO_VIEW
        return SatelliteState.CONNECTED
    if is_display_connected(hass, entry):
        return SatelliteState.CONNECTED
    return SatelliteState.DISCONNECTED


def get_satellite_status(hass: HomeAssistant, entry: VAConfigEntry) -> dict[str, Any]:
    """Return the state and the area of a satellite."""
    return {"state": _get_state(hass, entry), "area": _get_area(hass, entry)}


def detect_device_style(hass: HomeAssistant, entry: VAConfigEntry) -> VADeviceStyle:
    """Return what a voice-only satellite looks like, going by its make and model."""
    _, device = _get_mic(hass, entry)
    if device and "echo dot" in (device.model or "").lower():
        return VADeviceStyle.ECHO_DOT
    return VADeviceStyle.VOICE_PE


@websocket_command({vol.Required("type"): f"{DOMAIN}/satellites/status"})
@require_admin
@callback
def handle_get_satellite_status(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send how every satellite is doing, by config entry id."""
    entries = get_integration_entries(hass, [*DISPLAY_DEVICE_TYPES, VAType.AUDIO_ONLY])
    connection.send_result(
        msg["id"],
        {entry.entry_id: get_satellite_status(hass, entry) for entry in entries},
    )


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/satellites/wake",
        vol.Required("entry_id"): str,
    }
)
@require_admin
@async_response
async def handle_wake_satellite(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Turn on the screen of a satellite."""
    entry = hass.config_entries.async_get_entry(msg["entry_id"])
    switch = (
        get_screen_switch_entity_id(hass, entry.data.get(CONF_MIC_DEVICE) or "")
        if entry and entry.domain == DOMAIN
        else None
    )
    if switch is None:
        connection.send_error(msg["id"], "not_found", "No screen that can be turned on")
        return
    try:
        await hass.services.async_call(
            "switch",
            SERVICE_TURN_ON,
            {ATTR_ENTITY_ID: switch},
            blocking=True,
            context=connection.context(msg),
        )
    except HomeAssistantError as err:
        connection.send_error(msg["id"], "wake_failed", str(err))
        return
    connection.send_result(msg["id"])


def async_register_status_commands(hass: HomeAssistant) -> None:
    """Register the websocket commands."""
    async_register_command(hass, handle_get_satellite_status)
    async_register_command(hass, handle_wake_satellite)
