"""Menu manager for View Assist."""

# TODO: Check icon ordering
# TODO: Add ability to allow entity: etc icons in status icons

import asyncio
import contextlib
import json
import logging
from typing import TYPE_CHECKING, Any

import voluptuous as vol

from homeassistant.const import ATTR_ENTITY_ID
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.util import slugify

from ..const import DEVICES, DOMAIN  # noqa: TID252
from ..helpers import (  # noqa: TID252
    get_config_entry_by_entity_id,
    get_sensor_entity_from_instance,
)
from ..typed import VAConfigEntry, VAEvent, VAEventType, VAMenuConfig  # noqa: TID252
from .base import DeviceModule

if TYPE_CHECKING:
    from .status import StatusManager

_LOGGER = logging.getLogger(__name__)

StatusOrMenuItemsType = str | list[str]

ATTR_MENU = "menu"
ATTR_STATUS_ITEM = "status_item"
ATTR_TIMEOUT = "timeout"

TOGGLE_MENU_SERVICE_SCHEMA = vol.Schema(
    {
        vol.Required(ATTR_ENTITY_ID): cv.entity_id,
        vol.Optional("show", default=True): cv.boolean,
        vol.Optional("timeout"): vol.Any(int, None),
    }
)

ADD_ITEM_SERVICE_SCHEMA = vol.Schema(
    {
        vol.Required(ATTR_ENTITY_ID): cv.entity_id,
        vol.Required(ATTR_STATUS_ITEM): vol.Any(str, [str]),
        vol.Optional(ATTR_MENU, default=False): cv.boolean,
        vol.Optional(ATTR_TIMEOUT): vol.Any(int, None),
    }
)
REMOVE_ITEM_SERVICE_SCHEMA = vol.Schema(
    {
        vol.Required(ATTR_ENTITY_ID): cv.entity_id,
        vol.Required(ATTR_STATUS_ITEM): vol.Any(str, [str]),
        vol.Optional(ATTR_MENU, default=False): cv.boolean,
    }
)


class MenuManager(DeviceModule):
    """Class to manage View Assist menus."""

    _dependencies = ["StatusManager"]

    @classmethod
    def get(cls, hass: HomeAssistant, config: VAConfigEntry) -> MenuManager | None:
        """Get the instance for a config entry."""
        try:
            return hass.data[DOMAIN][DEVICES][config.entry_id][cls.__name__]
        except KeyError:
            return None

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialize menu manager."""
        super().__init__(hass, config)
        self.name = config.runtime_data.core.name

        self._item_remove_timeouts: dict[int, asyncio.Task] = {}
        self._menu_timeout_task: asyncio.Task | None = None

        self._internal_status_icons: list[str] = []
        self._internal_menu_items: list[str] = []
        self._menu_timeout: int = 10

        # Items added by an action, which are kept over a restart
        self._runtime_status_icons: list[str] = []
        self._runtime_menu_items: list[str] = []

        self.status_icons: list[str] = []
        self.menu_items: list[str] = []
        self.active: bool = False

    async def async_setup(self) -> bool:
        """Initialize menu manager for device."""

        d = self._config.runtime_data.dashboard.display_settings

        # Restore the items that were added before a restart
        status = self._get_status()

        if status.added_status_icons:
            self._runtime_status_icons = list(status.added_status_icons)
            _LOGGER.info(
                "Restored %d runtime status icons for %s",
                len(self._runtime_status_icons),
                self.name,
            )

        if status.added_menu_items:
            self._runtime_menu_items = list(status.added_menu_items)
            _LOGGER.info(
                "Restored %d runtime menu items for %s",
                len(self._runtime_menu_items),
                self.name,
            )

        # Icons of alerts stay until the alert is cleared, also over a restart
        alert_icons = []
        if alerts := self._hass.data[DOMAIN].get("AlertsManager"):
            entity_id = get_sensor_entity_from_instance(
                self._hass, self._config.entry_id
            )
            alert_icons = alerts.get_status_icons(entity_id)

        # Build internal lists: config + runtime
        # Config icons first
        self._internal_status_icons = list(d.status_icons.copy())

        # Add runtime icons (avoid duplicates)
        for icon in [*self._runtime_status_icons, *alert_icons]:
            if icon not in self._internal_status_icons:
                self._internal_status_icons.append(icon)

        # Same for menu items
        self._internal_menu_items = list(d.menu_items.copy())

        for item in self._runtime_menu_items:
            if (
                item not in self._internal_menu_items
                and item not in self._internal_status_icons
            ):
                self._internal_menu_items.append(item)

        self._menu_timeout = d.menu_timeout
        self._build()

        return True

    async def async_setup_once(self) -> bool:
        """Set up menu manager services that should only be registered once."""
        MenuManagerServices(self._hass).register()
        return True

    async def async_unload(self) -> bool:
        """Stop the MenuManager."""
        return True

    async def async_unload_last(self):
        """Unload the last instance of MenuManager."""
        MenuManagerServices(self._hass).unregister()
        return True

    def _get_status(self) -> StatusManager:
        """Return the status of the device, which this module waits for."""
        return self._hass.data[DOMAIN][DEVICES][self._config.entry_id]["StatusManager"]

    def add_items(
        self,
        items: StatusOrMenuItemsType,
        menu: bool = False,
        show_menu: bool = False,
        timeout: int | None = None,
        keep: bool = False,
    ) -> None:
        """Add status/menu items, and keep them over a restart if asked."""
        items = self.normalize_items(items)
        if isinstance(items, str):
            items = [items]
        elif not items:
            _LOGGER.warning("No valid items to add")
            return

        _LOGGER.debug("Adding items %s to %s", items, self.name)

        # Add items to menu or status items
        for item in items:
            self._add_remove_menu_item(
                item, True, keep
            ) if menu else self._add_remove_status_item(item, True, keep)

        # Handle item timeout for auto-remove
        if timeout:
            task_id = len(self._item_remove_timeouts) + 1
            task = self._config.async_create_background_task(
                self._hass,
                self._delayed_remove_items(task_id, items, menu, timeout),
                name=f"delayed_remove_items-{self.name}-{task_id}",
            )
            self._item_remove_timeouts[task_id] = task

        # Update menu and show if required
        self._build(show_menu)

    def remove_items(
        self,
        items: StatusOrMenuItemsType,
        menu: bool = False,
    ) -> None:
        """Remove status/menu icons."""
        items = self.normalize_items(items)
        if isinstance(items, str):
            items = [items]
        elif not items:
            _LOGGER.warning("No valid items to remove")
            return

        for item in items:
            self._add_remove_menu_item(
                item, False
            ) if menu else self._add_remove_status_item(item, False)

        self._build()

    @callback
    def toggle_menu(self, show: bool | None = None, timeout: int | None = None) -> None:
        """Toggle menu visibility for an entity."""
        # Check if menu is enabled
        if (
            self._config.runtime_data.dashboard.display_settings.menu_config
            == VAMenuConfig.DISABLED
        ):
            _LOGGER.warning("Menu is not enabled for %s", self.name)
            return

        # Cancel any existing timeout
        if self._menu_timeout_task and not self._menu_timeout_task.done():
            self._menu_timeout_task.cancel()

        # Determine new state
        _LOGGER.debug("Toggle menu for %s: show=%s", self.name, show)
        self.active = show if show is not None else not self.active

        # Notify
        self._notify_update()

        # Use config timeout if not set
        if not timeout:
            timeout = self._menu_timeout

        # Handle timeout for auto-close
        if self.active and timeout:
            self._menu_timeout_task = self._config.async_create_background_task(
                self._hass,
                self._menu_display_timeout_task(timeout),
                name=f"menu_timeout_{slugify(self.name)}",
            )

    def _build(self, show_menu: bool | None = None) -> None:
        """Update menu manager state based on changes from sensor entity."""

        # Status icons should be in reverse of order added to show right to left
        self.status_icons = self._internal_status_icons[::-1]

        # Filter icons that are also in status icons from menu items
        # Menu items should be in reverse order of added to show right to left
        self.menu_items = [
            item
            for item in self._internal_menu_items[::-1]
            if item not in self.status_icons
        ]

        # The status is stored, so these are there again after a restart
        status = self._get_status()
        status.added_status_icons = list(self._runtime_status_icons)
        status.added_menu_items = list(self._runtime_menu_items)

        if show_menu:
            self.toggle_menu(show_menu)
        else:
            # Update sensor attributes via dispatcher
            self._notify_update()

    def _notify_update(self) -> None:
        """Notify that an update has occurred."""

        async_dispatcher_send(
            self._hass,
            f"{DOMAIN}_{self._config.entry_id}_event",
            VAEvent(
                VAEventType.ICONS_UPDATE,
                {
                    "status_icons": self.status_icons,
                    "menu_items": self.menu_items,
                    "menu_active": self.active,
                },
            ),
        )

    def _add_remove_status_item(
        self, icon: str, add: bool, keep: bool = False
    ) -> None:
        """Add or remove a status item."""
        if add:
            if icon not in self._internal_status_icons:
                self._internal_status_icons.append(icon)
                _LOGGER.debug("Added status icon %s to %s", icon, self.name)

            # Track as runtime addition (if not already tracked)
            if keep and icon not in self._runtime_status_icons:
                self._runtime_status_icons.append(icon)
                _LOGGER.debug(
                    "Tracked %s as runtime status icon for %s", icon, self.name
                )
        else:
            # Remove from internal list
            if icon in self._internal_status_icons:
                self._internal_status_icons.remove(icon)
                _LOGGER.debug("Removed status icon %s from %s", icon, self.name)

            # Remove from runtime tracking
            if icon in self._runtime_status_icons:
                self._runtime_status_icons.remove(icon)
                _LOGGER.debug(
                    "Removed %s from runtime tracking for %s", icon, self.name
                )

    def _add_remove_menu_item(self, icon: str, add: bool, keep: bool = False) -> None:
        """Add or remove a menu item."""
        if add:
            if icon not in self._internal_menu_items:
                self._internal_menu_items.append(icon)
                _LOGGER.debug("Added menu item %s to %s", icon, self.name)

            # Track as runtime addition (if not already tracked)
            if keep and icon not in self._runtime_menu_items:
                self._runtime_menu_items.append(icon)
                _LOGGER.debug("Tracked %s as runtime menu item for %s", icon, self.name)
        else:
            # Remove from internal list
            if icon in self._internal_menu_items:
                self._internal_menu_items.remove(icon)
                _LOGGER.debug("Removed menu item %s from %s", icon, self.name)

            # Remove from runtime tracking
            if icon in self._runtime_menu_items:
                self._runtime_menu_items.remove(icon)
                _LOGGER.debug(
                    "Removed %s from runtime tracking for %s", icon, self.name
                )

    async def _delayed_remove_items(
        self, task_id: int, items: StatusOrMenuItemsType, menu: bool, delay: int
    ) -> None:
        """Remove a status item after a delay."""
        await asyncio.sleep(delay)
        self.remove_items(items, menu)
        with contextlib.suppress(KeyError):
            del self._item_remove_timeouts[task_id]

    async def _menu_display_timeout_task(self, timeout: int) -> None:
        """Setup timeout for menu."""
        await asyncio.sleep(timeout)
        self.toggle_menu(False)

    def normalize_items(self, raw_input: Any) -> StatusOrMenuItemsType | None:
        """Normalize and validate status item input.

        Handles various input formats:
        - Single string
        - List of strings
        - JSON string representing a list
        - Dictionary with attributes

        Returns:
        - Single string
        - List of strings
        - None if invalid input
        """
        if raw_input is None:
            return None

        if isinstance(raw_input, str):
            if raw_input.startswith("[") and raw_input.endswith("]"):
                try:
                    parsed = json.loads(raw_input)
                    if isinstance(parsed, list):
                        string_items = [str(item) for item in parsed if item]
                        return string_items or None
                except json.JSONDecodeError:
                    return raw_input or None
                else:
                    return None
            return raw_input or None

        if isinstance(raw_input, list):
            string_items = [str(item) for item in raw_input if item]
            return string_items or None

        if isinstance(raw_input, dict):
            if "id" in raw_input:
                return str(raw_input["id"])
            if "name" in raw_input:
                return str(raw_input["name"])
            if "value" in raw_input:
                return str(raw_input["value"])

        return None


class MenuManagerServices:
    """Class to manage menu manager services."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize the menu manager services."""
        self._hass = hass
        self.register()

    def register(self):
        """Register menu manager services."""
        self._hass.services.async_register(
            DOMAIN,
            "toggle_menu",
            self._handle_toggle_menu,
            schema=TOGGLE_MENU_SERVICE_SCHEMA,
        )

        self._hass.services.async_register(
            DOMAIN,
            "add_status_item",
            self._handle_add_status_item,
            schema=ADD_ITEM_SERVICE_SCHEMA,
        )

        self._hass.services.async_register(
            DOMAIN,
            "remove_status_item",
            self._handle_remove_status_item,
            schema=REMOVE_ITEM_SERVICE_SCHEMA,
        )

    def unregister(self):
        """Unregister menu manager services."""
        self._hass.services.async_remove(DOMAIN, "toggle_menu")
        self._hass.services.async_remove(DOMAIN, "add_status_item")
        self._hass.services.async_remove(DOMAIN, "remove_status_item")

    @callback
    def _handle_toggle_menu(self, call: ServiceCall):
        """Handle toggle menu service call."""
        entity_id = call.data.get(ATTR_ENTITY_ID)
        show = call.data.get("show", None)
        timeout = call.data.get(ATTR_TIMEOUT)

        if menu_manager := MenuManager.get(
            self._hass, get_config_entry_by_entity_id(self._hass, entity_id)
        ):
            menu_manager.toggle_menu(show, timeout=timeout)

    @callback
    def _handle_add_status_item(self, call: ServiceCall):
        """Handle add status item service call."""
        entity_id = call.data.get(ATTR_ENTITY_ID)
        raw_status_item = call.data.get(ATTR_STATUS_ITEM)
        menu = call.data.get(ATTR_MENU, False)
        timeout = call.data.get(ATTR_TIMEOUT)

        if menu_manager := MenuManager.get(
            self._hass, get_config_entry_by_entity_id(self._hass, entity_id)
        ):
            status_items = menu_manager.normalize_items(raw_status_item)
            if not status_items:
                raise ServiceValidationError("Invalid or empty status_item provided")
            # An item with a timeout would stay forever after a restart
            menu_manager.add_items(
                items=status_items, menu=menu, timeout=timeout, keep=not timeout
            )

    @callback
    def _handle_remove_status_item(self, call: ServiceCall):
        """Handle remove status item service call."""
        entity_id = call.data.get(ATTR_ENTITY_ID)
        raw_status_item = call.data.get(ATTR_STATUS_ITEM)
        menu = call.data.get(ATTR_MENU, False)

        if menu_manager := MenuManager.get(
            self._hass, get_config_entry_by_entity_id(self._hass, entity_id)
        ):
            status_items = menu_manager.normalize_items(raw_status_item)
            if not status_items:
                raise ServiceValidationError("Invalid or empty status_item provided")
            menu_manager.remove_items(items=status_items, menu=menu)
