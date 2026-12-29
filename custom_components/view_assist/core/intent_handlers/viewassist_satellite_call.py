"""Satellite call intents: talk live with another View Assist satellite."""

import logging
from typing import override

import voluptuous as vol

from homeassistant.helpers.intent import Intent, IntentResponseErrorCode

from ...helpers import get_assist_satellite_entity_id_from_device_id  # noqa: TID252
from .. import intercom
from . import IntentOverrideHandler, IntentOverrideResponse

_LOGGER = logging.getLogger(__name__)


def _get_satellite_id(intent_obj: Intent) -> str | None:
    """Return the satellite that heard the command."""
    if intent_obj.satellite_id:
        return intent_obj.satellite_id
    if intent_obj.device_id:
        return get_assist_satellite_entity_id_from_device_id(
            intent_obj.hass, intent_obj.device_id
        )
    return None


class VASatelliteCallIntentHandler(IntentOverrideHandler):
    """Start a drop in."""

    intent_type = "ViewAssistSatelliteCall"
    description = """
        Opens a live two-way voice call from this satellite to the satellite in another area.
        Only use this if the user clearly asks to drop in on, call or intercom an area.
    """

    @property
    @override
    def slot_schema(self) -> dict | None:
        """Return a slot schema."""
        return {vol.Required("area"): str}

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Start a drop in once the satellite has finished answering."""
        response = self.create_override_handler_response(intent_obj)
        await intercom.async_use_edits(intent_obj.hass)
        try:
            area = intercom.async_voice_start(
                intent_obj.hass,
                _get_satellite_id(intent_obj),
                intent_obj.slots["area"]["value"],
            )
        except intercom.DropInError as err:
            _LOGGER.debug("No drop in: %s", err)
            response.async_set_error(
                IntentResponseErrorCode.FAILED_TO_HANDLE,
                slots={"error": err.code, "area": err.room},
            )
            return response
        response.async_set_speech_slots({"area": area})
        return response


class VAHangUpIntentHandler(IntentOverrideHandler):
    """End a drop in."""

    intent_type = "ViewAssistHangUp"
    description = "Ends the live voice call (drop in) that this satellite is in."

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """End the drop in."""
        response = self.create_override_handler_response(intent_obj)
        if not intercom.async_voice_stop(
            intent_obj.hass, _get_satellite_id(intent_obj)
        ):
            response.async_set_error(
                IntentResponseErrorCode.FAILED_TO_HANDLE, slots={"error": "no_call"}
            )
        return response
