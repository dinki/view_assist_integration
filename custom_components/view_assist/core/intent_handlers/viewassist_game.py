"""End a game by voice, also with the wake word."""

import logging
from typing import override

from homeassistant.helpers.intent import Intent

from ...const import DOMAIN  # noqa: TID252
from . import IntentOverrideHandler, IntentOverrideResponse, VAIntentResponseErrorCode

_LOGGER = logging.getLogger(__name__)


class VAEndGameIntentHandler(IntentOverrideHandler):
    """End the game on the satellite that was spoken to."""

    intent_type = "ViewAssistEndGame"
    description = "Ends the game that is being played on a View Assist satellite"

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """End the game."""
        response = self.create_override_handler_response(intent_obj)
        entry = self.get_device_info(intent_obj).entry
        # The games module imports the plugins, which import the intent handlers
        manager = intent_obj.hass.data[DOMAIN].get("GamesManager")
        if not entry or not manager or not manager.async_end(entry.entry_id):
            response.async_set_error(VAIntentResponseErrorCode.NOT_FOUND)
        return response
