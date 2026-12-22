"""Assist Satellite intents."""

from typing import override

import voluptuous as vol

from homeassistant.components.lovelace import LOVELACE_DATA
from homeassistant.components.lovelace.const import ConfigNotFound
from homeassistant.core import HomeAssistant
from homeassistant.helpers import intent

from ...devices.navigation import NavigationManager  # noqa: TID252
from ...typed import DISPLAY_DEVICE_TYPES  # noqa: TID252
from . import IntentOverrideHandler, VAIntentResponseErrorCode


async def _view_exists(hass: HomeAssistant, dashboard_path: str, view: str) -> bool:
    """Return False only if the dashboard can be read and does not have the view."""
    dashboards = hass.data[LOVELACE_DATA].dashboards
    if not (dashboard := dashboards.get(dashboard_path.strip("/"))):
        return True
    try:
        config = await dashboard.async_load(False)
    except ConfigNotFound:
        return True
    if "views" not in config:
        return True
    return any(item.get("path") == view for item in config["views"])


class VASetChangeViewIntentHandler(IntentOverrideHandler):
    """Change View Assist View."""

    intent_type = "ViewAssistChangeView"
    description = """
        Changes the displayed view on a View Assist satellite through voice command.
    """

    @property
    @override
    def slot_schema(self) -> dict | None:
        """Return a slot schema."""
        return {
            vol.Required("view"): str,
        }

    @override
    async def async_handle(
        self, intent_obj: intent.Intent, extra_data: dict | None = None
    ) -> intent.IntentResponse:
        """Change View Assist view."""
        hass = intent_obj.hass
        view = intent_obj.slots["view"]["value"]

        # Work out the satellite from the intent itself. The voice path does not
        # pass extra_data, so an entity_id from extra_data is used only if given.
        device_info = self.get_device_info(intent_obj)

        if (
            device_info.entry is None
            or device_info.entry.runtime_data.core.type not in DISPLAY_DEVICE_TYPES
        ):
            response = self.create_override_handler_response(intent_obj)
            response.async_set_error(VAIntentResponseErrorCode.INCOMPATIBLE_DEVICE)
            return response

        # Retrieve the dashboard path now that the config entry is available
        dashboard_path = device_info.entry.runtime_data.dashboard.dashboard

        if not await _view_exists(hass, dashboard_path, view):
            response = self.create_override_handler_response(intent_obj)
            response.async_set_error(VAIntentResponseErrorCode.NOT_FOUND)
            return response

        nm = NavigationManager.get(hass, device_info.entry)
        nm.browser_navigate(f"{dashboard_path}/{view}")

        response = intent_obj.create_response()
        response.async_set_speech_slots(
            {
                "view": view,
            }
        )
        return response
