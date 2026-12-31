"""Rings a satellite for Home Assistant's own timers, and stops alarms by voice.

Home Assistant only tells the View Assist Companion App that a timer has finished, so
the alarm is started here. A touch of the screen stops it. While an alarm rings, whoever
started it, the satellite also listens for sentences such as "stop", which otherwise
pause the music.
"""

import logging
from time import monotonic

from homeassistant.components.conversation.agent_manager import get_agent_manager
from homeassistant.components.conversation.trigger import is_valid_sentence
from homeassistant.components.intent import TimerEventType, TimerInfo
from homeassistant.const import ATTR_DEVICE_ID, STATE_ON
from homeassistant.core import (
    CALLBACK_TYPE,
    Event,
    EventStateChangedData,
    HomeAssistant,
    callback,
)
from homeassistant.helpers import chat_session, entity_registry as er, template
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.util.hass_dict import HassKey

from ..const import DEVICES, DOMAIN, VACA_DOMAIN  # noqa: TID252
from ..helpers import get_alarm_switch_entity_id  # noqa: TID252
from ..typed import VAConfigEntry, VAEvent, VAEventType  # noqa: TID252
from .base import DeviceModule
from .navigation import NavigationManager
from .status import StatusManager

_LOGGER = logging.getLogger(__name__)

# The name of the texts in the sentence file. It is not an intent
TEXT_KEY = "ViewAssistAlarm"
FALLBACK_LANGUAGE = "en"
ALARM_VIEW = "info"
# How long after a touch stopped the alarm its tap action can still arrive
TOUCH_STOP_SECONDS = 1.5


async def _get_text(hass: HomeAssistant, key: str, **slots: str | None) -> str:
    """Return a text from the sentence file."""
    from homeassistant.components.conversation import async_get_agent  # noqa: PLC0415

    for language in dict.fromkeys((hass.config.language, FALLBACK_LANGUAGE)):
        try:
            intents = await async_get_agent(hass).async_get_or_load_intents(language)
            text = template.Template(
                intents.intent_responses[TEXT_KEY][key], hass
            ).async_render({"slots": slots}, parse_result=False)
            text = " ".join(text.split())
            if key == "alarm_stop_sentences":
                # One mistake would break all sentence triggers of Home Assistant
                is_valid_sentence(_split_sentences(text))
        except Exception:  # noqa: BLE001
            _LOGGER.warning(
                "No usable %s text for language %s", key, language, exc_info=True
            )
        else:
            return text
    return ""


def _split_sentences(text: str) -> list[str]:
    """Return the sentences of a text with commas between them."""
    return [sentence.strip() for sentence in text.split(",") if sentence.strip()]


class AlarmStopListener:
    """Listens for the sentences that stop an alarm, while any satellite rings.

    Sentence triggers are for all satellites, so there is one for all that ring.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialise."""
        self._hass = hass
        self._ringing: set[str] = set()
        self._unregister: CALLBACK_TYPE | None = None

    async def async_add(self, device_id: str) -> None:
        """Listen for a satellite that started to ring."""
        self._ringing.add(device_id)
        sentences = _split_sentences(
            await _get_text(self._hass, "alarm_stop_sentences")
        )
        # The alarm can have stopped while the text was loading
        if sentences and self._ringing and not self._unregister:
            self._unregister = get_agent_manager(self._hass).register_trigger(
                sentences, self._async_handle_sentence
            )

    @callback
    def async_remove(self, device_id: str) -> None:
        """Stop listening for a satellite."""
        self._ringing.discard(device_id)
        if not self._ringing and self._unregister:
            self._unregister()
            self._unregister = None

    async def _async_handle_sentence(self, user_input, _result) -> str | None:
        """Stop the alarm of the satellite that heard the sentence."""
        if user_input.device_id in self._ringing:
            _LOGGER.debug("Stopping the alarm of %s by voice", user_input.device_id)
            self._hass.bus.async_fire(
                "va_alarm_stop", {ATTR_DEVICE_ID: user_input.device_id}
            )
            return await _get_text(self._hass, "alarm_stopped")

        # Another satellite, which is not ringing. "Stop" means what it always does
        from homeassistant.components import conversation  # noqa: PLC0415

        with (
            chat_session.async_get_chat_session(
                self._hass, user_input.conversation_id, context=user_input.context
            ) as session,
            conversation.async_get_chat_log(
                self._hass, session, user_input
            ) as chat_log,
        ):
            response = await conversation.async_handle_intents(
                self._hass, user_input, chat_log
            )
        if response is None:
            return await _get_text(self._hass, "alarm_none")
        return response.speech.get("plain", {}).get("speech") or ""


ALARM_STOP_LISTENER: HassKey[AlarmStopListener] = HassKey(
    f"{DOMAIN}_alarm_stop_listener"
)


class AlarmManager(DeviceModule):
    """Class to ring a satellite and to stop it by voice."""

    _dependencies = ["StatusManager"]

    @classmethod
    def get(cls, hass: HomeAssistant, config: VAConfigEntry) -> AlarmManager | None:
        """Get the instance for a config entry."""
        try:
            return hass.data[DOMAIN][DEVICES][config.entry_id][cls.__name__]
        except KeyError:
            return None

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialise."""
        super().__init__(hass, config)
        self._device_id: str | None = None
        # View Assist's own timers have buttons on the screen, so a touch must not stop those
        self._touch_stops = False
        self._touch_stopped_at: float | None = None
        self._unsubs: list[CALLBACK_TYPE] = []
        if ALARM_STOP_LISTENER not in hass.data:
            hass.data[ALARM_STOP_LISTENER] = AlarmStopListener(hass)
        self._stop_listener = hass.data[ALARM_STOP_LISTENER]

    async def async_setup(self) -> bool:
        """Set up the alarm. Only the companion app has one."""
        mic_device = self._config.runtime_data.core.mic_device
        if not mic_device or not (
            alarm_switch := get_alarm_switch_entity_id(self._hass, mic_device)
        ):
            return True

        self._device_id = er.async_get(self._hass).async_get(mic_device).device_id
        self._unsubs = [
            async_dispatcher_connect(
                self._hass,
                f"{VACA_DOMAIN}_{self._device_id}_timer_event",
                self._handle_timer_event,
            ),
            async_dispatcher_connect(
                self._hass,
                f"{DOMAIN}_{self._config.entry_id}_event",
                self._handle_screen_touch,
            ),
            async_track_state_change_event(
                self._hass, alarm_switch, self._handle_alarm_switch
            ),
        ]
        # View Assist can be reloaded while an alarm rings
        if self._hass.states.is_state(alarm_switch, STATE_ON):
            self._set_ringing(True)
        return True

    async def async_unload(self) -> bool:
        """Stop listening."""
        for unsub in self._unsubs:
            unsub()
        self._unsubs = []
        if self._device_id:
            self._stop_listener.async_remove(self._device_id)
        return True

    @callback
    def _handle_timer_event(
        self, _device_id: str, event_type: TimerEventType, timer: TimerInfo
    ) -> None:
        """Ring when a timer of Home Assistant has finished."""
        if event_type != TimerEventType.FINISHED:
            return
        _LOGGER.debug("Home Assistant timer finished on %s", self._device_id)
        self._touch_stops = True
        self._hass.bus.async_fire("va_alarm_start", {ATTR_DEVICE_ID: self._device_id})
        self._config.async_create_background_task(
            self._hass, self._async_show_finished(timer.name), "view_assist_alarm_view"
        )

    @callback
    def _handle_screen_touch(self, event: VAEvent) -> None:
        """Stop the alarm of a Home Assistant timer when the screen is touched."""
        if event.event_name != VAEventType.SCREEN_ACTIVITY or not self._touch_stops:
            return
        _LOGGER.debug("Stopping the alarm of %s by touch", self._device_id)
        self._touch_stops = False
        self._touch_stopped_at = monotonic()
        self._hass.bus.async_fire("va_alarm_stop", {ATTR_DEVICE_ID: self._device_id})

    @property
    def uses_tap(self) -> bool:
        """Return if a tap is for the alarm, so it must not do anything else."""
        return self._touch_stops or (
            self._touch_stopped_at is not None
            and monotonic() - self._touch_stopped_at < TOUCH_STOP_SECONDS
        )

    async def _async_show_finished(self, name: str | None) -> None:
        """Show which timer has finished."""
        title = await _get_text(self._hass, "alarm_title")
        message = await _get_text(self._hass, "alarm_message", name=name)
        if nm := NavigationManager.get(self._hass, self._config):
            nm.navigate_to_view(
                ALARM_VIEW,
                {"title": title, "message": message, "message_font_size": "8vw"},
            )

    @callback
    def _handle_alarm_switch(self, event: Event[EventStateChangedData]) -> None:
        """Handle the alarm starting or stopping, also from the satellite itself."""
        old_state, new_state = event.data["old_state"], event.data["new_state"]
        ringing = bool(new_state and new_state.state == STATE_ON)
        if ringing != bool(old_state and old_state.state == STATE_ON):
            self._set_ringing(ringing)

    @callback
    def _set_ringing(self, ringing: bool) -> None:
        """Listen for "stop" and keep the view open while the alarm rings."""
        if sm := StatusManager.get(self._hass, self._config):
            sm.alarm_sounding = ringing
        if ringing:
            self._config.async_create_background_task(
                self._hass,
                self._stop_listener.async_add(self._device_id),
                "view_assist_alarm_stop_listener",
            )
        else:
            self._touch_stops = False
            self._stop_listener.async_remove(self._device_id)
