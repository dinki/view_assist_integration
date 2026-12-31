"""Guided setup of a device in the settings panel."""

import logging
from pathlib import Path
import time
from typing import Any

from aiohttp import ClientError, ClientTimeout, web
import voluptuous as vol

from homeassistant.components.assist_pipeline import async_get_pipelines
from homeassistant.components.assist_satellite import DOMAIN as ASSIST_SAT_DOMAIN
from homeassistant.components.http import HomeAssistantView
from homeassistant.components.media_player import DOMAIN as MEDIAPLAYER_DOMAIN
from homeassistant.components.websocket_api import (
    ActiveConnection,
    async_register_command,
    async_response,
    require_admin,
    websocket_command,
)
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.network import NoURLAvailableError, get_url

from ..assets.plugins import PluginManager, RepositoryManager  # noqa: TID252
from ..config_flow import get_display_devices, get_vaca_config  # noqa: TID252
from ..const import (  # noqa: TID252
    CONF_DISPLAY_DEVICE,
    CONF_MIC_DEVICE,
    DOMAIN,
    VACA_DOMAIN,
)

_LOGGER = logging.getLogger(__name__)

VACA_REPOSITORY_ID = "1016220724"
VACA_RELEASES_URL = "https://github.com/msp1974/ViewAssist_Companion_App/releases/latest"
VACA_RELEASE_API_URL = (
    "https://api.github.com/repos/msp1974/ViewAssist_Companion_App/releases/latest"
)
APK_CONTENT_TYPE = "application/vnd.android.package-archive"
# Short, as it is typed on the device
APP_URL = "/va-app"
APP_LINK_SECONDS = 3600
APP_LINK_RETRY_SECONDS = 60

# Whether the VACA integration was there when Home Assistant started. A new
# integration only finds devices after a restart
VACA_AT_START = f"{DOMAIN}_vaca_at_start"
VIEW_REGISTERED = f"{DOMAIN}_companion_app_view"


def _has_vaca_files(hass: HomeAssistant) -> bool:
    """Return if the files of the VACA integration are installed."""
    return Path(
        hass.config.path("custom_components", VACA_DOMAIN, "manifest.json")
    ).is_file()


async def async_setup_onboarding(hass: HomeAssistant) -> None:
    """Register the commands and the short address of the app."""
    async_register_command(hass, handle_get_onboarding)
    async_register_command(hass, handle_install_vaca)
    # Stays the same when View Assist reloads. The setup of View Assist can also
    # have installed it, which is after the start
    if VACA_AT_START not in hass.data:
        hass.data[VACA_AT_START] = await async_has_vaca(hass)
    if VIEW_REGISTERED not in hass.data:
        hass.data[VIEW_REGISTERED] = True
        hass.http.register_view(CompanionAppView)


async def async_has_vaca(hass: HomeAssistant) -> bool:
    """Return if the VACA integration is installed."""
    return await hass.async_add_executor_job(_has_vaca_files, hass)


def can_install_vaca(hass: HomeAssistant) -> bool:
    """Return if the VACA integration can be installed from here."""
    return _get_installer(hass) is not None


async def async_install_vaca(hass: HomeAssistant) -> bool:
    """Install the VACA integration. An installed one is left as it is."""
    if await async_has_vaca(hass):
        return True
    if (installer := _get_installer(hass)) is None:
        return False
    # Also refreshes what is known about the repository
    await installer.async_get_plugin_status(VACA_REPOSITORY_ID)
    if not await installer.async_install_plugin(VACA_REPOSITORY_ID):
        return False
    # It needs a restart, also if View Assist itself is not set up yet
    hass.data.setdefault(VACA_AT_START, False)
    return True


class CompanionAppView(HomeAssistantView):
    """Sends a device to the newest companion app.

    The browser of a new device is not signed in to Home Assistant yet.
    """

    url = APP_URL
    name = "view_assist:companion_app"
    requires_auth = False

    def __init__(self) -> None:
        """Initialise."""
        self._link = VACA_RELEASES_URL
        self._expires = 0.0

    async def get(self, request: web.Request) -> web.Response:
        """Redirect to the download, or to the page with the releases."""
        if time.monotonic() >= self._expires:
            link = await self._async_find_link(request.app["hass"])
            self._expires = time.monotonic() + (
                APP_LINK_SECONDS if link else APP_LINK_RETRY_SECONDS
            )
            self._link = link or self._link
        raise web.HTTPFound(self._link)

    async def _async_find_link(self, hass: HomeAssistant) -> str | None:
        """Return the address of the newest app."""
        try:
            async with async_get_clientsession(hass).get(
                VACA_RELEASE_API_URL, timeout=ClientTimeout(total=10)
            ) as response:
                response.raise_for_status()
                release = await response.json()
        except (ClientError, TimeoutError, ValueError) as err:
            _LOGGER.warning("Could not look up the newest companion app: %s", err)
            return None
        return next(
            (
                asset["browser_download_url"]
                for asset in release.get("assets", [])
                if asset.get("content_type") == APK_CONTENT_TYPE
            ),
            None,
        )


def _get_installer(hass: HomeAssistant) -> RepositoryManager | None:
    """Return what can install an integration, if that is available."""
    installer = PluginManager(hass, None, {}).get_repository_manager()
    return installer if installer and installer.repository_manager else None


def _get_local_url(hass: HomeAssistant) -> str | None:
    """Return the address of Home Assistant for devices at home."""
    try:
        return get_url(hass, allow_external=False, allow_cloud=False)
    except NoURLAvailableError:
        return None


def _get_vaca_devices(
    hass: HomeAssistant, microphones: set[str], screens: set[str]
) -> list[dict[str, Any]]:
    """Return the VACA devices that are not in View Assist yet."""
    registry = dr.async_get(hass)
    devices = []
    for entry in hass.config_entries.async_entries(
        VACA_DOMAIN, include_ignore=False, include_disabled=False
    ):
        for device in dr.async_entries_for_config_entry(registry, entry.entry_id):
            config = get_vaca_config(hass, device.id)
            microphone = config[CONF_MIC_DEVICE]
            if not microphone or microphone in microphones:
                continue
            state = hass.states.get(microphone)
            devices.append(
                {
                    "device_id": device.id,
                    "entry_id": entry.entry_id,
                    "name": device.name_by_user or device.name,
                    "is_connected": bool(state) and state.state != STATE_UNAVAILABLE,
                    "is_signed_in": config[CONF_DISPLAY_DEVICE] in screens,
                }
            )
    return devices


def _get_voice_devices(
    hass: HomeAssistant, microphones: set[str]
) -> list[dict[str, Any]]:
    """Return the voice devices of other integrations that are not in use yet."""
    registry = er.async_get(hass)
    devices = []
    for state in hass.states.async_all(ASSIST_SAT_DOMAIN):
        entity = registry.async_get(state.entity_id)
        if state.entity_id in microphones or (
            entity and entity.platform == VACA_DOMAIN
        ):
            continue
        siblings = (
            er.async_entries_for_device(registry, entity.device_id)
            if entity and entity.device_id
            else []
        )
        devices.append(
            {
                "entity_id": state.entity_id,
                "name": state.name,
                "is_connected": state.state != STATE_UNAVAILABLE,
                "media_player": next(
                    (e.entity_id for e in siblings if e.domain == MEDIAPLAYER_DOMAIN),
                    None,
                ),
            }
        )
    return sorted(devices, key=lambda device: device["name"].lower())


@callback
def _get_found(hass: HomeAssistant) -> list[dict[str, str]]:
    """Return the devices with the app that were found on the network."""
    return [
        {
            "flow_id": flow["flow_id"],
            "name": flow["context"].get("title_placeholders", {}).get("name", ""),
        }
        for flow in hass.config_entries.flow.async_progress_by_handler(VACA_DOMAIN)
        if flow["context"].get("source") == "zeroconf"
    ]


@websocket_command({vol.Required("type"): f"{DOMAIN}/onboarding/get"})
@require_admin
@async_response
async def handle_get_onboarding(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send what is ready, and the devices that can be added."""
    if not await async_has_vaca(hass):
        vaca = "missing"
    else:
        vaca = "ready" if hass.data[VACA_AT_START] else "restart"

    entries = hass.config_entries.async_entries(DOMAIN)
    microphones = {entry.data.get(CONF_MIC_DEVICE) for entry in entries}
    used_screens = {entry.data.get(CONF_DISPLAY_DEVICE) for entry in entries}
    screens = {screen["value"] for screen in get_display_devices(hass)}
    connection.send_result(
        msg["id"],
        {
            "vaca": vaca,
            "can_install": vaca == "missing" and can_install_vaca(hass),
            "has_voice": any(
                pipeline.stt_engine and pipeline.tts_engine
                for pipeline in async_get_pipelines(hass)
            ),
            "local_url": _get_local_url(hass),
            "found": _get_found(hass),
            "devices": _get_vaca_devices(hass, microphones, screens),
            "voice_devices": _get_voice_devices(hass, microphones),
            "screens": sorted(screens - used_screens),
        },
    )


@websocket_command({vol.Required("type"): f"{DOMAIN}/onboarding/install_vaca"})
@require_admin
@async_response
async def handle_install_vaca(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Install the VACA integration. An installed one is left as it is."""
    if not await async_install_vaca(hass):
        connection.send_error(
            msg["id"], "install_failed", "The integration could not be installed"
        )
        return
    connection.send_result(msg["id"])
