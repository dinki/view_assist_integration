"""Intents for View Assist Devices to take action on the basis of fired intents."""

import contextlib
import logging
from typing import Any

from homeassistant.core import Event, EventStateChangedData, HomeAssistant
from homeassistant.helpers import intent
from homeassistant.helpers.dispatcher import (
    async_dispatcher_connect,
    async_dispatcher_send,
)

from ..const import (  # noqa: TID252
    CONF_DISABLED_INTENTS,
    CONF_TIMERS,
    DEVICES,
    DOMAIN,
    INTENT_TO_VIEW_MAPPING,
)
from ..helpers import (  # noqa: TID252
    get_device_id_from_entity_id,
    get_master_config_entry,
    get_sensor_entity_from_instance,
)
from ..typed import VAConfigEntry, VAEvent, VAEventType  # noqa: TID252
from .base import DeviceModule
from .navigation import NavigationManager

_LOGGER = logging.getLogger(__name__)


class DeviceIntentsHandler(DeviceModule):
    """Class to handle intents for View Assist Devices."""

    _dependencies = ["StatusManager"]

    @classmethod
    def get(
        cls, hass: HomeAssistant, config: VAConfigEntry
    ) -> DeviceIntentsHandler | None:
        """Get the instance for a config entry."""
        try:
            return hass.data[DOMAIN][DEVICES][config.entry_id][cls.__name__]
        except KeyError:
            return None

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialize device intents handler."""
        super().__init__(hass, config)

        self.current_conversation_id: str | None = None

        self.has_intent_handler_response: bool = False
        # Set by a handler to keep its message instead of showing the spoken response
        self.keep_message: bool = False
        self.view_data = {}

        self.register_listener()

    def register_listener(self) -> None:
        """Register event listeners for intents."""
        device_id = get_device_id_from_entity_id(
            self._hass, self._config.runtime_data.core.mic_device
        )

        if device_id:
            self._config.async_on_unload(
                async_dispatcher_connect(
                    self._hass,
                    f"{device_id}_intent_event",
                    self.async_handle_intent_event,
                )
            )

        self._config.async_on_unload(
            async_dispatcher_connect(
                self._hass,
                f"{DOMAIN}_{self._config.entry_id}_chatlog_event",
                self.async_handle_chatlog_event,
            )
        )

    def _validate_event(self, event: Event[EventStateChangedData]) -> bool:
        """Validate event."""
        if not event.data.get("new_state"):
            # If not new state some weird error, so ignore it
            return False
        if not event.data.get("old_state"):
            # Initial state has no old state, so always process it
            return True
        if (
            event.data.get("old_state")
            and event.data["old_state"].state == event.data["new_state"].state
        ):
            # If not change to state, ignore
            return False
        return True

    async def async_handle_chatlog_event(
        self,
        payload: dict[str, Any],
    ) -> None:
        """Handle chat log events for the device."""

        if not ("command" in payload or "intent" in payload or "response" in payload):
            return

        if "command" in payload and "response" not in payload:
            self.has_intent_handler_response = False
            self.keep_message = False

        entity_cards = []
        todo_lists = []
        # Set up view data but remove if empty by end
        payload["view_data"] = {}

        # Set payload source to chatlog
        payload["source"] = "chatlog"

        # If not intent then this is an LLM response
        # set the view data to display
        if "response" in payload:
            response = payload["response"]

            # Capture a null response from an LLM and take no action from it.
            if response == "*":
                return

            view_data = {} if self.keep_message else {"message": response}

            if not self.has_intent_handler_response:
                # Largest size at which this many characters fits the info view
                message_font_size = next(
                    (
                        size
                        for limit, size in ((35, "10vw"), (55, "8vw"), (125, "6vw"))
                        if len(response) <= limit
                    ),
                    "4vw",
                )

                if not payload.get("intent"):
                    payload["intent"] = "AIResponse"

                if not self.has_intent_handler_response:
                    view_data.update(
                        {
                            "title": "Response"
                            if payload.get("intent") != "AIResponse"
                            else "Assist Response",
                            "message_font_size": message_font_size,
                        }
                    )
            payload["view_data"].update(view_data)

        if "result" in payload and not self.has_intent_handler_response:
            with contextlib.suppress(Exception):
                entity_cards, todo_lists = self.build_success_cards(
                    payload["result"]["data"]["data"] or {}
                )
                payload["view_data"].update(
                    {
                        "changed_entities": entity_cards or None,
                        "list": todo_lists[0] if todo_lists else None,
                    }
                )

        # Remove view data if empty
        if not payload["view_data"]:
            del payload["view_data"]

        async_dispatcher_send(
            self._hass,
            f"{DOMAIN}_{self._config.entry_id}_event",
            VAEvent(VAEventType.INTENT_UPDATE, payload),
        )

        if "response" in payload and not self.has_intent_handler_response:
            # if intent is blank set it to info so that it navigates to info page
            # and displays the response.  These are LLM responses only
            self.navigate_for_intent(payload["intent"])

    async def async_handle_intent_event(
        self,
        intent_obj: intent.Intent,
        response: intent.IntentResponse | None = None,
        view_data: dict[str, Any] | None = None,
    ) -> None:
        """Handle the intent dispatched for the device."""

        intent_type = intent_obj.intent_type
        view_data = dict(view_data or {})
        view_intent = view_data.pop("navigate_as", intent_type)
        plugin_view = view_data.pop("navigate_to", None)
        self.keep_message = view_data.pop("keep_message", False)

        # --------------------------------------------------------------------------------
        # Extract relevant information from the intent and response
        # Set any device values here based on the intent and response
        # --------------------------------------------------------------------------------

        payload = {
            "intent": intent_type,
            "command": intent_obj.text_input,
            "processed_locally": True,
        }

        # Add view data to each response
        payload["view_data"] = view_data

        if response is not None:
            payload["view_data"]["matched_entities"] = (
                [
                    target.id
                    for target in response.success_results
                    if target.type == "entity"
                ],
            )

        with contextlib.suppress(Exception):
            entity_cards = self.build_entity_cards(response.success_results or [])
            payload["view_data"]["intent_entities"] = entity_cards

        payload["source"] = "intent handler"

        if response is not None:
            self.has_intent_handler_response = True
        else:
            self.has_intent_handler_response = False

        _LOGGER.debug("Intent payload: %s", payload)

        async_dispatcher_send(
            self._hass,
            f"{DOMAIN}_{self._config.entry_id}_event",
            VAEvent(VAEventType.INTENT_UPDATE, payload),
        )

        # Do intent navigation based on the intent type if not an error
        if response is not None and not response.error_code:
            if plugin_view:
                nm = NavigationManager.get(self._hass, self._config)
                nm.navigate_to_view(plugin_view)
            else:
                self.navigate_for_intent(view_intent)

    def navigate_for_intent(self, intent_type: str) -> None:
        """Navigate to the appropriate view for the given intent type."""

        view_matches = [
            view
            for view, intents in INTENT_TO_VIEW_MAPPING.items()
            if intent_type in intents
        ]

        if not view_matches:
            _LOGGER.debug("No view mapping found for intent: %s", intent_type)
            return

        view = view_matches[0]
        if view == CONF_TIMERS and self._are_timers_disabled():
            _LOGGER.debug("Timers are turned off, not opening their view")
            return

        dashboard = self._config.runtime_data.dashboard.dashboard

        if hasattr(self._config.runtime_data.dashboard, view):
            path = getattr(self._config.runtime_data.dashboard, view)
        else:
            # Navigation will fallback to using view as view name if config item not found
            path = view

        if dashboard and not path.startswith(dashboard):
            path = f"{dashboard}/{path}"
        if not path.startswith("/"):
            path = f"/{path}"

        nm = NavigationManager.get(self._hass, self._config)
        nm.browser_navigate(path=path)

    def _are_timers_disabled(self) -> bool:
        """Return if Home Assistant handles the timers instead of View Assist.

        The timer view only knows the timers of View Assist, so it would be empty.
        """
        master = get_master_config_entry(self._hass)
        return master is not None and "timer" in master.options.get(
            CONF_DISABLED_INTENTS, []
        )

    def build_entity_cards(
        self, targets: list[intent.IntentResponseTarget]
    ) -> list[dict[str, Any]]:
        """Build entity cards based on the provided data."""
        prefixes = (
            "light",
            "switch",
            "cover",
            "boolean",
            "input_boolean",
            "fan",
        )

        entity_cards: list[dict[str, Any]] = []

        if targets:
            # Establish changes
            entity_cards = [
                {
                    "type": "button",
                    "entity": target.id,
                    "tap_action": {"action": "toggle"},
                    "double_tap_action": {"action": "more-info"},
                }
                for target in targets
                if str(target.id).startswith(prefixes)
            ]

        return entity_cards
