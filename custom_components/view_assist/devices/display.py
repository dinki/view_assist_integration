"""Mode management for the view_assist custom component."""

import asyncio
from asyncio import Task
import contextlib
from datetime import timedelta
from enum import StrEnum
import logging
from time import monotonic
from typing import Any

import probatio

from homeassistant.components.assist_satellite.entity import AssistSatelliteState
from homeassistant.core import Context, HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.script import Script
from homeassistant.util import dt as dt_util

from ..const import DEVICES, DOMAIN, VAMode  # noqa: TID252
from ..helpers import get_mute_switch_entity_id  # noqa: TID252
from ..typed import VAConfigEntry, VAEvent, VAEventType, VATapAction  # noqa: TID252
from .alarm import AlarmManager
from .base import DeviceModule
from .navigation import NavigationManager
from .status import StatusManager


class TimeOutMode(StrEnum):
    """Enumeration for different timeout modes."""

    NORMAL = "normal"
    CYCLE = "cycle"


_LOGGER = logging.getLogger(__name__)

TAP_ACTION_CONFIG_ATTRS = {
    "single-tap": "single_tap_action",
    "double-tap": "double_tap_action",
    "triple-tap": "triple_tap_action",
    "long-press": "long_press_action",
}

MAX_FAST_NAVIGATION_ATTEMPTS = 5
NAVIGATION_BACKOFF_INTERVAL = 5


class DisplayManager(DeviceModule):
    """Class to manage display device modes."""

    _dependencies = ["NavigationManager", "MenuManager", "StatusManager"]

    @classmethod
    def get(cls, hass: HomeAssistant, config: VAConfigEntry) -> DisplayManager | None:
        """Get the instance for a config entry."""
        try:
            return hass.data[DOMAIN][DEVICES][config.entry_id][cls.__name__]
        except KeyError:
            return None

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialize the display manager."""
        super().__init__(hass, config)
        self._mode_history: list[str] = [VAMode.NORMAL]
        self._activity_monitoring_task: Task | None = None
        self._inactivity_nav_attempts: int = 0
        self._inactivity_nav_last_attempt: float = 0.0

        self._cycle_interval: int = 15
        self._cycle_current_view_index: int = 0

    async def async_setup(self) -> bool:
        """Set up the DisplayManager."""

        # Start inactivity monitoring for the display device
        self._activity_monitoring_task = self._hass.async_create_background_task(
            self.async_start_inactivity_monitoring(),
            name=f"start_inactivity_monitoring_{self._config.entry_id}",
        )

        # Listen for screen tap actions from the browser's device
        self._config.async_on_unload(
            async_dispatcher_connect(
                self._hass,
                f"{DOMAIN}_{self._config.entry_id}_event",
                self._handle_screen_tap_action,
            )
        )
        return True

    async def async_unload(self) -> None:
        """Unload the DisplayManager."""
        if self._activity_monitoring_task:
            self._activity_monitoring_task.cancel()
            self._activity_monitoring_task = None

    async def async_start_inactivity_monitoring(self) -> None:
        """Start monitoring inactivity for the display device."""
        sm = StatusManager.get(self._hass, self._config)
        with contextlib.suppress(asyncio.CancelledError):
            while True:
                await asyncio.sleep(1)  # Check inactivity every 1 second

                # Skip if assist is active, on hold screen, timer is sounding or in a game
                if (
                    sm.assist_state != AssistSatelliteState.IDLE
                    or (sm.hold and sm.current_path == sm.hold_view)
                    or sm.alarm_sounding
                    or sm.game_active
                ):
                    continue

                camera_timeout = self._get_camera_timeout(sm)
                if sm.mode == VAMode.CYCLE:
                    timeout = self._cycle_interval
                else:
                    timeout = camera_timeout or sm.current_activity_timeout

                inactive = sm.last_activity and (
                    dt_util.now() - sm.last_activity > timedelta(seconds=timeout)
                )
                timed_out = sm.force_activity_timeout_flag or inactive
                if not timed_out:
                    self._inactivity_nav_attempts = 0
                    continue

                # A device with its screen off never confirms the view change
                now = monotonic()
                if (
                    self._inactivity_nav_attempts >= MAX_FAST_NAVIGATION_ATTEMPTS
                    and now - self._inactivity_nav_last_attempt
                    < NAVIGATION_BACKOFF_INTERVAL
                ):
                    continue

                sm.force_activity_timeout_flag = False
                if camera_timeout and inactive:
                    # Setting the mode to normal also turns night mode off
                    night_mode = sm.night_mode
                    sm.mode = VAMode.NORMAL
                    sm.night_mode = night_mode
                view = self._choose_inactivity_view(sm)

                if view and sm.current_path != view:
                    self._inactivity_nav_attempts += 1
                    self._inactivity_nav_last_attempt = now
                    if nm := NavigationManager.get(self._hass, self._config):
                        nm.browser_navigate(view)
                    sm.clear_view_data()
                else:
                    self._inactivity_nav_attempts = 0

    def _get_camera_timeout(self, sm: StatusManager) -> int:
        """Return the seconds the camera view stays, or 0 if it does not time out."""
        if (
            sm.mode != VAMode.CAMERA
            or sm.hold
            or sm.current_path != sm.config.dashboard.camera
        ):
            return 0
        return sm.config.default.camera_timeout

    def _choose_inactivity_view(self, sm: StatusManager) -> str | None:
        """Handle navigation when inactivity timeout occurs."""

        if sm.hold:
            return sm.hold_view if sm.current_path != sm.hold_view else None

        if sm.mode == VAMode.CYCLE:
            return self._get_cycle_next_view()

        if sm.config.dashboard.display_settings.keep_timer_screen_on and sm.has_timers:
            return (
                sm.config.dashboard.timers
                if sm.current_path != sm.config.dashboard.timers
                else None
            )

        if sm.mode == VAMode.CAMERA:
            return (
                sm.config.dashboard.camera
                if sm.current_path != sm.config.dashboard.camera
                else None
            )

        if sm.is_music_playing:
            return (
                sm.config.dashboard.music
                if sm.current_path != sm.config.dashboard.music
                else None
            )

        return sm.config.dashboard.home

    def _get_cycle_next_view(self) -> str | None:
        if sm := StatusManager.get(self._hass, self._config):
            cycle_views = sm.config.dashboard.display_settings.cycle_views
            if cycle_views:
                self._cycle_current_view_index = (
                    self._cycle_current_view_index + 1
                ) % len(cycle_views)
                return self._get_view_path(cycle_views[self._cycle_current_view_index])
        return None

    def _get_view_path(self, view: str) -> str | None:
        if sm := StatusManager.get(self._hass, self._config):
            if hasattr(sm.config.dashboard, view):
                return getattr(sm.config.dashboard, view)
            return f"{sm.config.dashboard.dashboard}/{view}"
        return None

    async def _handle_screen_tap_action(self, event: VAEvent) -> None:
        """Run the configured action for a screen tap."""
        if event.event_name != VAEventType.SCREEN_TAP:
            return

        if (am := AlarmManager.get(self._hass, self._config)) and am.uses_tap:
            return

        action = event.payload.get("action")
        if not (attr := TAP_ACTION_CONFIG_ATTRS.get(action)):
            return

        tap_actions = self._config.runtime_data.dashboard.tap_actions
        if not (choice := getattr(tap_actions, attr)):
            return

        _LOGGER.info("Performing screen tap action: %s", action)
        if isinstance(choice, str):
            await self._run_built_in_tap_action(VATapAction(choice))
        else:
            await self._run_custom_tap_action(action, choice)

    async def _run_built_in_tap_action(self, action: VATapAction) -> None:
        """Run a built in tap action."""
        sm = StatusManager.get(self._hass, self._config)

        match action:
            case VATapAction.NO_ACTION:
                return
            case VATapAction.HOLD | VATapAction.UNHOLD | VATapAction.TOGGLE_HOLD:
                hold = (
                    not sm.hold
                    if action == VATapAction.TOGGLE_HOLD
                    else action == VATapAction.HOLD
                )
                await sm.handle_set_state_action_call({"hold": hold})
            case VATapAction.MUTE | VATapAction.UNMUTE | VATapAction.TOGGLE_MUTE:
                mute_entity_id = get_mute_switch_entity_id(
                    self._hass, self._config.runtime_data.core.mic_device
                )
                if not mute_entity_id:
                    return
                service = {
                    VATapAction.MUTE: "turn_on",
                    VATapAction.UNMUTE: "turn_off",
                    VATapAction.TOGGLE_MUTE: "toggle",
                }[action]
                await self._hass.services.async_call(
                    "switch", service, {"entity_id": mute_entity_id}
                )
            case VATapAction.NAVIGATE_HOME:
                if nm := NavigationManager.get(self._hass, self._config):
                    nm.navigate_home()

    async def _run_custom_tap_action(
        self, tap: str, sequence: list[dict[str, Any]]
    ) -> None:
        """Run a custom action sequence from the action selector."""
        sm = StatusManager.get(self._hass, self._config)
        try:
            validated = cv.SCRIPT_SCHEMA(sequence)
        except probatio.Invalid:
            _LOGGER.error(
                "Invalid custom %s action for %s",
                tap,
                self._config.runtime_data.core.name,
            )
            return

        script = Script(
            hass=self._hass,
            sequence=validated,
            name=f"{self._config.runtime_data.core.name} {tap}",
            domain=DOMAIN,
        )
        run_variables = (
            {
                "device_entity_id": sm.entity_id,
                "assist_satellite": sm.config.core.mic_device,
            }
            if sm
            else None
        )
        _LOGGER.debug(
            "Running custom tap action %s with variables: %s",
            script.name,
            run_variables,
        )

        await script.async_run(
            run_variables,
            Context(),
        )
