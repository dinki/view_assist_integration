"""View Assist custom integration."""

import logging

from homeassistant import config_entries
from homeassistant.const import CONF_TYPE
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import discovery_flow, issue_registry as ir

from .const import CONF_BACKGROUND_MODE, CONF_BACKGROUND_SETTINGS, DOMAIN
from .core import CoreManager
from .core.settings_panel import async_remove_settings_panel
from .data import set_runtime_data_for_config
from .devices import DeviceManager
from .helpers import get_integration_entries, get_master_config_entry, is_first_instance
from .migration import async_migrate_view_assist_config_entry
from .typed import VABackgroundMode, VAConfigEntry, VAType

_LOGGER = logging.getLogger(__name__)

IMMICH_BACKGROUND_ISSUE = "immich_background_deprecated"
IMMICH_INTEGRATION_URL = "https://www.home-assistant.io/integrations/immich"


def migrate_to_section(entry: VAConfigEntry, params: list[str]):
    """Build a section for the config entry."""
    section = {}
    for param in params:
        if entry.options.get(param):
            section[param] = entry.options.pop(param)
    return section


async def async_migrate_entry(
    hass: HomeAssistant,
    entry: VAConfigEntry,
) -> bool:
    """Migrate config entry if needed."""
    return await async_migrate_view_assist_config_entry(hass, entry)


@callback
def _async_update_immich_background_issue(
    hass: HomeAssistant, entry: VAConfigEntry
) -> None:
    """Raise or clear the repair for the deprecated Immich background mode."""
    issue_id = f"{IMMICH_BACKGROUND_ISSUE}_{entry.entry_id}"
    background = entry.options.get(CONF_BACKGROUND_SETTINGS, {})
    if background.get(CONF_BACKGROUND_MODE) != VABackgroundMode.IMMICH_RANDOM:
        ir.async_delete_issue(hass, DOMAIN, issue_id)
        return

    ir.async_create_issue(
        hass,
        DOMAIN,
        issue_id,
        is_fixable=False,
        learn_more_url=IMMICH_INTEGRATION_URL,
        severity=ir.IssueSeverity.WARNING,
        translation_key=IMMICH_BACKGROUND_ISSUE,
        translation_placeholders={"name": entry.title},
    )


async def async_setup_entry(hass: HomeAssistant, entry: VAConfigEntry):
    """Set up View Assist from a config entry."""
    hass.data.setdefault(DOMAIN, {})

    has_master_entry = get_master_config_entry(hass)
    is_master_entry = has_master_entry and entry.data[CONF_TYPE] == VAType.MASTER_CONFIG

    if not has_master_entry:
        # Start a config flow to add a master entry if no master entry
        if is_first_instance(hass, entry):
            _LOGGER.debug("No master entry found, starting config flow")
            discovery_flow.async_create_flow(
                hass,
                DOMAIN,
                {"source": config_entries.SOURCE_INTEGRATION_DISCOVERY},
                {"name": VAType.MASTER_CONFIG},
            )
            return True
        return False

    # Set runtime data
    set_runtime_data_for_config(hass, entry, is_master_entry)

    _async_update_immich_background_issue(hass, entry)

    if is_master_entry:
        # Load asset manager
        await CoreManager(hass, entry).async_start()
    else:
        # Load device manager
        await DeviceManager(hass, entry).async_setup()

    # Add config change listener
    entry.async_on_unload(entry.add_update_listener(_async_update_listener))

    return True


async def _async_update_listener(hass: HomeAssistant, config_entry: VAConfigEntry):
    """Handle config options update."""
    # Reload the integration when the options change.
    hass.config_entries.async_schedule_reload(config_entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: VAConfigEntry):
    """Unload a config entry."""

    # Unload js resources
    if entry.data[CONF_TYPE] == VAType.MASTER_CONFIG:
        return await CoreManager.async_unload(hass, entry)
    return await DeviceManager.async_unload(hass, entry)


async def async_remove_entry(hass: HomeAssistant, entry: VAConfigEntry) -> None:
    """Clear repairs, and remove the settings panel with the master config entry."""
    ir.async_delete_issue(hass, DOMAIN, f"{IMMICH_BACKGROUND_ISSUE}_{entry.entry_id}")
    if entry.data[CONF_TYPE] == VAType.MASTER_CONFIG:
        async_remove_settings_panel(hass)
