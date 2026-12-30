"""Runtime data management for View Assist."""

import asyncio
import logging

from homeassistant.core import HomeAssistant
from homeassistant.util import slugify

from .const import (
    CONF_ATTRACT_ITEMS,
    CONF_ATTRACT_SETTINGS,
    CONF_BACKGROUND_SETTINGS,
    CONF_DISPLAY_SETTINGS,
    CONF_INTENT_VARIABLES,
    CONF_MENU,
    CONF_TAP_ACTIONS,
    CONF_VIEW_PARAMETERS,
    DEFAULT_VALUES,
    DOMAIN,
    PREDEFINED_INTENT_VARIABLES,
    PREDEFINED_VIEW_PARAMETERS,
)
from .helpers import ensure_list, get_key, get_master_config_entry
from .typed import (
    DeviceCoreConfig,
    DeviceRuntimeData,
    MasterConfigRuntimeData,
    VAConfigEntry,
)

TIMEOUT = 120
_LOGGER = logging.getLogger(__name__)


def _merge_items(
    master_items: list[dict] | None, device_items: list[dict] | None
) -> list[dict]:
    """Return the master items followed by any device items not already present."""
    merged = list(master_items or [])
    merged.extend(item for item in device_items or [] if item not in merged)
    return merged


def _view_parameters_to_dict(parameters: list[dict]) -> dict:
    """Return view parameter values keyed by slugified name."""
    return {slugify(parameter["name"]): parameter["value"] for parameter in parameters}


def _build_view_parameters(
    master_parameters: list[dict],
    device_parameters: list[dict],
    include_master: bool,
) -> dict:
    """Return the view parameters, which always include the predefined ones."""
    predefined = _view_parameters_to_dict(PREDEFINED_VIEW_PARAMETERS)
    master = predefined | _view_parameters_to_dict(master_parameters)
    if device_parameters and not include_master:
        master = {key: master[key] for key in predefined}
    return master | _view_parameters_to_dict(device_parameters)


def _build_intent_variables(*sources: dict[str, list[dict]]) -> dict[str, dict]:
    """Return the variables of each intent. A later source replaces an earlier one."""
    variables: dict[str, dict] = {}
    for source in sources:
        for key, parameters in source.items():
            variables.setdefault(key, {}).update(_view_parameters_to_dict(parameters))
    return variables


def set_runtime_data_for_config(  # noqa: C901
    hass: HomeAssistant, config_entry: VAConfigEntry, is_master: bool = False
):
    """Set config.runtime_data attributes from matching config values."""

    def get_config_value(
        attr: str, is_master: bool = False
    ) -> str | float | list | None:
        value = get_key(attr, dict(config_entry.options))
        if not is_master and (
            value is None
            or (isinstance(value, dict) and not value)
            or (isinstance(value, list) and not value)
        ):
            value = get_key(attr, dict(master_config_options))
        if value is None or (isinstance(value, dict) and not value):
            value = get_key(attr, DEFAULT_VALUES)

        # This is a fix for config lists being a string
        if isinstance(attr, list):
            value = ensure_list(value)
        return value

    master_config_options = (
        get_master_config_entry(hass).options if get_master_config_entry(hass) else {}
    )

    if is_master:
        r = config_entry.runtime_data = MasterConfigRuntimeData()
        # Dashboard options - handles sections
        for attr in r.dashboard.__dict__:
            if value := get_config_value(attr, is_master=True):
                try:
                    if attr in (
                        CONF_BACKGROUND_SETTINGS,
                        CONF_DISPLAY_SETTINGS,
                        CONF_TAP_ACTIONS,
                        CONF_ATTRACT_SETTINGS,
                    ):
                        values = {}
                        for sub_attr in getattr(r.dashboard, attr).__dict__:
                            if sub_value := get_config_value(
                                f"{attr}.{sub_attr}", is_master=True
                            ):
                                values[sub_attr] = sub_value
                        value = type(getattr(r.dashboard, attr))(**values)
                    setattr(r.dashboard, attr, value)
                except Exception as ex:  # noqa: BLE001
                    _LOGGER.error(
                        "Error setting runtime data for %s - %s: %s",
                        attr,
                        type(getattr(r.dashboard, attr)),
                        str(ex),
                    )

        # Integration options
        for attr in r.integration.__dict__:
            value = get_config_value(attr, is_master=True)
            if value is not None:
                setattr(r.integration, attr, value)

        # Developer options
        for attr in r.developer_settings.__dict__:
            if value := get_config_value(attr, is_master=True):
                setattr(r.developer_settings, attr, value)

        # Experimental options - False is a valid value
        for attr in r.experimental.__dict__:
            value = get_config_value(attr, is_master=True)
            if value is not None:
                setattr(r.experimental, attr, value)
    else:
        r = config_entry.runtime_data = DeviceRuntimeData()
        r.core = DeviceCoreConfig(**config_entry.data)
        master_config_options = (
            get_master_config_entry(hass).options
            if get_master_config_entry(hass)
            else {}
        )
        # Dashboard options - handles sections
        for attr in r.dashboard.__dict__:
            if value := get_config_value(attr):
                try:
                    if isinstance(value, dict):
                        values = {}
                        for sub_attr in getattr(r.dashboard, attr).__dict__:
                            if sub_value := get_config_value(f"{attr}.{sub_attr}"):
                                values[sub_attr] = sub_value
                        value = type(getattr(r.dashboard, attr))(**values)
                    setattr(r.dashboard, attr, value)
                except Exception as ex:  # noqa: BLE001
                    _LOGGER.error(
                        "Error setting runtime data for %s - %s: %s",
                        attr,
                        type(getattr(r.dashboard, attr)),
                        str(ex),
                    )

    # Dashboard options - handles sections - master and non master
    for attr in r.dashboard.__dict__:
        if value := get_config_value(attr, is_master=is_master):
            try:
                if attr in (
                    CONF_BACKGROUND_SETTINGS,
                    CONF_DISPLAY_SETTINGS,
                    CONF_TAP_ACTIONS,
                    CONF_ATTRACT_SETTINGS,
                ):
                    values = {}
                    for sub_attr in getattr(r.dashboard, attr).__dict__:
                        if sub_value := get_config_value(
                            f"{attr}.{sub_attr}", is_master=is_master
                        ):
                            values[sub_attr] = sub_value
                    value = type(getattr(r.dashboard, attr))(**values)
                setattr(r.dashboard, attr, value)
            except Exception as ex:  # noqa: BLE001
                _LOGGER.error(
                    "Error setting runtime data for %s - %s: %s",
                    attr,
                    type(getattr(r.dashboard, attr)),
                    str(ex),
                )

    if not is_master and r.dashboard.menu_include_master:
        r.dashboard.menu = _merge_items(
            master_config_options.get(CONF_MENU),
            config_entry.options.get(CONF_MENU),
        )

    if not is_master and r.dashboard.attract_settings.include_master:
        r.dashboard.attract_settings.items = _merge_items(
            master_config_options.get(CONF_ATTRACT_SETTINGS, {}).get(
                CONF_ATTRACT_ITEMS
            ),
            config_entry.options[CONF_ATTRACT_SETTINGS].get(CONF_ATTRACT_ITEMS),
        )

    # Options hold a list of names and values, as the selector needs
    r.dashboard.view_parameters = _build_view_parameters(
        master_config_options.get(CONF_VIEW_PARAMETERS, []),
        [] if is_master else config_entry.options.get(CONF_VIEW_PARAMETERS, []),
        r.dashboard.view_parameters_include_master,
    )

    r.intent_variables = _build_intent_variables(
        PREDEFINED_INTENT_VARIABLES,
        master_config_options.get(CONF_INTENT_VARIABLES, {}),
        {} if is_master else config_entry.options.get(CONF_INTENT_VARIABLES, {}),
    )

    # Default options - doesn't yet handle sections
    for attr in r.default.__dict__:
        if value := get_config_value(attr, is_master=is_master):
            setattr(r.default, attr, value)


async def wait_for_master_config(hass: HomeAssistant, entry: VAConfigEntry) -> bool:
    """Wait for the master config to be fully loaded."""
    try:
        async with asyncio.timeout(60):
            while True:
                try:
                    if hass.data[DOMAIN]["master_config_loaded"]:
                        break
                except KeyError:
                    pass
                _LOGGER.debug(
                    "Waiting for master config to be fully loaded before continuing setup for %s",
                    entry.entry_id,
                )
                await asyncio.sleep(0.5)
    except TimeoutError:
        _LOGGER.error(
            "Timeout waiting for master config to load before continuing setup for %s",
            entry.entry_id,
        )
        return False
    else:
        return True
