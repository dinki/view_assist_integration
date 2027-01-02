"""Shows what a satellite display is showing on a computer, without affecting it."""

from datetime import timedelta
from typing import Any

import voluptuous as vol

from homeassistant.components.websocket_api import (
    ActiveConnection,
    async_register_command,
    event_message,
    require_admin,
    websocket_command,
)
from homeassistant.const import CONF_TYPE
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_time_interval

from ..const import CONF_DISPLAY_DEVICE, DOMAIN  # noqa: TID252
from ..devices.status import StatusManager  # noqa: TID252
from ..helpers import (  # noqa: TID252
    get_config_entry_by_entity_id,
    get_entity_id_by_browser_id,
    get_integration_entries,
    get_sensor_entity_from_instance,
)
from ..typed import (  # noqa: TID252
    DISPLAY_DEVICE_TYPES,
    VAConfigEntry,
    VAEvent,
    VAEventType,
)

SCREEN_SIZES = "screen_sizes"
CONNECTION_CHECK_INTERVAL = timedelta(seconds=5)

# Passed on as they are
RELAYED_EVENTS = [
    VAEventType.ASSIST_STATE_CHANGE,
    VAEventType.NAVIGATION,
    VAEventType.VOLUME_CHANGE,
    VAEventType.GAME,
]
# A mirror gets the new status for these. It is never registered or unregistered itself
STATUS_EVENTS = [
    VAEventType.BROWSER_REGISTERED,
    VAEventType.BROWSER_UNREGISTERED,
    VAEventType.STATUS_CHANGE,
]


def _get_display(hass: HomeAssistant, entry_id: str) -> VAConfigEntry | None:
    """Return the config entry of a satellite that has a screen."""
    entry = hass.config_entries.async_get_entry(entry_id)
    if (
        entry is None
        or entry.domain != DOMAIN
        or entry.data.get(CONF_TYPE) not in DISPLAY_DEVICE_TYPES
    ):
        return None
    return entry


def is_display_connected(hass: HomeAssistant, entry: VAConfigEntry) -> bool:
    """Return if the display of a satellite has an open connection.

    The known browser ids are kept after a display is gone, but Home Assistant clears
    the subscriptions of a connection when it closes.
    """
    # The websocket module imports this one
    from .websocket import WebsocketManager  # noqa: PLC0415

    manager = WebsocketManager.get(hass)
    browser_id = entry.data.get(CONF_DISPLAY_DEVICE)
    handler = manager.connections.get(browser_id) if manager else None
    return handler is not None and browser_id in handler.connection.subscriptions


def _describe(hass: HomeAssistant, entry: VAConfigEntry) -> dict[str, Any]:
    """Return what a mirror needs to know about a display."""
    sm = StatusManager.get(hass, entry)
    return {
        "entry_id": entry.entry_id,
        "title": entry.title,
        "entity_id": get_sensor_entity_from_instance(hass, entry.entry_id),
        "path": sm.current_path if sm else None,
        "connected": sm is not None and is_display_connected(hass, entry),
        "screen": hass.data[DOMAIN].get(SCREEN_SIZES, {}).get(entry.entry_id),
    }


class Mirror:
    """Sends the events of a satellite to a browser that mirrors it.

    It only listens, so that the satellite never notices a mirror.
    """

    def __init__(
        self,
        hass: HomeAssistant,
        connection: ActiveConnection,
        msg_id: int,
        entry: VAConfigEntry,
    ) -> None:
        """Initialise."""
        self._hass = hass
        self._connection = connection
        self._msg_id = msg_id
        self._entry = entry
        self._was_connected: bool | None = None
        self._listeners: list[CALLBACK_TYPE] = []

    @callback
    def start(self) -> None:
        """Send the current status, and then every change."""
        self._listeners = [
            async_dispatcher_connect(self._hass, signal, self._handle_event)
            for signal in (
                f"{DOMAIN}_event",
                f"{DOMAIN}_{self._entry.entry_id}_event",
            )
        ]
        self._listeners.append(
            async_track_time_interval(
                self._hass, self._check_connection, CONNECTION_CHECK_INTERVAL
            )
        )
        self._send_status(VAEventType.BROWSER_REGISTERED)

    @callback
    def stop(self) -> None:
        """Stop listening."""
        while self._listeners:
            self._listeners.pop()()

    @callback
    def _handle_event(self, event: VAEvent) -> None:
        # Other listeners get the same event, so it must not be changed
        if event.event_name in STATUS_EVENTS:
            self._send_status(VAEventType.STATUS_CHANGE)
        elif event.event_name in RELAYED_EVENTS:
            self._send(event.event_name, event.payload)

    @callback
    def _check_connection(self, _now: Any) -> None:
        """Nothing is sent when a display loses its connection."""
        if is_display_connected(self._hass, self._entry) != self._was_connected:
            self._send_status(VAEventType.STATUS_CHANGE)

    def _send_status(self, name: VAEventType) -> None:
        mirror = _describe(self._hass, self._entry)
        self._was_connected = mirror["connected"]
        # There is no status while the satellite reloads
        sm = StatusManager.get(self._hass, self._entry)
        status = sm.as_dict() if sm else None
        self._send(name, {"is_mimic": True, "mirror": mirror, "status": status})

    def _send(self, name: VAEventType, payload: dict[str, Any] | None) -> None:
        self._connection.send_message(
            event_message(self._msg_id, {"event": name, "payload": payload})
        )


@websocket_command({vol.Required("type"): f"{DOMAIN}/mirror/devices"})
@require_admin
@callback
def handle_get_mirror_devices(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send the satellites that can be mirrored."""
    entries = get_integration_entries(hass, [*DISPLAY_DEVICE_TYPES])
    devices = [
        _describe(hass, entry)
        for entry in sorted(entries, key=lambda entry: entry.title.casefold())
    ]
    connection.send_result(msg["id"], {"devices": devices})


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/mirror/connect",
        vol.Required("entry_id"): str,
    }
)
@require_admin
@callback
def handle_connect_mirror(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Follow a satellite until the browser stops or closes."""
    entry = _get_display(hass, msg["entry_id"])
    if entry is None:
        connection.send_error(msg["id"], "not_found", "No such display")
        return
    mirror = Mirror(hass, connection, msg["id"], entry)
    connection.subscriptions[msg["id"]] = mirror.stop
    connection.send_result(msg["id"])
    mirror.start()


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/set_screen_size",
        vol.Required("browser_id"): str,
        vol.Required("width"): vol.All(int, vol.Range(min=1, max=10000)),
        vol.Required("height"): vol.All(int, vol.Range(min=1, max=10000)),
    }
)
@callback
def handle_set_screen_size(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Remember the size of a display, so that a mirror can have the same layout."""
    entity_id = get_entity_id_by_browser_id(hass, msg["browser_id"])
    entry = get_config_entry_by_entity_id(hass, entity_id) if entity_id else None
    if entry:
        sizes = hass.data[DOMAIN].setdefault(SCREEN_SIZES, {})
        sizes[entry.entry_id] = {"width": msg["width"], "height": msg["height"]}
    connection.send_result(msg["id"])


def async_register_mirror_commands(hass: HomeAssistant) -> None:
    """Register the websocket commands."""
    async_register_command(hass, handle_get_mirror_devices)
    async_register_command(hass, handle_connect_mirror)
    async_register_command(hass, handle_set_screen_size)
