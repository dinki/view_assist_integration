"""The status icons that users make in the side panel.

The display only knows some icons by name. The name of any other icon is replaced by
what it shows and does just before the status is sent to the display, so that the
sensors, actions and automations keep using the name.
"""

import json
import logging
import re
from typing import Any

import voluptuous as vol

from homeassistant.components.websocket_api import (
    ActiveConnection,
    async_register_command,
    async_response,
    require_admin,
    websocket_command,
)
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.service import async_call_from_config
from homeassistant.helpers.storage import Store
from homeassistant.util.ulid import ulid_now

from ..const import (  # noqa: TID252
    BUILT_IN_STATUS_ICONS,
    DOMAIN,
    STATUS_ICON_TAP_PATH,
)
from ..devices.menu import MenuManager  # noqa: TID252
from ..helpers import (  # noqa: TID252
    get_integration_entries,
    get_sensor_entity_from_instance,
)
from ..typed import VAConfigEntry, VAEvent, VAEventType  # noqa: TID252
from .alerts import MDI_PREFIX, AlertsManager
from .timers import TimerManager

_LOGGER = logging.getLogger(__name__)

TAP_NONE = "none"
TAP_REMOVE = "remove"
TAP_REMOVE_ALL = "remove_all"
TAP_VIEW = "view"
TAP_ENTITY = "entity"
TAP_VOICE = "voice"
TAP_ACTION = "action"

# How an icon looks when nothing is chosen. status_icon.js has the same defaults
DEFAULT_STYLE = {
    "color": "",
    "background": "",
    "radius": 0,
    "border": 0,
    "border_color": "",
    "size": 100,
    "animation": "",
    "speed": 3,
    "css": "",
}

# Shown by the header itself, so the display skips it as a status icon
MENU_ICON = "menu"

_TEXT = vol.All(cv.string, vol.Strip)
# These separate the parts of an icon that is written out, such as view:weather|cloud
_NAME = vol.All(_TEXT, vol.Match(re.compile(r"^[^:|\[\]]+$")))
_ICON = vol.Match(re.compile(r"^mdi:[a-z0-9-]+$"))
# Such as #ff9800, or a color of the theme such as light-blue
_COLOR = vol.Match(re.compile(r"^(#[0-9a-fA-F]{3,8}|[a-z][a-z-]*)$"))
_ANY_COLOR = vol.Any("", _COLOR)
_VIEW = vol.All(_TEXT, vol.Match(re.compile(r"^[^|\s]+$")))


def _number(lowest: float, highest: float) -> vol.All:
    """Return a check for a number within a range."""
    return vol.All(vol.Coerce(float), vol.Range(min=lowest, max=highest))


def _check_tap(icon: dict[str, Any]) -> dict[str, Any]:
    """Check that an icon has what its tap needs."""
    if icon["tap"] == TAP_VIEW:
        _VIEW(icon["view"])
    if icon["tap"] == TAP_ENTITY:
        cv.entity_id(icon["entity_id"])
    if icon["tap"] == TAP_VOICE and not icon["command"]:
        raise vol.Invalid("A command is required")
    return icon


ICON_SCHEMA = vol.All(
    vol.Schema(
        {
            vol.Optional("id"): cv.string,
            vol.Required("name"): _NAME,
            vol.Required("icon"): _ICON,
            vol.Optional("color", default=""): _ANY_COLOR,
            vol.Optional("background", default=""): _ANY_COLOR,
            # Percentages of the size of the icon
            vol.Optional("radius", default=0): _number(0, 50),
            vol.Optional("border", default=0): _number(0, 15),
            vol.Optional("border_color", default=""): _ANY_COLOR,
            vol.Optional("size", default=100): _number(30, 100),
            vol.Optional("animation", default=""): vol.In(
                ("", "blink", "pulse", "spin", "shake")
            ),
            # Seconds of one round of the animation
            vol.Optional("speed", default=3): _number(0.5, 10),
            vol.Optional("css", default=""): vol.All(_TEXT, vol.Length(max=2000)),
            vol.Required("tap"): vol.In(
                (
                    TAP_NONE,
                    TAP_REMOVE,
                    TAP_REMOVE_ALL,
                    TAP_VIEW,
                    TAP_ENTITY,
                    TAP_VOICE,
                    TAP_ACTION,
                )
            ),
            vol.Optional("view", default=""): _TEXT,
            vol.Optional("entity_id", default=""): _TEXT,
            # Shown instead while the entity is off
            vol.Optional("icon_off", default=""): vol.Any("", _ICON),
            vol.Optional("command", default=""): _TEXT,
            # If the reply to the command is spoken
            vol.Optional("speak", default=False): cv.boolean,
            # Kept as it was entered, because a checked action can not be stored
            vol.Optional("tap_action", default=dict): dict,
        }
    ),
    _check_tap,
)


class StatusIconsManager:
    """Class to keep the status icons of the side panel."""

    @classmethod
    def get(cls, hass: HomeAssistant) -> StatusIconsManager | None:
        """Get the instance, which is not there while View Assist reloads."""
        return hass.data.get(DOMAIN, {}).get(cls.__name__)

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialise."""
        self.hass = hass
        self.config = config
        self._store: Store[dict[str, dict[str, Any]]] = Store(
            hass, 1, f"{DOMAIN}.status_icons"
        )
        self.icons: dict[str, dict[str, Any]] = {}

    async def async_setup(self) -> bool:
        """Load the icons."""
        self.icons = await self._store.async_load() or {}
        for command in (handle_get_icons, handle_save_icon, handle_delete_icon):
            async_register_command(self.hass, command)
        return True

    @property
    def names(self) -> list[str]:
        """Return the names of the icons."""
        return [icon["name"] for icon in self.icons.values()]

    def get_picture(self, name: str) -> str:
        """Return the picture of an icon, or nothing if there is no such icon."""
        if name.startswith(MDI_PREFIX):
            return name
        return next(
            (icon["icon"] for icon in self.icons.values() if icon["name"] == name),
            BUILT_IN_STATUS_ICONS.get(name, ""),
        )

    def resolve(self, names: list[str]) -> list[str]:
        """Return status icons as the display needs them."""
        by_name = {icon["name"]: icon for icon in self.icons.values()}
        return [
            self._write_out(by_name[name]) if name in by_name else name
            for name in names
        ]

    @staticmethod
    def _write_out(icon: dict[str, Any]) -> str:
        """Return an icon in the format of the display, which is type:target|icon.

        How the icon looks is added as a third part. The card ignores that,
        view_assist.js uses it.
        """
        picture = icon["icon"].removeprefix(MDI_PREFIX)
        if icon["tap"] == TAP_ENTITY and icon["icon_off"]:
            picture += f",{icon['icon_off'].removeprefix(MDI_PREFIX)}"
        style = {
            key: value
            for key, default in DEFAULT_STYLE.items()
            if (value := icon.get(key, default)) != default
        }
        if style:
            picture += f"|{json.dumps(style)}"
        if icon["tap"] == TAP_VIEW:
            return f"view:{icon['view']}|{picture}"
        if icon["tap"] == TAP_ENTITY:
            return f"entity:{icon['entity_id']}|{picture}"
        # The display has no type for these, so the tap is handled here
        return f"view:{STATUS_ICON_TAP_PATH}{icon['id']}|{picture}"

    async def async_tap(self, entry: VAConfigEntry, icon_id: str) -> None:
        """Do what a tap on an icon does, if the display can not do that itself."""
        icon = self.icons.get(icon_id)
        if icon is None:
            return
        if icon["tap"] == TAP_REMOVE:
            await self._async_remove(entry, icon["name"])
        elif icon["tap"] == TAP_REMOVE_ALL:
            for satellite in get_integration_entries(self.hass):
                await self._async_remove(satellite, icon["name"])
        elif icon["tap"] == TAP_VOICE and (timers := TimerManager.get(self.hass)):
            timers.simulate_voice_command(
                [get_sensor_entity_from_instance(self.hass, entry.entry_id)],
                icon["command"],
                silent=not icon["speak"],
            )
        elif icon["tap"] == TAP_ACTION:
            try:
                await async_call_from_config(
                    self.hass, icon["tap_action"], blocking=True
                )
            except (HomeAssistantError, vol.Invalid) as err:
                _LOGGER.error("The action of icon %s failed: %s", icon["name"], err)

    async def _async_remove(self, entry: VAConfigEntry, name: str) -> None:
        """Remove an icon from a satellite, and clear the alerts that show it there."""
        entity_id = get_sensor_entity_from_instance(self.hass, entry.entry_id)
        if alerts := self.hass.data[DOMAIN].get(AlertsManager.__name__):
            await alerts.async_clear_icon(entity_id, name)
        if menu := MenuManager.get(self.hass, entry):
            menu.remove_items(name)

    def get_missing(self) -> list[str]:
        """Return the names that satellites use, but that no icon has."""
        known = {*BUILT_IN_STATUS_ICONS, *self.names, MENU_ICON}
        return sorted(
            {
                name
                for entry in get_integration_entries(self.hass)
                if (menu := MenuManager.get(self.hass, entry))
                for name in menu.status_icons
                if ":" not in name and name not in known
            }
        )

    def is_name_taken(self, icon: dict[str, Any]) -> bool:
        """Return if the display or another icon has the same name."""
        return icon["name"] in (*BUILT_IN_STATUS_ICONS, MENU_ICON) or any(
            item["name"] == icon["name"]
            for item in self.icons.values()
            if item["id"] != icon.get("id")
        )

    async def async_save(self, icon: dict[str, Any]) -> None:
        """Add or change an icon."""
        icon.setdefault("id", ulid_now())
        self.icons[icon["id"]] = icon
        await self._async_store()

    async def async_delete(self, icon_id: str) -> None:
        """Delete an icon."""
        self.icons.pop(icon_id)
        await self._async_store()

    async def _async_store(self) -> None:
        """Store the icons, and show the change on every satellite."""
        await self._store.async_save(self.icons)
        for entry in get_integration_entries(self.hass):
            async_dispatcher_send(
                self.hass,
                f"{DOMAIN}_{entry.entry_id}_event",
                VAEvent(VAEventType.STATUS_CHANGE),
            )


def _get_manager(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> StatusIconsManager | None:
    """Return the manager, after sending an error if a command can not be done."""
    manager = StatusIconsManager.get(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_ready", "View Assist is reloading")
    return manager


@websocket_command({vol.Required("type"): f"{DOMAIN}/status_icons/get"})
@require_admin
@async_response
async def handle_get_icons(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send every icon, and the names that are used without an icon."""
    if manager := _get_manager(hass, connection, msg):
        connection.send_result(
            msg["id"],
            {
                "icons": list(manager.icons.values()),
                "built_in": BUILT_IN_STATUS_ICONS,
                "missing": manager.get_missing(),
            },
        )


@websocket_command(
    {vol.Required("type"): f"{DOMAIN}/status_icons/save", vol.Required("icon"): dict}
)
@require_admin
@async_response
async def handle_save_icon(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Save a new icon, or one that was changed."""
    if not (manager := _get_manager(hass, connection, msg)):
        return
    try:
        icon = ICON_SCHEMA(msg["icon"])
    except vol.Invalid as err:
        connection.send_error(msg["id"], "invalid_icon", str(err))
        return
    if icon["tap"] == TAP_ACTION:
        try:
            cv.SERVICE_SCHEMA(icon["tap_action"])
        except vol.Invalid as err:
            connection.send_error(msg["id"], "invalid_action", str(err))
            return
    if "id" in icon and icon["id"] not in manager.icons:
        connection.send_error(msg["id"], "not_found", "The icon does not exist")
        return
    if manager.is_name_taken(icon):
        connection.send_error(msg["id"], "name_taken", "Another icon has this name")
        return
    await manager.async_save(icon)
    connection.send_result(msg["id"])


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/status_icons/delete",
        vol.Required("icon_id"): str,
    }
)
@require_admin
@async_response
async def handle_delete_icon(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Delete an icon."""
    if not (manager := _get_manager(hass, connection, msg)):
        return
    if msg["icon_id"] not in manager.icons:
        connection.send_error(msg["id"], "not_found", "The icon does not exist")
        return
    await manager.async_delete(msg["icon_id"])
    connection.send_result(msg["id"])
