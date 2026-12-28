"""Assist Satellite intents."""

import logging
from typing import Any, Final, override

import voluptuous as vol

from homeassistant.components.assist_satellite import (
    DOMAIN as ASSIST_SATELLITE_DOMAIN,
    AssistSatelliteEntityFeature,
)
from homeassistant.const import STATE_ON
from homeassistant.core import Context, HomeAssistant
from homeassistant.helpers import (
    area_registry as ar,
    device_registry as dr,
    entity_registry as er,
    intent,
)
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.intent import (
    Intent,
    IntentResponseErrorCode,
    IntentResponseTarget,
    IntentResponseTargetType,
)

from ...const import DOMAIN  # noqa: TID252
from ...devices.navigation import NavigationManager  # noqa: TID252
from ...devices.status import StatusManager  # noqa: TID252
from ...helpers import (  # noqa: TID252
    get_assist_satellite_entity_id_from_device_id,
    get_config_entry_by_entity_id,
    get_entity_id_from_conversation_device_id,
)
from ...typed import VAEvent, VAEventType  # noqa: TID252
from ..voice_broadcast import QUESTION, VoiceBroadcastManager
from . import IntentOverrideHandler, IntentOverrideResponse, VAIntentResponseErrorCode

EXCLUDED_DOMAINS: Final[set[str]] = {"voip"}

_LOGGER = logging.getLogger(__name__)

CONVERSATION_PLATFORM = "conversation"
# Read by an AI agent, not spoken
AGENT_NOTE = (
    "Nothing has been sent yet. The device is now asking the user for the message. "
    "Do not say that it is done. Reply with only *"
)


def _get_entity_area_id(
    dev_reg: dr.DeviceRegistry, entry: er.RegistryEntry
) -> str | None:
    """Return the area of an entity, using its device's area if it has none."""
    if entry.area_id:
        return entry.area_id
    if entry.device_id and (device := dev_reg.async_get(entry.device_id)):
        return device.area_id
    return None


def _is_do_not_disturb(hass: HomeAssistant, device_id: str) -> bool:
    """Return if the View Assist satellite of a device is in do not disturb."""
    sensor_entity_id = get_entity_id_from_conversation_device_id(hass, device_id)
    entry = get_config_entry_by_entity_id(hass, sensor_entity_id)
    sm = StatusManager.get(hass, entry) if entry else None
    # Stored as "on"/"off" from the config and as a bool when set by voice
    return sm is not None and sm.do_not_disturb in (STATE_ON, True)


def _get_view_data(message: str) -> dict[str, Any]:
    """Return what the info view shows for a message."""
    word_count = len(message.split())
    return {
        "title": "Announcement",
        "message": message,
        "message_font_size": ["10vw", "8vw", "6vw", "4vw"][min(word_count // 6, 3)],
    }


def _show_message(hass: HomeAssistant, device_id: str, message: str) -> None:
    """Show a message on a satellite, which can then also repeat it."""
    # Get the VA sensor entity from the assist satellite device id
    sensor_entity_id = get_entity_id_from_conversation_device_id(hass, device_id)
    # Get the VA config entry associated with the sensor entity
    entry = get_config_entry_by_entity_id(hass, sensor_entity_id)
    # Lets the satellite repeat the broadcast when asked what it said
    async_dispatcher_send(
        hass,
        f"{DOMAIN}_{entry.entry_id}_event",
        VAEvent(VAEventType.STATUS_ITEM_CHANGE, {"last_response": message}),
    )
    if nm := NavigationManager.get(hass, entry):
        nm.navigate_to_view(view="info", view_data=_get_view_data(message))
    else:
        _LOGGER.error(
            "Failed to get navigation manager for %s with entry id: %s",
            sensor_entity_id,
            entry.entry_id,
        )


async def _send_message(
    hass: HomeAssistant,
    entities: dict[str, er.RegistryEntry],
    message: str,
    context: Context,
    recording: str | None = None,
) -> None:
    """Show a message on satellites and play it, spoken by TTS if not recorded."""
    # Do for all but the requesting device as that is handled differently.
    for entity in entities.values():
        _show_message(hass, entity.device_id, message)

    # Call the announce service on all relevant assist satellite entities
    data = {"message": message}
    if recording:
        data["media_id"] = recording
    await hass.services.async_call(
        ASSIST_SATELLITE_DOMAIN,
        "announce",
        data,
        blocking=True,
        context=context,
        target={"entity_id": list(entities)},
    )


class VABroadcastIntentHandler(IntentOverrideHandler):
    """Broadcast a message."""

    intent_type = intent.INTENT_BROADCAST
    description = """
        Broadcast a message through the home or in a specified area.
        Provide the area in the area slot if you want to broadcast to a specific area.
        If no area is specified, the message will be broadcast to all areas.
        Satellites in do not disturb mode are skipped.
        If no message is specified, the device asks the user for it.
    """

    @property
    @override
    def slot_schema(self) -> dict | None:
        """Return a slot schema."""
        return {
            vol.Optional("message"): str,
            vol.Optional("area"): str,
        }

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Broadcast a message."""
        hass = intent_obj.hass
        ent_reg = er.async_get(hass)
        dev_reg = dr.async_get(hass)

        # Get area_id for area name if provided
        area_id = None
        if area_name := intent_obj.slots.get("area", {}).get("value"):
            area_registry = ar.async_get(hass)
            area_entry = area_registry.async_get_area_by_name(area_name)
            if not area_entry:
                response = self.create_override_handler_response(intent_obj)
                response.async_set_error(
                    IntentResponseErrorCode.FAILED_TO_HANDLE,
                    slots={
                        "error": VAIntentResponseErrorCode.AREA_NOT_FOUND,
                        "area": area_name,
                    },
                )
                return response

            area_id = area_entry.id

        # Find all assist satellite entities that are associated with View Assist that are not the one invoking the intent
        entities: dict[str, er.RegistryEntry] = {}
        dnd_skipped = False
        for entity in hass.states.async_entity_ids(ASSIST_SATELLITE_DOMAIN):
            entry = ent_reg.async_get(entity)
            if (
                (entry is None)
                or (
                    # Area id does not match
                    area_id and (_get_entity_area_id(dev_reg, entry) != area_id)
                )
                or (
                    # Supports announce
                    not (
                        entry.supported_features & AssistSatelliteEntityFeature.ANNOUNCE
                    )
                )
                # Not a view assist satellite entity
                or get_entity_id_from_conversation_device_id(hass, entry.device_id)
                is None
                # Not the invoking device
                or (intent_obj.device_id and (entry.device_id == intent_obj.device_id))
            ):
                # Skip satellite
                continue

            # Check domain of config entry against excluded domains
            if (
                entry.config_entry_id
                and (
                    config_entry := hass.config_entries.async_get_entry(
                        entry.config_entry_id
                    )
                )
                and (config_entry.domain in EXCLUDED_DOMAINS)
            ):
                continue

            if _is_do_not_disturb(hass, entry.device_id):
                _LOGGER.debug("Not broadcasting to %s, do not disturb is on", entity)
                dnd_skipped = True
                continue

            entities[entity] = entry

        # Nothing to announce to, so say so rather than reporting success.
        # FAILED_TO_HANDLE keeps the error local instead of passing it to an LLM.
        if not entities:
            response = self.create_override_handler_response(intent_obj)
            response.async_set_error(
                IntentResponseErrorCode.FAILED_TO_HANDLE,
                slots={
                    "error": (
                        VAIntentResponseErrorCode.DO_NOT_DISTURB
                        if dnd_skipped
                        else VAIntentResponseErrorCode.NO_SATELLITE
                    ),
                    "area": area_name,
                },
            )
            return response

        speech_text = (intent_obj.slots.get("message", {}).get("value") or "").strip()
        if not speech_text:
            return self._ask_for_message(intent_obj, entities, area_name)

        # Not capitalize(), which would lower the case of names
        speech_text = speech_text[:1].upper() + speech_text[1:]
        await _send_message(hass, entities, speech_text, intent_obj.context)

        # Generate the response for the intent
        response = self.create_override_handler_response(intent_obj)
        response.async_set_results(
            success_results=[
                IntentResponseTarget(
                    type=IntentResponseTargetType.ENTITY,
                    id=entity,
                    name=state.name if (state := hass.states.get(entity)) else entity,
                )
                for entity in entities
            ]
        )
        response.async_set_speech_slots(
            {
                "area": intent_obj.slots.get("area", {}).get("value"),
                "message": intent_obj.slots["message"]["value"],
            }
        )

        response.async_set_view_data(_get_view_data(speech_text))

        return response

    def _ask_for_message(
        self,
        intent_obj: Intent,
        entities: dict[str, er.RegistryEntry],
        area_name: str | None,
    ) -> IntentOverrideResponse:
        """Have the satellite ask for the message, and send what it records."""
        hass = intent_obj.hass
        device_id = intent_obj.device_id
        satellite_id = intent_obj.satellite_id or (
            get_assist_satellite_entity_id_from_device_id(hass, device_id)
            if device_id
            else None
        )
        manager = VoiceBroadcastManager.get(hass)
        response = self.create_override_handler_response(intent_obj)
        if not manager or not manager.can_ask(satellite_id):
            response.async_set_error(
                IntentResponseErrorCode.FAILED_TO_HANDLE,
                slots={"error": VAIntentResponseErrorCode.CANNOT_ASK},
            )
            return response

        async def send(message: str, recording: str | None) -> str:
            """Send the message. Returns what to say afterwards."""
            message = message[:1].upper() + message[1:]
            if device_id and get_entity_id_from_conversation_device_id(hass, device_id):
                _show_message(hass, device_id, message)
            await _send_message(hass, entities, message, intent_obj.context, recording)
            where = f"to the {area_name}" if area_name else "to all areas"
            return f"I have sent your message {where}."

        manager.start(satellite_id, send)

        response.async_set_speech_slots({"asking": True})
        if intent_obj.platform != CONVERSATION_PLATFORM:
            response.async_set_speech(AGENT_NOTE)
        response.async_set_view_data(
            {"title": "Broadcast", "message": QUESTION, "message_font_size": "8vw"}
        )
        return response
