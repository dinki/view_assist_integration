"""Timer manager for View Assist."""

import asyncio
from collections.abc import Callable
import datetime as dt
import logging
from typing import TYPE_CHECKING, Any
import zoneinfo

from homeassistant.components.intent import (
    TIMER_DATA,
    TimerEventType,
    TimerInfo as IntentTimerInfo,
    TimerManager as IntentTimerManager,
)
from homeassistant.const import ATTR_DEVICE_ID
from homeassistant.core import Context, Event, HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import (
    area_registry as ar,
    device_registry as dr,
    entity_registry as er,
)
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.intent import (
    INTENT_GET_STATE,
    IntentResponse,
    IntentResponseType,
)
from homeassistant.util import dt as dt_util

from ...const import DEFAULT_ALARM_SOUND_FILE, DOMAIN, VACA_DOMAIN  # noqa: TID252
from ...helpers import (  # noqa: TID252
    get_config_entry_by_entity_id,
    get_mic_device_domain,
    get_mic_device_id_from_entity_id,
    normalize_name,
)
from ...typed import VAConfigEntry, VAEvent, VAEventType, VATimeFormat  # noqa: TID252
from .helpers import TimerHelpers
from .storage import VATimerStore
from .typed import (
    REMINDER_ANNOUNCE_INTERVAL,
    VA_COMMAND_EVENT_PREFIX,
    VA_EVENT_PREFIX,
    Duration,
    SnoozeInfo,
    Timer,
    TimerClass,
    TimerEvent,
    TimerStatus,
)

try:
    # HA 2026.12+ - HA VPE/ESPHome timers live in a timer list entity
    from homeassistant.components.timer_list import (
        DOMAIN as TIMER_LIST_DOMAIN,
        TimerItem,
        TimerListEntity,
        TimerListEvent,
        TimerListEventType,
        TimerStatus as TimerListStatus,
        async_get_timer_list_entity,
    )
except ImportError:
    TIMER_LIST_DOMAIN = "timer_list"
    TimerItem = None
    TimerListEntity = None
    TimerListEvent = None
    TimerListEventType = None
    TimerListStatus = None
    async_get_timer_list_entity = None

if TYPE_CHECKING:
    from hassil.recognize import RecognizeResult

    from homeassistant.components.assist_pipeline import Pipeline
    from homeassistant.components.assist_satellite import AssistSatelliteEntity

_LOGGER = logging.getLogger(__name__)

# Remaining seconds below which a timer list finishing is the timer expiring naturally
_LIST_FINISH_TOLERANCE = 2

_VA_ONLY_TIMER_CLASSES = (TimerClass.COMMAND, TimerClass.REMINDER)


class TimerHandler:
    """Class to handle VA timers."""

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialise."""
        self.hass = hass
        self.config = config
        self.tz: zoneinfo.ZoneInfo = zoneinfo.ZoneInfo(self.hass.config.time_zone)

        self.store = VATimerStore(hass)
        self.timer_tasks: dict[str, asyncio.Task] = {}
        self.sounding_tasks: dict[str, asyncio.Task] = {}
        self._remove_alarm_stop_listener = None
        self._voice_command_lock = asyncio.Lock()

        # VA timer id -> (timer list entity, timer list timer id) for timers on
        # devices whose timers live in a timer list entity (HA 2026.12+)
        self._list_timers: dict[str, tuple[TimerListEntity, str]] = {}
        self._list_unsubs: dict[str, tuple[TimerListEntity, Callable[[], None]]] = {}

    async def start(self):
        """Start the timer handler."""
        # Initialise timer store
        await self.store.load()

        # Load and start any existing timers from storage
        if self.store.timers:
            # Remove any in expired/sounding status on restart as whatever was
            # announcing/sounding them will not have survived the restart
            stale_timers = [
                timer_id
                for timer_id, timer in self.store.timers.items()
                if timer.status in (TimerStatus.EXPIRED, TimerStatus.SOUNDING)
            ]
            for timer_id in stale_timers:
                self.store.timers.pop(timer_id, None)

            for timer in self.store.timers.copy().values():
                _LOGGER.debug("Starting timer: %s, %s", timer.id, timer.name)
                await self.start_timer(timer)

        # Listen for alarms stopping (streamed or VACA) so their timer can be
        # cancelled once whatever was sounding them has finished
        self._remove_alarm_stop_listener = self.hass.bus.async_listen(
            "vaca_alarm_stop", self._handle_alarm_stop_event
        )

    async def stop(self):
        """Stop the timer handler."""
        if self._remove_alarm_stop_listener:
            self._remove_alarm_stop_listener()
            self._remove_alarm_stop_listener = None

        # Cancel any timer and sounding tasks
        for task in (*self.timer_tasks.values(), *self.sounding_tasks.values()):
            task.cancel()
        self.timer_tasks = {}
        self.sounding_tasks = {}

        # Timer list timers outlive this handler, so remove them to avoid
        # duplicates when the timers are restarted
        for _, unsub in self._list_unsubs.values():
            unsub()
        self._list_unsubs = {}
        list_timers, self._list_timers = self._list_timers, {}
        for entity, list_timer_id in list_timers.values():
            await self._async_list_call(entity.async_cancel_timer, list_timer_id)

    async def add_timer(self, timer: Timer, start: bool = True) -> tuple:
        """Add timer to store."""

        if duplicate_timer := self.is_duplicate_timer(timer):
            return (
                "timer_already_exists",
                duplicate_timer.to_dict() if duplicate_timer else None,
            )

        self.store.timers[timer.id] = timer
        await self.store.save()

        if start:
            await self.start_timer(timer)

        return (
            "timer_named_set" if timer.name else "timer_set",
            timer,
        )

    async def start_timer(self, timer: Timer):
        """Start timer running."""

        if timer.status == TimerStatus.PAUSED:
            # A paused timer is resumed when restarted, e.g. after an HA restart
            self._set_resumed(timer, self._get_paused_remaining(timer))

        total_seconds = round(timer.timer_info.expires_at - dt_util.now().timestamp())

        # Fire event if total seconds -ve
        # likely caused by timer expiring during restart
        if total_seconds < 1:
            await self._timer_finished(timer.id)
        else:
            self._schedule_timer(timer, total_seconds)

            # Support non VACA devices like ESPHome that have their own timer manager and can handle the timer expiry themselves
            device_domain = get_mic_device_domain(self.hass, timer.entity_id)
            # Command and reminder timers are handled by VA, so the device must not hold a timer that rings
            if (
                device_domain == "esphome"
                and timer.timer_class not in _VA_ONLY_TIMER_CLASSES
            ):
                await self._start_intent_timer(timer)

            if timer.status != TimerStatus.RUNNING:
                await self.store.update_status(timer.id, TimerStatus.RUNNING)

                # Fire event - done here to only fire if new timer started not
                # existing timer restarted after HA restart
                await self._fire_event(timer, TimerEvent.STARTED)

    def _schedule_timer(self, timer: Timer, total_seconds: int) -> None:
        """Create the task that waits for the timer to expire."""
        if (task := self.timer_tasks.pop(timer.id, None)) and not task.done():
            task.cancel()

        if (
            timer.timer_info.pre_expire_warning
            and timer.timer_info.pre_expire_warning >= total_seconds
        ):
            # Create task to wait for timer duration with no warning
            self.timer_tasks[timer.id] = self.config.async_create_background_task(
                self.hass,
                self._wait_for_timer(
                    timer.id,
                    total_seconds,
                    timer.timer_info.expires_at,
                    fire_warning=False,
                ),
                name=f"Timer {timer.id}",
            )
            _LOGGER.debug(
                "Started %s timer for %ss, with no warning event",
                timer.name,
                total_seconds,
            )
        else:
            # Create task to wait for timer duration minus any pre_expire_warning time
            self.timer_tasks[timer.id] = self.config.async_create_background_task(
                self.hass,
                self._wait_for_timer(
                    timer.id,
                    total_seconds - timer.timer_info.pre_expire_warning,
                    timer.timer_info.expires_at,
                ),
                name=f"Timer {timer.id}",
            )
            _LOGGER.debug(
                "Started %s timer for %ss, with warning event at %ss",
                timer.name,
                total_seconds,
                total_seconds - timer.timer_info.pre_expire_warning,
            )

    @staticmethod
    def _get_paused_remaining(timer: Timer) -> float:
        """Return the seconds left on a paused timer."""
        return (timer.extra_info or {}).get("paused_remaining", 0)

    def _set_paused(self, timer: Timer, remaining: float) -> None:
        """Freeze a timer with the supplied seconds remaining."""
        if (task := self.timer_tasks.pop(timer.id, None)) and not task.done():
            task.cancel()
        timer.extra_info = {**(timer.extra_info or {}), "paused_remaining": remaining}
        timer.status = TimerStatus.PAUSED

    def _set_resumed(self, timer: Timer, remaining: float) -> None:
        """Set a running timer to expire after the supplied seconds."""
        timer.extra_info = {
            k: v for k, v in (timer.extra_info or {}).items() if k != "paused_remaining"
        }
        timer.timer_info.expires_at = round(dt_util.now().timestamp() + remaining)
        timer.status = TimerStatus.RUNNING

    async def snooze_timer(
        self, timer_id: str, minutes: int
    ) -> tuple[str | None, Timer | None]:
        """Snooze expired timer.

        This will set the timer expire to now plus duration on an expired timer
        and set the status to snooze.  Then re-run the timer.
        """
        timer = self.store.timers.get(timer_id)
        if timer and timer.status == TimerStatus.EXPIRED:
            expiry = dt_util.now() + dt.timedelta(
                minutes=minutes,
            )
            timer.timer_info.expires_at = expiry.timestamp()
            count = timer.snooze_info.count + 1 if timer.snooze_info else 1
            timer.snooze_info = SnoozeInfo(
                count=count,
                duration=Duration(minutes=minutes),
                snoozed_at=dt_util.now().timestamp(),
            )

            await self.store.update_status(timer_id, TimerStatus.SNOOZED)
            await self.start_timer(timer)
            await self._fire_event(timer, TimerEvent.SNOOZED)

            return (
                "timer_named_snoozed" if timer.name else "timer_snoozed",
                timer.to_dict(),
            )
        return "timer_error", timer or None

    async def cancel_timer(
        self,
        timer_id: str | None = None,
        device_id: str | None = None,
        entity_id: str | None = None,
        name: str | None = None,
        duration: Duration | None = None,
        cancel_all: bool = False,
        expired_only: bool = False,
        fire_event: bool = True,
    ) -> bool:
        """Cancel timer by timer id, device id or all."""

        # Iterate through timers and cancel any that match all the supplied the criteria
        matched: dict[str, Timer] = {}
        for timer in self.store.timers.values():
            if cancel_all:
                matched[timer.id] = timer
                continue
            if expired_only and timer.status != TimerStatus.EXPIRED:
                continue
            if timer_id and timer.id != timer_id:
                continue
            if device_id and timer.conversation_device_id != device_id:
                continue
            if entity_id and timer.entity_id != entity_id:
                continue
            if name and normalize_name(timer.name or "") != normalize_name(name):
                continue
            if duration:
                if not timer.timer_info:
                    continue
                if (
                    timer.timer_info.days != duration.days
                    or timer.timer_info.hours != duration.hours
                    or timer.timer_info.minutes != duration.minutes
                    or timer.timer_info.seconds != duration.seconds
                ):
                    continue

            # If we get here, the timer matches all the supplied criteria
            matched[timer.id] = timer

        if matched:
            for timerid, timer in matched.items():
                device_domain = get_mic_device_domain(self.hass, timer.entity_id)
                if device_domain == "esphome":
                    await self._cancel_intent_timer(timerid)

                if timer.status == TimerStatus.SOUNDING:
                    await self._stop_sounding_alarm(timer)

                if await self.store.cancel_timer(timerid):
                    _LOGGER.debug("Cancelled timer: %s", timerid)
                    wait_task = self.timer_tasks.pop(timerid, None)
                    sounding_task = self.sounding_tasks.pop(timerid, None)
                    for task in (wait_task, sounding_task):
                        if task and not task.done():
                            task.cancel()
                    if fire_event:
                        await self._fire_event(timer, TimerEvent.CANCELLED)
            return True
        return False

    async def cancel_sounding_timers(self, entity_id: str) -> bool:
        """Cancel any timers currently sounding for a View Assist entity.

        Stops whatever is sounding the alarm/reminder (announce loop, alarm
        streamer or VACA) and cancels the timer(s) that triggered it.
        """
        sounding_timers = False
        for timer in self.store.timers.values():
            if timer.entity_id == entity_id and timer.status == TimerStatus.SOUNDING:
                _LOGGER.debug("Cancelling sounding timer: %s", timer.id)
                sounding_timers = True
                await self.cancel_timer(timer_id=timer.id, fire_event=True)
        return sounding_timers

    def get_timers(
        self,
        timer_id: str = "",
        device_id: str = "",
        entity_id: str = "",
        include_expired: bool = False,
        sort: bool = True,
        language: str = "en",
    ) -> list[Timer]:
        """Get list of timers.

        Optionally supply timer_id, device_id or entity id to filter the returned list
        """

        # Iterate through timers and cancel any that match all the supplied the criteria
        timers: list[Timer] = []
        for timer in self.store.timers.values():
            if not include_expired and timer.status == TimerStatus.EXPIRED:
                continue
            if timer_id and timer.id != timer_id:
                continue
            if device_id and timer.conversation_device_id != device_id:
                continue
            if entity_id and timer.entity_id != entity_id:
                continue

            # If esphome device, filter by timers registered with timer manager
            # If using stop to cancel alarm on HAVPE, does not use the cancel service
            # and therefore the alarm is left behind in expired state.  So filter out any timers
            # that are not still registered with the intent timer manager or a timer list
            device_domain = get_mic_device_domain(self.hass, timer.entity_id)
            tm: IntentTimerManager = self.hass.data[TIMER_DATA]
            if (
                device_domain == "esphome"
                and timer.timer_class not in _VA_ONLY_TIMER_CLASSES
                and timer.id not in tm.timers
                and timer.id not in self._list_timers
            ):
                continue

            if timer.status == TimerStatus.PAUSED:
                # Keep the remaining time frozen while paused
                timer.timer_info.expires_at = round(
                    dt_util.now().timestamp() + self._get_paused_remaining(timer)
                )

            # If we get here, the timer matches all the supplied criteria
            # Get the expiry info and add to the return list
            timer.remaining_info = TimerHelpers.build_remaining_info_from_timer(
                timer=timer,
                language=language,
                h24format=(
                    self.config.runtime_data.dashboard.display_settings.time_format
                    == VATimeFormat.HOUR_24
                ),
            )
            # Catch for expired timers that have no remaining info, which can happen if the timer was expired during a restart
            if not timer.remaining_info:
                self.store.update_status(timer.id, TimerStatus.EXPIRED)
                if include_expired:
                    timers.append(timer)
            else:
                timers.append(timer)

        if sort and timers:
            timers = sorted(timers, key=lambda d: d.remaining_info.total_seconds)

        return timers

    def search_timers(
        self,
        device_id: str = "",
        entity_id: str = "",
        timer_id: str = "",
        timer_class: str = "",
        name: str = "",
        expires_at: int | None = None,
        duration: Duration | None = None,
        include_expired: bool = False,
        sort: bool = True,
    ) -> list[Timer] | None:
        """Search for timers and return a list of matching timers."""

        _LOGGER.debug("Search timers with parameters: %s", locals())

        if timer_id:
            return self.get_timers(timer_id=timer_id)

        # Calling get timers will pre filter the list by device_id, entity_id and include_expired
        # And sort the list if required.  Then we can filter by the other criteria
        filter_list: list[Timer] = self.get_timers(
            device_id=device_id,
            entity_id=entity_id,
            include_expired=include_expired,
            sort=sort,
        )

        # Providing a name will check in name and alt_name and timer_info.sentence and expiry_info.text for a match
        if name:
            name = normalize_name(name)
            filter_list = [
                timer
                for timer in filter_list
                if normalize_name(timer.name or "") == name
                or normalize_name(timer.timer_info.request_sentence or "") == name
                or normalize_name(timer.timer_info.normalised_sentence or "") == name
                or normalize_name(timer.remaining_info.text or "") == name
            ]
        if expires_at:
            filter_list = [
                timer
                for timer in filter_list
                if timer.timer_info.expires_at == expires_at
            ]
        if duration:
            filter_list = [
                timer
                for timer in filter_list
                if timer.timer_info
                and timer.timer_info.days == duration.days
                and timer.timer_info.hours == duration.hours
                and timer.timer_info.minutes == duration.minutes
                and timer.timer_info.seconds == duration.seconds
            ]

        # If more than 1 matching timer and timer_class supplied, filter by timer_class
        # To not be pedantic, if only 1 matching timer, do not force use of type and assume this is what is meant
        if len(filter_list) > 1 and timer_class:
            filter_list = [
                timer for timer in filter_list if timer.timer_class == timer_class
            ]

        return filter_list

    async def _fire_event(self, timer: Timer, event_type: TimerEvent):
        """Fire timer event on the event bus."""
        event_name = (
            VA_COMMAND_EVENT_PREFIX
            if timer.timer_class == TimerClass.COMMAND
            else VA_EVENT_PREFIX
        ).format(event_type)

        event_data = {"timer_id": timer.id}
        event_data.update(timer.to_dict())
        self.hass.bus.async_fire(event_name, event_data)

        entry = get_config_entry_by_entity_id(self.hass, timer.entity_id)

        async_dispatcher_send(
            self.hass,
            f"{DOMAIN}_{entry.entry_id}_event",
            VAEvent(
                event_name=VAEventType.TIMER_UPDATE,
                payload={
                    "event": event_type,
                    "timer_id": timer.id,
                },
            ),
        )

        _LOGGER.debug("Timer event fired: %s - %s", event_name, event_data)

    def is_duplicate_timer(self, timer: Timer) -> Timer | None:
        """Return if same timer already exists."""

        # Get timers for device_id
        existing_device_timers = [
            t for t in self.store.timers.values() if t.entity_id == timer.entity_id
        ]

        if not existing_device_timers:
            return None

        for t in existing_device_timers:
            if t.timer_info.expires_at == timer.timer_info.expires_at:
                return t
        return None

    async def _wait_for_timer(
        self, timer_id: str, seconds: int, expires_at: int, fire_warning: bool = True
    ) -> None:
        """Sleep until timer is up. Timer is only finished if it hasn't been updated."""
        try:
            await asyncio.sleep(seconds)
            timer = self.store.timers.get(timer_id)
            if timer and int(timer.timer_info.expires_at) == int(expires_at):
                if fire_warning and timer.timer_info.pre_expire_warning:
                    await self._pre_expire_warning(timer_id)
                else:
                    await self._timer_finished(timer_id)
        except asyncio.CancelledError:
            pass  # expected when timer is updated

    async def _pre_expire_warning(self, timer_id: str) -> None:
        """Call event on timer pre_expire_warning and then call expire."""
        timer = self.store.timers.get(timer_id)

        if timer and timer.status == TimerStatus.RUNNING:
            await self._fire_event(timer, TimerEvent.WARNING)

            await asyncio.sleep(timer.timer_info.pre_expire_warning)
            await self._timer_finished(timer_id)

    async def _timer_finished(self, timer_id: str) -> None:
        """Call event handlers when a timer finishes."""

        timer = self.store.timers.get(timer_id)

        if not timer:
            return

        self.timer_tasks.pop(timer_id, None)

        # Every timer fires an expired event when it finishes, regardless of class
        await self._fire_event(timer, TimerEvent.EXPIRED)

        if timer.timer_class == TimerClass.REMINDER:
            # Keep announcing the reminder on a repeating interval until it's
            # cancelled - either directly or via cancel_sounding_timers
            await self.store.update_status(timer_id, TimerStatus.SOUNDING)
            self.sounding_tasks[timer_id] = self.config.async_create_background_task(
                self.hass,
                self._repeat_reminder_announcement(timer_id),
                name=f"ReminderAnnounce-{timer_id}",
            )

        elif timer.timer_class == TimerClass.COMMAND:
            self.hass.async_create_background_task(
                self._run_timer_command(timer),
                "VA timer assist command",
            )
            # Command has been handed off to execute - nothing further sounds
            await self.cancel_timer(
                timer_id=timer_id,
                fire_event=True,
            )

        elif get_mic_device_domain(self.hass, timer.entity_id) == "esphome":
            await self._finish_intent_timer(timer_id)

        elif timer.timer_class in (TimerClass.TIMER, TimerClass.ALARM):
            await self.store.update_status(timer_id, TimerStatus.SOUNDING)
            await self._sound_timer_alarm(timer)

    def _get_satellite(self, device_id: str | None) -> AssistSatelliteEntity | None:
        """Return the assist satellite entity of a device."""
        from homeassistant.components.assist_satellite.const import (  # noqa: PLC0415
            DATA_COMPONENT as SATELLITE_COMPONENT,
        )

        if not device_id or not (component := self.hass.data.get(SATELLITE_COMPONENT)):
            return None

        for entry in er.async_entries_for_device(er.async_get(self.hass), device_id):
            if entry.domain == "assist_satellite" and (
                satellite := component.get_entity(entry.entity_id)
            ):
                return satellite
        return None

    def _get_pipeline(self, satellite: AssistSatelliteEntity | None) -> Pipeline | None:
        """Return the pipeline chosen for a satellite, or the preferred pipeline."""
        from homeassistant.components.assist_pipeline import (  # noqa: PLC0415
            OPTION_PREFERRED,
            async_get_pipeline,
            async_get_pipelines,
        )

        if (
            satellite
            and (select_id := satellite.pipeline_entity_id)
            and (state := self.hass.states.get(select_id))
            and state.state != OPTION_PREFERRED
            and (
                pipeline := next(
                    (
                        p
                        for p in async_get_pipelines(self.hass)
                        if p.name == state.state
                    ),
                    None,
                )
            )
        ):
            return pipeline

        try:
            return async_get_pipeline(self.hass)
        except Exception:  # noqa: BLE001
            return None

    def _all_targets_in_satellite_area(
        self, response: IntentResponse, satellite: AssistSatelliteEntity | None
    ) -> bool:
        """Return True if all entities acted on are in the satellite's area."""
        if (
            satellite is None
            or response.response_type != IntentResponseType.ACTION_DONE
            or not response.matched_states
        ):
            return False

        ent_reg = er.async_get(self.hass)
        dev_reg = dr.async_get(self.hass)

        def area_of(entity_id: str) -> str | None:
            if (entry := ent_reg.async_get(entity_id)) is None:
                return None
            if entry.area_id:
                return entry.area_id
            if entry.device_id and (device := dev_reg.async_get(entry.device_id)):
                return dr.async_get_effective_area_id(self.hass, device)
            return None

        if (satellite_area := area_of(satellite.entity_id)) is None:
            return False
        return all(
            area_of(state.entity_id) == satellite_area
            for state in response.matched_states
        )

    async def _async_announce(
        self,
        satellite: AssistSatelliteEntity,
        message: str | None = None,
        media_id: str | None = None,
    ) -> None:
        """Play a message or media on the satellite without a preannounce sound."""
        data: dict[str, Any] = {"preannounce": False}
        if message:
            data["message"] = message
        if media_id:
            data["media_id"] = media_id
        try:
            await self.hass.services.async_call(
                "assist_satellite",
                "announce",
                data,
                target={"entity_id": satellite.entity_id},
                blocking=True,
            )
        except HomeAssistantError:
            _LOGGER.exception("Unable to announce on %s", satellite.entity_id)

    async def _async_play_acknowledge(
        self, satellite: AssistSatelliteEntity, pipeline: Pipeline | None
    ) -> bool:
        """Play the Assist acknowledge sound on the satellite."""
        from homeassistant.components import tts  # noqa: PLC0415
        from homeassistant.components.assist_pipeline.const import ACKNOWLEDGE_PATH  # noqa: PLC0415

        if pipeline is None:
            return False
        try:
            engine = tts.async_resolve_engine(self.hass, pipeline.tts_engine)
            stream = tts.async_create_stream(
                self.hass,
                engine=engine,
                language=pipeline.tts_language,
                options={"voice": pipeline.tts_voice} if pipeline.tts_voice else {},
            )
            stream.async_override_result(ACKNOWLEDGE_PATH)
        except HomeAssistantError, AttributeError, TypeError:
            _LOGGER.debug("Unable to create acknowledge sound", exc_info=True)
            return False

        await self._async_announce(satellite, media_id=stream.url)
        return True

    async def _async_handle_locally(
        self,
        text: str,
        agent_id: str | None,
        device_id: str | None,
        language: str,
        satellite: AssistSatelliteEntity | None,
        pipeline: Pipeline | None,
        conversation_id: str | None = None,
        local_only: bool = False,
    ) -> IntentResponse | None:
        """Handle a command with sentence triggers and local intents, like the pipeline.

        Returns None if neither matched, leaving it to the agent. With local_only there
        is no agent to leave it to, so all local intents are tried.
        """
        from homeassistant.components import conversation  # noqa: PLC0415
        from homeassistant.components.media_player import INTENT_MEDIA_SEARCH_AND_PLAY  # noqa: PLC0415
        from homeassistant.helpers import chat_session  # noqa: PLC0415

        user_input = conversation.ConversationInput(
            text=text,
            context=Context(),
            conversation_id=conversation_id,
            device_id=device_id,
            satellite_id=satellite.entity_id if satellite else None,
            language=language,
            agent_id=agent_id,
        )

        with (
            chat_session.async_get_chat_session(
                self.hass, conversation_id, context=user_input.context
            ) as session,
            conversation.async_get_chat_log(self.hass, session, user_input) as chat_log,
        ):
            if (
                trigger_text := await conversation.async_handle_sentence_triggers(
                    self.hass, user_input, chat_log
                )
            ) is not None:
                response = IntentResponse(language)
                response.async_set_speech(trigger_text)
                return response

            if not local_only and not (pipeline and pipeline.prefer_local_intents):
                return None

            def local_fallback_filter(result: RecognizeResult) -> bool:
                return result.intent.name in (
                    INTENT_GET_STATE,
                    INTENT_MEDIA_SEARCH_AND_PLAY,
                )

            intent_filter = None
            if (
                not local_only
                and (agent_state := self.hass.states.get(agent_id or ""))
                and (
                    agent_state.attributes.get("supported_features", 0)
                    & conversation.ConversationEntityFeature.CONTROL
                )
            ):
                # Leave sentences that interfere with an LLM that can control HA to it
                intent_filter = local_fallback_filter

            return await conversation.async_handle_intents(
                self.hass, user_input, chat_log, intent_filter=intent_filter
            )

    async def _async_process_command(
        self,
        text: str,
        agent_id: str | None,
        device_id: str | None,
        language: str,
        satellite: AssistSatelliteEntity | None,
        pipeline: Pipeline | None,
        agent_satellite_id: str | None = None,
        conversation_id: str | None = None,
    ) -> tuple[IntentResponse, bool]:
        """Run a command as if a device heard it.

        Like the Assist pipeline, try sentence triggers and, if the device's
        pipeline prefers local intents, local intents before the agent.
        Returns the response and whether it was handled locally.
        """
        from homeassistant.components.conversation import (  # noqa: PLC0415
            HOME_ASSISTANT_AGENT,
            async_converse,
        )

        response = None
        if agent_id != HOME_ASSISTANT_AGENT:
            response = await self._async_handle_locally(
                text,
                agent_id,
                device_id,
                language,
                satellite,
                pipeline,
                conversation_id,
            )
        handled_locally = response is not None or agent_id == HOME_ASSISTANT_AGENT
        if response is None:
            result = await async_converse(
                self.hass,
                text,
                conversation_id=conversation_id,
                context=Context(),
                language=language,
                agent_id=agent_id,
                device_id=device_id,
                satellite_id=agent_satellite_id,
            )
            response = result.response
        return response, handled_locally

    async def _async_play_response(
        self,
        response: IntentResponse,
        handled_locally: bool,
        satellite: AssistSatelliteEntity,
        pipeline: Pipeline | None,
    ) -> None:
        """Play a command's response on the satellite.

        This is an acknowledge sound when all targets are in the satellite's
        area, otherwise the spoken response.
        """
        if (
            handled_locally
            and self._all_targets_in_satellite_area(response, satellite)
            and await self._async_play_acknowledge(satellite, pipeline)
        ):
            return
        if speech := response.speech.get("plain", {}).get("speech", ""):
            await self._async_announce(satellite, message=speech)

    async def _run_timer_command(self, timer: Timer) -> None:
        """Run the delayed command of a finished timer and play the response."""
        language = (timer.extra_info or {}).get("language") or self.hass.config.language
        device_id = timer.conversation_device_id
        satellite = self._get_satellite(device_id)
        pipeline = self._get_pipeline(satellite)

        try:
            response, handled_locally = await self._async_process_command(
                timer.name, timer.source, device_id, language, satellite, pipeline
            )
        except Exception:
            _LOGGER.exception("Timer command %s failed", timer.name)
            return

        if response.response_type == IntentResponseType.ERROR:
            speech = response.speech.get("plain", {}).get("speech", "")
            _LOGGER.warning("Timer command %s failed: %s", timer.name, speech)

        if satellite is not None:
            await self._async_play_response(
                response, handled_locally, satellite, pipeline
            )

    def simulate_voice_command(
        self,
        entity_ids: list[str],
        command: str,
        silent: bool = False,
        skip_missing: bool = False,
    ) -> None:
        """Start a command as if it was said to the satellites of View Assist entities.

        Nothing is started if an entity cannot be used, unless skip_missing is set.
        """
        targets = []
        for entity_id in dict.fromkeys(entity_ids):
            entry = get_config_entry_by_entity_id(self.hass, entity_id)
            if entry is None or entry.domain != DOMAIN:
                raise ServiceValidationError(f"{entity_id} is not a View Assist entity")

            device_id = self._get_mic_device_id(entry)
            if satellite := self._get_satellite(device_id):
                targets.append((entity_id, entry, device_id, satellite))
            elif skip_missing:
                _LOGGER.warning("No voice satellite found for %s, skipped", entity_id)
            else:
                raise ServiceValidationError(f"No voice satellite found for {entity_id}")

        if not targets:
            raise ServiceValidationError("No voice satellites found for this command")

        # Runs in the background so that a button does not wait for the spoken reply
        for entity_id, entry, device_id, satellite in targets:
            self.hass.async_create_background_task(
                self._run_voice_command(entry, device_id, satellite, command, silent),
                f"VA simulate voice command {entity_id}",
            )

    def _get_mic_device_id(self, entry: VAConfigEntry) -> str | None:
        """Return the device id of the satellite of a config entry."""
        mic_entity = er.async_get(self.hass).async_get(entry.data.get("mic_device", ""))
        return mic_entity.device_id if mic_entity else None

    async def async_run_command(
        self, entry: VAConfigEntry, command: str
    ) -> IntentResponse | None:
        """Run a command as if it was said to a satellite and return its response.

        The response is returned before the satellite has finished speaking it.
        """
        device_id = self._get_mic_device_id(entry)
        if (satellite := self._get_satellite(device_id)) is None:
            raise ServiceValidationError(f"No voice satellite found for {entry.title}")

        response = self.hass.loop.create_future()
        task = self.hass.async_create_background_task(
            self._run_voice_command(
                entry,
                device_id,
                satellite,
                command,
                silent=False,
                on_response=response.set_result,
            ),
            f"VA command {entry.entry_id}",
        )
        await asyncio.wait([response, task], return_when=asyncio.FIRST_COMPLETED)
        return response.result() if response.done() else None

    async def async_run_local_command(
        self, entry: VAConfigEntry, command: str, silent: bool = True
    ) -> bool:
        """Run a command on a satellite without passing it on to an AI agent.

        Returns if the command was recognised and worked.
        """
        device_id = self._get_mic_device_id(entry)
        if (satellite := self._get_satellite(device_id)) is None:
            _LOGGER.warning("No voice satellite found for %s", entry.title)
            return False
        return await self._run_voice_command(
            entry, device_id, satellite, command, silent, local_only=True
        )

    async def _run_voice_command(
        self,
        entry: VAConfigEntry,
        device_id: str,
        satellite: AssistSatelliteEntity,
        command: str,
        silent: bool,
        local_only: bool = False,
        on_response: Callable[[IntentResponse], None] | None = None,
    ) -> bool:
        """Run a command on a satellite and, unless silent, play the response.

        Returns if the command worked.
        """
        from homeassistant.components.assist_satellite.entity import (  # noqa: PLC0415
            AssistSatelliteState,
        )
        from homeassistant.components.conversation import (  # noqa: PLC0415
            async_get_chat_log,
        )
        from homeassistant.const import MATCH_ALL  # noqa: PLC0415
        from homeassistant.helpers import chat_session  # noqa: PLC0415

        from ..conversation_monitor import ConversationMonitor  # noqa: PLC0415

        pipeline = self._get_pipeline(satellite)
        language = self.hass.config.language
        if pipeline:
            language = pipeline.conversation_language
            if language == MATCH_ALL:
                language = pipeline.language

        # A spoken command sets these states through the satellite. They link the
        # conversation to this device, so that its reply can be shown on screen.
        # The monitor links to the last device that began processing, so commands for
        # several devices are processed one at a time.
        monitor = ConversationMonitor.get(self.hass)
        try:
            async with self._voice_command_lock:
                if monitor:
                    monitor.register_assist_status(
                        entry.entry_id, AssistSatelliteState.PROCESSING
                    )
                # Open the conversation before the command is added to it, like the
                # Assist pipeline. The monitor then sees that a new command began.
                with (
                    chat_session.async_get_chat_session(
                        self.hass, None, context=None
                    ) as session,
                    async_get_chat_log(self.hass, session),
                ):
                    agent_id = pipeline.conversation_engine if pipeline else None
                    if local_only:
                        handled_locally = True
                        response = await self._async_handle_locally(
                            command,
                            agent_id,
                            device_id,
                            language,
                            satellite,
                            pipeline,
                            session.conversation_id,
                            local_only=True,
                        )
                    else:
                        response, handled_locally = await self._async_process_command(
                            command,
                            agent_id,
                            device_id,
                            language,
                            satellite,
                            pipeline,
                            agent_satellite_id=satellite.entity_id,
                            conversation_id=session.conversation_id,
                        )
            if response is None:
                _LOGGER.warning("Command %s was not recognised", command)
                return False
            if on_response:
                on_response(response)
            if response.response_type == IntentResponseType.ERROR:
                speech = response.speech.get("plain", {}).get("speech", "")
                _LOGGER.warning("Command %s failed: %s", command, speech)
            if not silent:
                await self._async_play_response(
                    response, handled_locally, satellite, pipeline
                )
            return response.response_type != IntentResponseType.ERROR
        except Exception:
            _LOGGER.exception("Command %s failed", command)
            return False
        finally:
            if monitor:
                monitor.register_assist_status(
                    entry.entry_id, AssistSatelliteState.IDLE
                )

    async def _repeat_reminder_announcement(self, timer_id: str) -> None:
        """Repeat a reminder announcement until the reminder is cancelled."""
        try:
            while True:
                timer = self.store.timers.get(timer_id)
                if not timer or timer.status != TimerStatus.SOUNDING:
                    return

                await self.hass.services.async_call(
                    domain="assist_satellite",
                    service="announce",
                    target={"device_id": timer.conversation_device_id},
                    service_data={
                        "preannounce": True,
                        "message": f"This is your reminder to {timer.name}",
                    },
                    blocking=False,
                )
                await asyncio.sleep(REMINDER_ANNOUNCE_INTERVAL)
        except asyncio.CancelledError:
            # expected when the reminder is cancelled. cancel_timer removes the
            # timer from the store before cancelling this task
            if timer_id in self.store.timers:
                await self.store.update_status(timer_id, TimerStatus.EXPIRED)
                await self.cancel_timer(timer_id, fire_event=True)

    async def _sound_timer_alarm(self, timer: Timer) -> None:
        """Sound the alarm for an expired timer/alarm.

        Devices that can be streamed to are handled directly via the alarm
        streamer, which fires EVENT_ALARM_SOUND/EVENT_ALARM_STOP itself.
        VACA devices play their own alarm sound natively, so they are simply
        told to start via EVENT_ALARM_SOUND, and are expected to fire
        EVENT_ALARM_STOP themselves once that alarm is dismissed.
        """
        device_domain = get_mic_device_domain(self.hass, timer.entity_id)

        _LOGGER.debug(
            "Sounding alarm for timer %s on device %s (domain: %s)",
            timer.id,
            timer.entity_id,
            device_domain,
        )

        entry = get_config_entry_by_entity_id(self.hass, timer.entity_id)

        if device_domain == VACA_DOMAIN:
            device_id = get_mic_device_id_from_entity_id(self.hass, timer.entity_id)
            self.hass.bus.async_fire("va_alarm_start", {ATTR_DEVICE_ID: device_id})
            async_dispatcher_send(
                self.hass,
                f"{DOMAIN}_{entry.entry_id}_event",
                VAEvent(VAEventType.ALARM_SOUNDING, {"state": True}),
            )
            return

        from ..alarm_streamer import AlarmStreamer  # noqa: PLC0415, TID252

        alarm_streamer = AlarmStreamer.get(self.hass)
        if alarm_streamer:
            await alarm_streamer.alarm_sound(timer.entity_id, DEFAULT_ALARM_SOUND_FILE)
            async_dispatcher_send(
                self.hass,
                f"{DOMAIN}_{entry.entry_id}_event",
                VAEvent(VAEventType.ALARM_SOUNDING, {"state": True}),
            )
        else:
            _LOGGER.error(
                "Alarm streamer not available to sound alarm for %s", timer.entity_id
            )

    async def _stop_sounding_alarm(self, timer: Timer) -> None:
        """Stop whatever is currently sounding a TIMER/ALARM class timer."""
        if timer.timer_class not in (TimerClass.TIMER, TimerClass.ALARM):
            return

        device_domain = get_mic_device_domain(self.hass, timer.entity_id)
        entry = get_config_entry_by_entity_id(self.hass, timer.entity_id)

        if device_domain == VACA_DOMAIN:
            device_id = get_mic_device_id_from_entity_id(self.hass, timer.entity_id)
            self.hass.bus.async_fire("va_alarm_stop", {ATTR_DEVICE_ID: device_id})
            async_dispatcher_send(
                self.hass,
                f"{DOMAIN}_{entry.entry_id}_event",
                VAEvent(VAEventType.ALARM_SOUNDING, {"state": False}),
            )
            return

        from ..alarm_streamer import AlarmStreamer  # noqa: PLC0415, TID252

        alarm_streamer = AlarmStreamer.get(self.hass)
        if alarm_streamer:
            await alarm_streamer.cancel_alarm_sound(timer.entity_id)
            async_dispatcher_send(
                self.hass,
                f"{DOMAIN}_{entry.entry_id}_event",
                VAEvent(VAEventType.ALARM_SOUNDING, {"state": False}),
            )

    async def _handle_alarm_stop_event(self, event: Event) -> None:
        """Cancel any sounding TIMER/ALARM timer whose device just stopped sounding."""
        device_id = event.data.get(ATTR_DEVICE_ID)
        if not device_id:
            return

        for timer in list(self.store.timers.values()):
            if (
                timer.status == TimerStatus.SOUNDING
                and timer.timer_class in (TimerClass.TIMER, TimerClass.ALARM)
                and get_mic_device_id_from_entity_id(self.hass, timer.entity_id)
                == device_id
            ):
                await self.cancel_timer(timer_id=timer.id, fire_event=True)

    # -------------------------------- Intent Timer Handling ---------------------------------
    # Handle intent timers for devices that have their own timer manager like ESPHome and HAVPE
    # HA 2026.11 and earlier register a timer handler with the intent timer manager.
    # HA 2026.12+ keep these timers in a timer list entity instead.
    # ------------------------------------------------------------------------------------------
    def _get_timer_list(self, device_id: str | None) -> TimerListEntity | None:
        """Return the timer list entity of a device, if HA provides them."""
        if async_get_timer_list_entity is None or not device_id:
            return None

        for entry in er.async_entries_for_device(er.async_get(self.hass), device_id):
            if entry.domain != TIMER_LIST_DOMAIN:
                continue
            try:
                entity = async_get_timer_list_entity(self.hass, entry.entity_id)
            except KeyError:
                return None
            if entity is not None:
                return entity
        return None

    async def _async_list_call(self, method: Callable, *args) -> bool:
        """Call a timer list action, ignoring timers the list no longer has."""
        try:
            await method(*args)
        except HomeAssistantError as err:
            _LOGGER.debug("Timer list action failed: %s", err)
            return False
        return True

    def _subscribe_timer_list(self, entity: TimerListEntity) -> None:
        """Listen for changes made to timers outside of View Assist."""
        current = self._list_unsubs.get(entity.entity_id)
        if current and current[0] is entity:
            return
        if current:
            current[1]()
        self._list_unsubs[entity.entity_id] = (
            entity,
            entity.async_subscribe_updates(self._handle_timer_list_event),
        )

    def _handle_timer_list_event(self, event: TimerListEvent) -> None:
        """Keep the VA timer in step with changes made to its timer list timer."""
        item = event.item
        timer_id = next(
            (
                k
                for k, (_, list_id) in self._list_timers.items()
                if list_id == item.timer_id
            ),
            None,
        )
        if timer_id is None or (timer := self.store.timers.get(timer_id)) is None:
            return

        if event.event_type in (
            TimerListEventType.PAUSED,
            TimerListEventType.UNPAUSED,
            TimerListEventType.TIME_CHANGED,
        ):
            self.config.async_create_background_task(
                self.hass,
                self._apply_list_change(timer_id, item),
                name=f"Timer list update {timer_id}",
            )
            return

        if event.event_type == TimerListEventType.REMOVED and item.status not in (
            TimerListStatus.ACTIVE,
            TimerListStatus.PAUSED,
        ):
            # Archived timer evicted from the list, already handled
            return

        if event.event_type not in (
            TimerListEventType.CANCELLED,
            TimerListEventType.FINISHED,
            TimerListEventType.REMOVED,
        ):
            return

        if (
            event.event_type == TimerListEventType.FINISHED
            and timer.timer_info.expires_at - dt_util.now().timestamp()
            <= _LIST_FINISH_TOLERANCE
        ):
            # Timer expiring naturally, View Assist finishes its own timer
            return

        _LOGGER.debug(
            "Timer list %s timer %s, cancelling VA timer %s",
            event.event_type,
            item.timer_id,
            timer_id,
        )
        self._list_timers.pop(timer_id, None)
        self.config.async_create_background_task(
            self.hass,
            self.cancel_timer(timer_id=timer_id, fire_event=True),
            name=f"Timer list cancel {timer_id}",
        )

    async def _apply_list_change(self, timer_id: str, item: TimerItem) -> None:
        """Apply a pause, resume or time change from the timer list to the VA timer."""
        if (timer := self.store.timers.get(timer_id)) is None:
            return

        remaining = item.remaining_at(dt_util.utcnow()).total_seconds()
        if item.status == TimerListStatus.PAUSED:
            self._set_paused(timer, remaining)
        else:
            self._set_resumed(timer, remaining)
            self._schedule_timer(timer, round(remaining))
        _LOGGER.debug(
            "Timer %s now %s with %ss left", timer_id, timer.status, remaining
        )
        await self.store.updated(timer_id)

    async def _start_list_timer(
        self, timer: Timer, entity: TimerListEntity, orig_seconds: int, seconds: int
    ) -> None:
        """Create the timer in the device's timer list."""
        if timer.id in self._list_timers:
            await self._async_list_call(
                self._list_timers[timer.id][0].async_cancel_timer,
                self._list_timers[timer.id][1],
            )
            self._list_timers.pop(timer.id, None)

        self._subscribe_timer_list(entity)
        list_timer_id = await entity.async_create_timer(
            name=timer.name or None,
            duration=dt.timedelta(seconds=max(orig_seconds, seconds)),
        )

        # Keep the full duration for the device display when resuming part way
        if (elapsed := orig_seconds - seconds) >= _LIST_FINISH_TOLERANCE:
            await self._async_list_call(
                entity.async_add_time,
                list_timer_id,
                dt.timedelta(seconds=-elapsed),
            )
        self._list_timers[timer.id] = (entity, list_timer_id)

    async def _start_intent_timer(self, timer: Timer, retry: bool = True) -> None:
        """Send timer to the device's timer list or intent timer manager."""
        device_id = get_mic_device_id_from_entity_id(self.hass, timer.entity_id)
        tm: IntentTimerManager = self.hass.data[TIMER_DATA]

        if device_id not in tm.handlers and (entity := self._get_timer_list(device_id)):
            orig_total_seconds = round(timer.timer_info.expires_at - timer.created_at)
            total_seconds = round(
                timer.timer_info.expires_at - dt_util.now().timestamp()
            )
            _LOGGER.debug(
                "Creating timer list timer for device id: %s for %s seconds",
                device_id,
                total_seconds,
            )
            await self._start_list_timer(
                timer, entity, orig_total_seconds, total_seconds
            )
            return

        await self._start_legacy_intent_timer(timer, retry)

    async def _start_legacy_intent_timer(
        self, timer: Timer, retry: bool = True
    ) -> None:
        """Send intent to the intent timer manager (HA 2026.11 and earlier)."""
        device_id = get_mic_device_id_from_entity_id(self.hass, timer.entity_id)
        orig_total_seconds = round(timer.timer_info.expires_at - timer.created_at)
        total_seconds = round(timer.timer_info.expires_at - dt_util.now().timestamp())
        _LOGGER.debug(
            "Sending intent timer for device id: %s for %s seconds",
            device_id,
            total_seconds,
        )

        tm: IntentTimerManager = self.hass.data[TIMER_DATA]
        intent_timer = IntentTimerInfo(
            id=timer.id,
            name=timer.name,
            start_hours=0,
            start_minutes=0,
            start_seconds=orig_total_seconds,
            seconds=orig_total_seconds,
            language=timer.extra_info.get("language", "en"),
            device_id=device_id,
            created_at=timer.created_at_monotonic,
            updated_at=timer.created_at_monotonic,
        )
        _LOGGER.debug(
            "Created intent timer created seconds: %s", intent_timer.created_seconds
        )

        # Fill in area/floor info
        device_registry = dr.async_get(self.hass)
        if device_id and (device := device_registry.async_get(device_id)):
            intent_timer.area_id = device.area_id
            area_registry = ar.async_get(self.hass)
            if device.area_id and (
                area := area_registry.async_get_area(device.area_id)
            ):
                intent_timer.area_name = normalize_name(area.name)
                intent_timer.floor_id = area.floor_id

        tm.timers[timer.id] = intent_timer
        if (not intent_timer.conversation_command) and (
            intent_timer.device_id in tm.handlers
        ):
            tm.handlers[intent_timer.device_id](TimerEventType.STARTED, intent_timer)
        elif retry:
            self.config.async_create_background_task(
                self.hass,
                self._retry_start_intent_timer(timer),
                name=f"Retry Intent Timer {timer.id}",
            )

    async def _retry_start_intent_timer(self, timer: Timer) -> None:
        """Retry starting intent timer after delay."""
        # TODO: Can we restart timers when device comes back online instead?
        await asyncio.sleep(10)
        await self._start_intent_timer(timer, retry=False)

    async def _finish_intent_timer(self, timer_id: str) -> None:
        """Finish intent timer by timer id."""
        if list_timer := self._list_timers.pop(timer_id, None):
            await self._async_list_call(list_timer[0].async_finish_timer, list_timer[1])
            return

        if timer := self.store.timers.get(timer_id):
            device_id = get_mic_device_id_from_entity_id(self.hass, timer.entity_id)
            tm: IntentTimerManager = self.hass.data[TIMER_DATA]
            if timer := tm.timers.pop(timer_id, None):
                timer.finish()
                if device_id in tm.handlers:
                    tm.handlers[device_id](TimerEventType.FINISHED, timer)

    async def _cancel_intent_timer(self, timer_id: str) -> bool:
        """Cancel intent timer by timer id."""
        if list_timer := self._list_timers.pop(timer_id, None):
            return await self._async_list_call(
                list_timer[0].async_cancel_timer, list_timer[1]
            )

        if timer := self.store.timers.get(timer_id):
            device_id = get_mic_device_id_from_entity_id(self.hass, timer.entity_id)
            tm: IntentTimerManager = self.hass.data[TIMER_DATA]
            if timer := tm.timers.pop(timer_id, None):
                timer.cancel()
                if device_id in tm.handlers:
                    tm.handlers[device_id](TimerEventType.CANCELLED, timer)
                return True
        return False
