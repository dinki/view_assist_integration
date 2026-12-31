"""Show alerts on satellites, such as a doorbell camera or a finished washer.

An alert has a name, so that clearing it can undo what showing it did. What is shown
and spoken comes from the action call.
"""

import asyncio
from collections import defaultdict
from collections.abc import Mapping
import logging
from typing import Any

import voluptuous as vol

from homeassistant.const import ATTR_ENTITY_ID, ATTR_ICON, ATTR_NAME, STATE_OFF, STATE_ON
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store

from ..const import DOMAIN  # noqa: TID252
from ..devices.menu import MenuManager  # noqa: TID252
from ..devices.navigation import NavigationManager  # noqa: TID252
from ..devices.status import StatusManager  # noqa: TID252
from ..helpers import (  # noqa: TID252
    get_alarm_switch_entity_id,
    get_config_entry_by_entity_id,
    get_integration_entries,
    get_screen_switch_entity_id,
    get_sensor_entity_from_instance,
)
from ..typed import DISPLAY_DEVICE_TYPES, VAConfigEntry  # noqa: TID252
from .intercom import DATA_CALL
from .services import ATTR_DEVICE_GROUP, DEVICE_GROUPS
from .timers import TimerManager
from .timers.typed import TimerClass, TimerStatus
from .websocket import BROWSER_IDS

_LOGGER = logging.getLogger(__name__)

SHOW_ALERT = "show_alert"
CLEAR_ALERT = "clear_alert"

ATTR_CAMERAS = "cameras"
ATTR_HEADER = "header"
ATTR_LINE1 = "line1"
ATTR_LINE2 = "line2"
ATTR_SPEECH = "speech"
ATTR_STATUS_ICON = "status_icon"
ATTR_TIMEOUT = "timeout"
ATTR_URGENT = "urgent"
ATTR_VARIABLES = "variables"
ATTR_VIEW = "view"
ATTR_WAKE_SCREEN = "wake_screen"

ALERT_VIEW = "alert"
CAMERA_VIEW = "camera"
ALERT_DATA = "alert_data"
MDI_PREFIX = "mdi:"
# How often to look if a ringing timer or a call has ended
BUSY_CHECK_SECONDS = 1
# How long a display that was asleep has to connect again
CONNECT_SECONDS = 20
# A display that connects is sent home after a second, which must be over
SETTLE_SECONDS = 1.5
# The alert that the side panel shows to try one out
TEST_ALERT = "view_assist_test_alert"

_NAME = vol.All(cv.string, vol.Strip, vol.Length(min=1))

SHOW_FIELDS = {
    vol.Required(ATTR_NAME): _NAME,
    vol.Optional(ATTR_HEADER, default=""): cv.string,
    vol.Optional(ATTR_LINE1, default=""): cv.string,
    vol.Optional(ATTR_LINE2, default=""): cv.string,
    vol.Optional(ATTR_ICON, default=""): cv.string,
    vol.Optional(ATTR_CAMERAS, default=list): cv.entities_domain("camera"),
    vol.Optional(ATTR_VIEW, default=""): cv.string,
    vol.Optional(ATTR_VARIABLES, default=dict): dict,
    vol.Optional(ATTR_STATUS_ICON, default=""): cv.string,
    vol.Optional(ATTR_SPEECH, default=""): cv.string,
    vol.Optional(ATTR_TIMEOUT): cv.positive_int,
    vol.Optional(ATTR_WAKE_SCREEN, default=False): cv.boolean,
    vol.Optional(ATTR_URGENT, default=False): cv.boolean,
}
SHOW_SCHEMA = vol.Schema(SHOW_FIELDS)
SHOW_ALERT_SCHEMA = vol.All(
    vol.Schema(
        {
            **SHOW_FIELDS,
            vol.Exclusive(ATTR_ENTITY_ID, "target"): vol.All(
                cv.entity_ids, vol.Length(min=1)
            ),
            vol.Exclusive(ATTR_DEVICE_GROUP, "target"): vol.In(DEVICE_GROUPS),
        }
    ),
    cv.has_at_least_one_key(ATTR_ENTITY_ID, ATTR_DEVICE_GROUP),
)
CLEAR_ALERT_SCHEMA = vol.Schema(
    {
        vol.Required(ATTR_NAME): _NAME,
        vol.Optional(ATTR_ENTITY_ID): cv.entity_ids,
    }
)


class AlertsManager:
    """Class to show and clear alerts."""

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialise."""
        self.hass = hass
        self.config = config
        self._store: Store[dict[str, dict[str, dict[str, Any]]]] = Store(
            hass, 1, f"{DOMAIN}.alerts"
        )
        # Alert name -> satellite -> what it shows there. Kept over a restart, so
        # that status icons can be shown again and alerts can still be cleared
        self._alerts: dict[str, dict[str, dict[str, Any]]] = {}
        # A satellite refuses an announcement while it plays another
        self._speech_locks: defaultdict[str, asyncio.Lock] = defaultdict(asyncio.Lock)
        # Alert name and satellite -> waits for a ringing timer or a call to end
        self._waiting: dict[tuple[str, str], asyncio.Task[None]] = {}

    async def async_setup(self) -> bool:
        """Load the active alerts and add the actions."""
        self._alerts = await self._store.async_load() or {}
        self._alerts.pop(TEST_ALERT, None)
        self.hass.services.async_register(
            DOMAIN, SHOW_ALERT, self._async_handle_show, schema=SHOW_ALERT_SCHEMA
        )
        self.hass.services.async_register(
            DOMAIN, CLEAR_ALERT, self._async_handle_clear, schema=CLEAR_ALERT_SCHEMA
        )
        return True

    async def async_unload(self) -> bool:
        """Remove the actions."""
        for task in self._waiting.values():
            task.cancel()
        self._waiting.clear()
        self.hass.services.async_remove(DOMAIN, SHOW_ALERT)
        self.hass.services.async_remove(DOMAIN, CLEAR_ALERT)
        return True

    def get_status_icons(self, entity_id: str) -> list[str]:
        """Return the icons that a satellite must show for its active alerts."""
        return [
            icon
            for alert in self._alerts.values()
            if (icon := alert.get(entity_id, {}).get("status_icon"))
        ]

    def is_active(self, name: str) -> bool:
        """Return if an alert was shown and not cleared since."""
        return name in self._alerts

    def is_showing(self, name: str) -> bool:
        """Return if any satellite shows an alert or its status icon right now."""
        for entity_id, alert in self._alerts.get(name, {}).items():
            if alert["status_icon"] or (name, entity_id) in self._waiting:
                return True
            satellite = self._get_satellite(entity_id)
            if satellite and self._is_on_screen(satellite[1], alert):
                return True
        return False

    async def async_rename(self, name: str, new_name: str) -> None:
        """Keep an alert that is active when it gets another name."""
        if name == new_name or name not in self._alerts:
            return
        self._alerts[new_name] = self._alerts.pop(name)
        for entity_id in self._alerts[new_name]:
            if task := self._waiting.pop((name, entity_id), None):
                self._waiting[(new_name, entity_id)] = task
        await self._store.async_save(self._alerts)

    async def _async_handle_show(self, call: ServiceCall) -> None:
        """Show an alert from an action call."""
        if not await self.async_show(self._get_entity_ids(call), call.data):
            raise HomeAssistantError("The alert could not be shown on any satellite")

    async def async_show(
        self, entity_ids: list[str], data: Mapping[str, Any], keep: bool = True
    ) -> bool:
        """Show an alert on every satellite that is available.

        One that is not kept is only shown. It is not active, so it needs no clearing.
        """
        shown = False
        for entity_id in entity_ids:
            if (satellite := self._get_satellite(entity_id)) is None:
                _LOGGER.warning(
                    "Alert %s skipped %s, which is not available",
                    data[ATTR_NAME],
                    entity_id,
                )
                continue
            entry, status = satellite
            try:
                await self._async_show(entity_id, entry, status, data, keep)
            except Exception:
                # The other satellites must still get the alert
                _LOGGER.exception("Alert %s failed on %s", data[ATTR_NAME], entity_id)
                continue
            shown = True
        await self._store.async_save(self._alerts)
        return shown

    async def _async_handle_clear(self, call: ServiceCall) -> None:
        """Undo an alert. One that is not active is not a mistake."""
        await self.async_clear(call.data[ATTR_NAME], call.data.get(ATTR_ENTITY_ID))

    async def async_clear(
        self,
        name: str,
        entity_ids: list[str] | None = None,
        close: bool = True,
        leave_icon: bool = False,
    ) -> list[str]:
        """Undo an alert, and return the satellites where it was active."""
        active = self._alerts.get(name, {})
        cleared = []
        for entity_id in list(active) if entity_ids is None else entity_ids:
            if entity_id not in active:
                continue
            self._stop_waiting(name, entity_id)
            if (satellite := self._get_satellite(entity_id)) is None:
                _LOGGER.warning(
                    "Alert %s not cleared on %s, which is not available",
                    name,
                    entity_id,
                )
                continue
            entry, status = satellite
            alert = active.pop(entity_id)
            cleared.append(entity_id)
            icon = alert["status_icon"]
            if not leave_icon:
                self._remove_icon(entity_id, entry, icon)
            elif icon and (menu := MenuManager.get(self.hass, entry)):
                # No longer part of an alert, so the satellite has to remember it
                menu.add_items(icon, keep=True)
            if close and self._is_on_screen(status, alert):
                # Goes to the view that is due, such as music that is playing
                status.force_activity_timeout(0)
        if not active:
            self._alerts.pop(name, None)
        await self._store.async_save(self._alerts)
        return cleared

    async def async_clear_icon(self, entity_id: str, icon: str) -> None:
        """Clear the alerts that show a status icon on a satellite."""
        for name, alert in list(self._alerts.items()):
            if alert.get(entity_id, {}).get("status_icon") == icon:
                await self.async_clear(name, [entity_id])

    def remove_icon(self, entity_ids: list[str], icon: str) -> None:
        """Remove a status icon from satellites, whatever put it there."""
        for entity_id in entity_ids:
            if satellite := self._get_satellite(entity_id):
                self._remove_icon(entity_id, satellite[0], icon)

    def _get_entity_ids(self, call: ServiceCall) -> list[str]:
        """Return the satellites that were chosen."""
        if group := call.data.get(ATTR_DEVICE_GROUP):
            return [
                entity_id
                for entry in get_integration_entries(self.hass, DEVICE_GROUPS[group])
                if (
                    entity_id := get_sensor_entity_from_instance(
                        self.hass, entry.entry_id
                    )
                )
            ]
        entity_ids = list(dict.fromkeys(call.data[ATTR_ENTITY_ID]))
        for entity_id in entity_ids:
            entry = get_config_entry_by_entity_id(self.hass, entity_id)
            if entry is not None and entry.domain != DOMAIN:
                raise ServiceValidationError(
                    f"{entity_id} is not a View Assist satellite"
                )
        return entity_ids

    def _get_satellite(
        self, entity_id: str
    ) -> tuple[VAConfigEntry, StatusManager] | None:
        """Return the config entry and status of a satellite that is loaded."""
        entry = get_config_entry_by_entity_id(self.hass, entity_id)
        status = StatusManager.get(self.hass, entry) if entry else None
        return (entry, status) if status else None

    async def _async_show(
        self,
        entity_id: str,
        entry: VAConfigEntry,
        status: StatusManager,
        data: Mapping[str, Any],
        keep: bool,
    ) -> None:
        """Show an alert on one satellite, in place of one with the same name."""
        has_display = entry.runtime_data.core.type in DISPLAY_DEVICE_TYPES
        name = data[ATTR_NAME]
        cameras = data[ATTR_CAMERAS]
        text = {
            key: data[key] for key in (ATTR_ICON, ATTR_HEADER, ATTR_LINE1, ATTR_LINE2)
        }
        has_text = any(text.values())
        view = data[ATTR_VIEW] or (
            CAMERA_VIEW if cameras else ALERT_VIEW if has_text else ""
        )
        path = self._get_path(entry, view) if has_display else ""
        icon = self._get_status_icon(data[ATTR_STATUS_ICON], view)
        if not has_display:
            icon = ""

        self._stop_waiting(name, entity_id)
        if keep:
            alerts = self._alerts.setdefault(name, {})
            old_icon = alerts.pop(entity_id, {}).get("status_icon", "")
            if old_icon != icon:
                self._remove_icon(entity_id, entry, old_icon)
            alerts[entity_id] = {
                "status_icon": icon,
                "path": path,
                "cameras": cameras,
                ALERT_DATA: text if has_text else None,
            }

        if icon and (menu := MenuManager.get(self.hass, entry)):
            menu.add_items(icon)
        variables = dict(data[ATTR_VARIABLES])
        if has_text:
            variables[ALERT_DATA] = text
        if not has_display:
            variables = {}
        if data[ATTR_URGENT] or not self._is_busy(entity_id, status):
            await self._async_present(entry, status, data, path, variables)
            return
        self._waiting[(name, entity_id)] = self.hass.async_create_background_task(
            self._async_present_later(entity_id, data, path, variables),
            name=f"alert_waiting_{entity_id}",
        )

    async def _async_present_later(
        self,
        entity_id: str,
        data: Mapping[str, Any],
        path: str,
        variables: dict[str, Any],
    ) -> None:
        """Show and speak an alert after a ringing timer or a call has ended."""
        try:
            while satellite := self._get_satellite(entity_id):
                if not self._is_busy(entity_id, satellite[1]):
                    await self._async_present(*satellite, data, path, variables)
                    break
                await asyncio.sleep(BUSY_CHECK_SECONDS)
        finally:
            self._forget_waiting()

    def _forget_waiting(self) -> None:
        """Forget the current task, whose alert can have another name by now."""
        task = asyncio.current_task()
        for key in [key for key, item in self._waiting.items() if item is task]:
            del self._waiting[key]

    def _stop_waiting(self, name: str, entity_id: str) -> None:
        """Do not show an alert that is waiting any more."""
        if task := self._waiting.pop((name, entity_id), None):
            task.cancel()

    def _is_busy(self, entity_id: str, status: StatusManager) -> bool:
        """Return if a satellite rings or is in a call, which an alert must not cover."""
        satellite = status.config.core.mic_device
        switch = get_alarm_switch_entity_id(self.hass, satellite)
        if switch and self.hass.states.is_state(switch, STATE_ON):
            return True
        # The companion app rings by itself, so there only its switch tells when that ends
        if (timers := TimerManager.get(self.hass)) and any(
            timer.status == TimerStatus.SOUNDING
            and (not switch or timer.timer_class == TimerClass.REMINDER)
            for timer in timers.get_timers(entity_id=entity_id)
        ):
            return True
        call = self.hass.data[DOMAIN].get(DATA_CALL)
        return bool(call) and any(
            leg.entity.entity_id == satellite for leg in call.legs
        )

    async def _async_present(
        self,
        entry: VAConfigEntry,
        status: StatusManager,
        data: Mapping[str, Any],
        path: str,
        variables: dict[str, Any],
    ) -> None:
        """Open the view of an alert and speak it."""
        if variables:
            await status.handle_set_state_action_call(variables)
        if path and (navigation := NavigationManager.get(self.hass, entry)):
            is_connected = self._is_connected(entry)
            self._open_view(status, navigation, data, path)
            if data[ATTR_WAKE_SCREEN] and not self._is_do_not_disturb(status):
                await self._async_wake_screen(status)
            if not is_connected:
                self._waiting[(data[ATTR_NAME], status.entity_id)] = (
                    self.hass.async_create_background_task(
                        self._async_open_again(entry, status, navigation, data, path),
                        name=f"alert_reopening_{status.entity_id}",
                    )
                )
        if data[ATTR_SPEECH]:
            # Not waited for, so that an automation is free for its stop trigger
            self.hass.async_create_background_task(
                self._async_speak(status, data[ATTR_SPEECH]),
                name=f"alert_speech_{status.entity_id}",
            )

    def _is_connected(self, entry: VAConfigEntry) -> bool:
        """Return if the display of a satellite is connected."""
        return entry.runtime_data.core.display_device in self.hass.data[DOMAIN].get(
            BROWSER_IDS, {}
        )

    @staticmethod
    def _open_view(
        status: StatusManager,
        navigation: NavigationManager,
        data: Mapping[str, Any],
        path: str,
    ) -> None:
        """Open the view of an alert."""
        # An alert cleared just before, or a display that connects, must not close it
        status.force_activity_timeout_flag = False
        navigation.browser_navigate(
            path,
            view_data={ATTR_CAMERAS: data[ATTR_CAMERAS]}
            if data[ATTR_CAMERAS]
            else None,
            timeout=data.get(ATTR_TIMEOUT),
        )

    async def _async_open_again(
        self,
        entry: VAConfigEntry,
        status: StatusManager,
        navigation: NavigationManager,
        data: Mapping[str, Any],
        path: str,
    ) -> None:
        """Open the view of an alert on a display that only connects after it wakes."""
        try:
            for _ in range(CONNECT_SECONDS):
                await asyncio.sleep(1)
                if self._is_connected(entry):
                    await asyncio.sleep(SETTLE_SECONDS)
                    self._open_view(status, navigation, data, path)
                    break
        finally:
            self._forget_waiting()

    @staticmethod
    def _get_path(entry: VAConfigEntry, view: str) -> str:
        """Return the path of a view, which can be given by its name."""
        if not view or view.startswith("/"):
            return view
        return f"/{entry.runtime_data.dashboard.dashboard.strip('/')}/{view}"

    @staticmethod
    def _get_status_icon(icon: str, view: str) -> str:
        """Return a status icon, as the display only knows some icons by name.

        A tap on any other icon opens the view of the alert.
        """
        if not icon.startswith(MDI_PREFIX):
            return icon
        return f"view:{view or ALERT_VIEW}|{icon.removeprefix(MDI_PREFIX)}"

    def _remove_icon(self, entity_id: str, entry: VAConfigEntry, icon: str) -> None:
        """Remove a status icon, unless another alert still shows the same one."""
        if not icon or any(
            alert.get(entity_id, {}).get("status_icon") == icon
            for alert in self._alerts.values()
        ):
            return
        if menu := MenuManager.get(self.hass, entry):
            menu.remove_items(icon)

    @staticmethod
    def _is_on_screen(status: StatusManager, alert: dict[str, Any]) -> bool:
        """Return if a satellite still shows an alert, and not something newer."""
        path = (status.current_path or "").split("?")[0].strip("/")
        if not alert["path"] or path != alert["path"].split("?")[0].strip("/"):
            return False
        if alert["cameras"]:
            return status.cameras == alert["cameras"]
        if alert[ALERT_DATA]:
            return (status.extra_data or {}).get(ALERT_DATA) == alert[ALERT_DATA]
        return True

    @staticmethod
    def _is_do_not_disturb(status: StatusManager) -> bool:
        """Return if a satellite must stay silent and dark."""
        # Stored as "on" from the config and as a bool when set by voice
        return status.do_not_disturb in (STATE_ON, True)

    async def _async_wake_screen(self, status: StatusManager) -> None:
        """Turn on the screen, if it is off and the satellite can do that."""
        switch = get_screen_switch_entity_id(self.hass, status.config.core.mic_device)
        if switch and self.hass.states.is_state(switch, STATE_OFF):
            await self.hass.services.async_call(
                "switch", "turn_on", {ATTR_ENTITY_ID: switch}, blocking=False
            )

    async def _async_speak(self, status: StatusManager, message: str) -> None:
        """Speak on a satellite, after any other alert that it is speaking."""
        if self._is_do_not_disturb(status):
            return
        satellite = status.config.core.mic_device
        async with self._speech_locks[satellite]:
            try:
                await self.hass.services.async_call(
                    "assist_satellite",
                    "announce",
                    {"message": message, "preannounce": True},
                    target={ATTR_ENTITY_ID: satellite},
                    blocking=True,
                )
            except (HomeAssistantError, vol.Invalid) as err:
                _LOGGER.warning("Alert could not be spoken on %s: %s", satellite, err)
