"""Attract mode, which shows random screens while a satellite is not being used."""

import asyncio
from asyncio import Task
import contextlib
from datetime import datetime, timedelta
import logging
import random
from typing import Any

import probatio

from homeassistant.components.assist_satellite.entity import AssistSatelliteState
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.script import Script
from homeassistant.util import dt as dt_util

from ..const import DEVICES, DOMAIN, VAMode  # noqa: TID252
from ..core.conversation_monitor import ConversationMonitor  # noqa: TID252
from ..core.intercom import DATA_CALL  # noqa: TID252
from ..core.timers import TimerManager  # noqa: TID252
from ..core.timers.typed import TimerClass, TimerStatus  # noqa: TID252
from ..typed import AttractConfig, VAConfigEntry  # noqa: TID252
from .base import DeviceModule
from .navigation import NavigationManager
from .status import StatusManager

_LOGGER = logging.getLogger(__name__)

CHECK_INTERVAL = 1
# Satellites that become due together start at different times
MAX_START_DELAY = 20
# A view may open shortly after its command has finished
SETTLE_SECONDS = 2
# Keeps the normal view timeout from closing a screen before its time is up
VIEW_TIMEOUT_MARGIN = 60


class AttractManager(DeviceModule):
    """Class to show random screens on an idle display."""

    _dependencies = ["StatusManager"]

    @classmethod
    def get(cls, hass: HomeAssistant, config: VAConfigEntry) -> AttractManager | None:
        """Get the instance for a config entry."""
        try:
            return hass.data[DOMAIN][DEVICES][config.entry_id][cls.__name__]
        except KeyError:
            return None

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialize the attract manager."""
        super().__init__(hass, config)
        self._task: Task | None = None
        self._idle_since: datetime = dt_util.now()
        self._queue: list[dict[str, Any]] = []
        # A test and a round must not change the screen at the same time
        self._lock = asyncio.Lock()

    @property
    def _settings(self) -> AttractConfig:
        """Return the settings for this satellite."""
        return self._config.runtime_data.dashboard.attract_settings

    async def async_setup(self) -> bool:
        """Start waiting for the satellite to be idle, if attract mode is on."""
        if self._settings.enabled and self._settings.items:
            self._task = self._hass.async_create_background_task(
                self._async_run(), name=f"attract_mode_{self._config.entry_id}"
            )
        return True

    async def async_unload(self) -> bool:
        """Stop attract mode."""
        if self._task:
            self._task.cancel()
            self._task = None
        return True

    async def _async_run(self) -> None:
        """Start a round each time the satellite has been idle for long enough."""
        sm = StatusManager.get(self._hass, self._config)
        with contextlib.suppress(asyncio.CancelledError):
            while True:
                await asyncio.sleep(CHECK_INTERVAL)
                if not self._is_due(sm):
                    continue
                await asyncio.sleep(random.uniform(0, MAX_START_DELAY))
                if not self._is_due(sm):
                    continue
                try:
                    async with self._lock:
                        await self._async_run_round(sm)
                except Exception:
                    # One bad round must not turn attract mode off until a restart
                    _LOGGER.exception(
                        "Attract mode failed on %s", self._config.runtime_data.core.name
                    )
                finally:
                    sm.attract_active = False
                    sm.attract_command_running = False
                    self._idle_since = dt_util.now()

    @property
    def is_connected(self) -> bool:
        """Return if the display is connected.

        The browser_connected status is wrong after a satellite is reloaded.
        """
        # The websocket module imports the device modules
        from ..core.websocket import BROWSER_IDS  # noqa: PLC0415, TID252

        return self._config.runtime_data.core.display_device in self._hass.data[
            DOMAIN
        ].get(BROWSER_IDS, {})

    async def async_test(self, item: dict[str, Any], speak: bool) -> bool:
        """Run an item now, whatever the satellite is doing, and return if it worked."""
        sm = StatusManager.get(self._hass, self._config)
        # Ends a round that is running, and restarts the idle time
        sm.register_user_activity()
        async with self._lock:
            sm.attract_active = True
            try:
                return await self._async_run_item(sm, item, speak)
            finally:
                sm.register_user_activity()

    def _is_due(self, sm: StatusManager) -> bool:
        """Return if a round should start now."""
        home = {
            path.strip("/")
            for path in (
                sm.config.dashboard.home,
                self._config.runtime_data.runtime_config_overrides.home,
            )
            if path
        }
        if self._is_busy(sm) or (sm.current_path or "").strip("/") not in home:
            self._idle_since = dt_util.now()
            return False
        idle_since = max(self._idle_since, sm.last_user_activity or self._idle_since)
        return (
            dt_util.now() - idle_since >= timedelta(minutes=self._settings.idle_minutes)
            and self._is_active_hours()
        )

    def _is_active_hours(self) -> bool:
        """Return if the current time is within the hours that are set."""
        start = dt_util.parse_time(self._settings.start_time or "")
        end = dt_util.parse_time(self._settings.end_time or "")
        now = dt_util.now().time()
        if start and end:
            if start <= end:
                return start <= now < end
            # The hours run past midnight
            return now >= start or now < end
        return (not start or now >= start) and (not end or now < end)

    def _is_busy(self, sm: StatusManager) -> bool:
        """Return if the display is in use for something else."""
        is_own_reply = (
            sm.attract_command_running
            and sm.assist_state == AssistSatelliteState.RESPONDING
        )
        return (
            not self.is_connected
            # Also covers a satellite that is unavailable
            or (sm.assist_state != AssistSatelliteState.IDLE and not is_own_reply)
            or sm.hold
            or sm.night_mode
            or sm.mode != VAMode.NORMAL
            or sm.do_not_disturb in ("on", True)
            or sm.is_music_playing
            or sm.alarm_sounding
            or sm.game_active
            or self._has_timer(sm)
            or bool(self._hass.data[DOMAIN].get(DATA_CALL))
        )

    def _has_timer(self, sm: StatusManager) -> bool:
        """Return if a timer is counting down, or keeps the timers view open."""
        if sm.has_timers and sm.config.dashboard.display_settings.keep_timer_screen_on:
            return True
        # An alarm for the next morning must not stop attract mode all day
        return any(
            timer["timer_class"] == TimerClass.TIMER
            and timer["status"] != TimerStatus.EXPIRED
            for timer in sm.timers or []
        )

    async def _async_run_round(self, sm: StatusManager) -> None:
        """Show random screens, then return home unless someone used the satellite."""
        settings = self._settings
        name = self._config.runtime_data.core.name
        _LOGGER.debug("Attract mode started on %s", name)
        sm.attract_active = True
        shown = 0

        for _ in range(len(settings.items)):
            if shown >= settings.screens or not self._can_continue(sm):
                break
            if not await self._async_show(sm, self._get_next_item()):
                continue
            shown += 1
            if not self._can_continue(sm):
                break
            view_timeout = settings.screen_seconds + VIEW_TIMEOUT_MARGIN
            sm.current_activity_timeout = view_timeout
            await self._async_wait(sm, settings.screen_seconds)
            # Someone who is looking gets the usual time before it returns home
            if sm.current_activity_timeout == view_timeout:
                sm.current_activity_timeout = (
                    self._config.runtime_data.default.view_timeout
                )

        _LOGGER.debug("Attract mode showed %s screens on %s", shown, name)
        if self._can_continue(sm):
            if nm := NavigationManager.get(self._hass, self._config):
                nm.navigate_home()
            sm.clear_view_data()

    def _can_continue(self, sm: StatusManager) -> bool:
        """Return if nobody has used the satellite since the round started."""
        return sm.attract_active and not self._is_busy(sm)

    async def _async_wait(self, sm: StatusManager, seconds: float) -> None:
        """Wait while a screen is shown, or until the satellite is used."""
        end = dt_util.now() + timedelta(seconds=seconds)
        while dt_util.now() < end and self._can_continue(sm):
            await asyncio.sleep(CHECK_INTERVAL)

    def _get_next_item(self) -> dict[str, Any]:
        """Return a random item, using them all before any is repeated."""
        if not self._queue:
            self._queue = random.sample(self._settings.items, len(self._settings.items))
        return self._queue.pop()

    async def _async_show(self, sm: StatusManager, item: dict[str, Any]) -> bool:
        """Run an item and return if it worked."""
        await self._async_wait_for_other_commands()
        if not self._can_continue(sm):
            return False
        return await self._async_run_item(sm, item, self._settings.speak)

    async def _async_run_item(
        self, sm: StatusManager, item: dict[str, Any], speak: bool
    ) -> bool:
        """Run the action or phrase of an item and return if it worked."""
        _LOGGER.debug(
            "Attract mode on %s: %s", self._config.runtime_data.core.name, item["name"]
        )
        sm.attract_command_running = True
        try:
            if action := item.get("action"):
                result = await self._async_run_action(sm, item["name"], action)
            elif timers := TimerManager.get(self._hass):
                result = await timers.async_run_local_command(
                    self._config, item["name"], silent=not speak
                )
            else:
                result = False
            if result:
                await asyncio.sleep(SETTLE_SECONDS)
        finally:
            sm.attract_command_running = False
        return result

    async def _async_wait_for_other_commands(self) -> None:
        """Wait until no satellite is processing a command.

        The monitor links a conversation to the last satellite that began processing,
        so starting now could put someone else's reply on this screen.
        """
        monitor = ConversationMonitor.get(self._hass)
        while monitor and any(
            entry.status == AssistSatelliteState.PROCESSING
            for entry in monitor.entry_statuses.values()
        ):
            await asyncio.sleep(CHECK_INTERVAL)

    async def _async_run_action(
        self, sm: StatusManager, name: str, sequence: list[dict[str, Any]]
    ) -> bool:
        """Run Home Assistant actions and return if they worked."""
        try:
            script = Script(
                hass=self._hass,
                sequence=cv.SCRIPT_SCHEMA(sequence),
                name=f"{self._config.runtime_data.core.name} {name}",
                domain=DOMAIN,
            )
            # The same variables as a custom tap action
            await script.async_run(
                {
                    "device_entity_id": sm.entity_id,
                    "assist_satellite": sm.config.core.mic_device,
                },
                Context(),
            )
        except (probatio.Invalid, HomeAssistantError) as ex:
            _LOGGER.warning("Attract mode could not run %s: %s", name, ex)
            return False
        return True
