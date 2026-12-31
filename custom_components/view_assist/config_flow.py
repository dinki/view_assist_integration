"""Config flow handler."""

import logging
from typing import Any

from awesomeversion import AwesomeVersion
import voluptuous as vol

from homeassistant.components.assist_satellite import DOMAIN as ASSIST_SAT_DOMAIN
from homeassistant.components.media_player import DOMAIN as MEDIAPLAYER_DOMAIN
from homeassistant.components.sensor import DOMAIN as SENSOR_DOMAIN
from homeassistant.components.weather import DOMAIN as WEATHER_DOMAIN
from homeassistant.config_entries import ConfigFlow, OptionsFlow
from homeassistant.const import CONF_DEVICE, CONF_MODE, CONF_NAME, CONF_TYPE, Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.data_entry_flow import SectionConfig, section
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.selector import (
    BooleanSelector,
    BooleanSelectorConfig,
    ChooseSelector,
    DeviceSelector,
    DeviceSelectorConfig,
    EntitySelector,
    EntitySelectorConfig,
    MediaSelector,
    MediaSelectorConfig,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    ObjectSelector,
    ObjectSelectorConfig,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
    TimeSelector,
)
from homeassistant.util import slugify

from .assets import AssetClass, AssetsManager
from .const import (
    BUILT_IN_STATUS_ICONS,
    CONF_ATTRACT_ENABLED,
    CONF_ATTRACT_END_TIME,
    CONF_ATTRACT_IDLE_MINUTES,
    CONF_ATTRACT_INCLUDE_MASTER,
    CONF_ATTRACT_ITEMS,
    CONF_ATTRACT_SCREEN_SECONDS,
    CONF_ATTRACT_SCREENS,
    CONF_ATTRACT_SETTINGS,
    CONF_ATTRACT_SPEAK,
    CONF_ATTRACT_START_TIME,
    CONF_ASSIST_PROMPT,
    CONF_BACKGROUND,
    CONF_BACKGROUND_MODE,
    CONF_BACKGROUND_SETTINGS,
    CONF_CAMERA_TIMEOUT,
    CONF_CARD_MENU,
    CONF_CLOCK_STYLE,
    CONF_CYCLE_VIEWS,
    CONF_DASHBOARD,
    CONF_DEVELOPER_DEVICE,
    CONF_DEVELOPER_MIMIC_DEVICE,
    CONF_DISPLAY_DEVICE,
    CONF_DISPLAY_SETTINGS,
    CONF_DO_NOT_DISTURB,
    CONF_DOUBLE_TAP_ACTION,
    CONF_DUCKING_VOLUME,
    CONF_ENABLE_INTENT_OVERRIDES,
    CONF_ENABLE_UPDATES,
    CONF_EXPERIMENTAL_OPTIONS,
    CONF_FONT_STYLE,
    CONF_IMMICH_ALBUM_NAME,
    CONF_IMMICH_API_KEY,
    CONF_IMMICH_SERVER_URL,
    CONF_INSTALL_CUSTOM_SENTENCES,
    CONF_INTENT_DEVICE,
    CONF_KEEP_TIMER_SCREEN_ON,
    CONF_LEGACY_MENU,
    CONF_LONG_PRESS_ACTION,
    CONF_MEDIAPLAYER_DEVICE,
    CONF_MENU,
    CONF_MENU_CONFIG,
    CONF_MENU_INCLUDE_MASTER,
    CONF_MENU_ITEMS,
    CONF_MENU_STATUS_SETTINGS,
    CONF_MENU_TIMEOUT,
    CONF_DEVICE_STYLE,
    CONF_MIC_DEVICE,
    CONF_MIC_UNMUTE,
    CONF_MUSIC_MODE_AUTO,
    CONF_MUSIC_MODE_TIMEOUT,
    CONF_MUSICPLAYER_DEVICE,
    CONF_NAVIGATION_TRANSITION,
    CONF_ORIENTATION_SENSOR,
    CONF_ROTATE_BACKGROUND_INTERVAL,
    CONF_ROTATE_BACKGROUND_LINKED_ENTITY,
    CONF_ROTATE_BACKGROUND_MEDIA_FOLDER,
    CONF_ROTATE_BACKGROUND_PATH,
    CONF_SCREEN_MODE,
    CONF_SINGLE_TAP_ACTION,
    CONF_STATUS_ICON_SIZE,
    CONF_STATUS_ICONS,
    CONF_TAP_ACTIONS,
    CONF_TIME_FORMAT,
    CONF_TRIPLE_TAP_ACTION,
    CONF_USE_ANNOUNCE,
    CONF_USE_LLM_FOR_TIMER_ENHANCEMENT,
    CONF_VIEW_PARAMETER_SETTINGS,
    CONF_VIEW_PARAMETERS,
    CONF_VIEW_PARAMETERS_INCLUDE_MASTER,
    CONF_VIEW_TIMEOUT,
    CONF_VIEWS,
    CONF_WEATHER_ENTITY,
    DEFAULT_NAME,
    DEFAULT_TYPE,
    DEFAULT_VALUES,
    DOMAIN,
    MIN_DASHBOARD_FOR_OVERLAYS,
    PREDEFINED_VIEW_PARAMETERS,
    SETTINGS_PANEL_URL,
    TAP_ACTION_BUILT_IN,
    TAP_ACTION_CUSTOM,
    URL_BASE,
    VA_CLOCK_STYLES,
    VACA_DOMAIN,
    VIEW_CARDS,
    VADeviceStyle,
    VAIconSizes,
)
from .helpers import get_available_overlays, get_master_config_entry
from .typed import (
    DISPLAY_DEVICE_TYPES,
    VAAssistPrompt,
    VABackgroundMode,
    VAConfigEntry,
    VAMenuConfig,
    VAScreenMode,
    VATapAction,
    VATimeFormat,
    VAType,
)

_LOGGER = logging.getLogger(__name__)

BANNER_URL = f"/{URL_BASE}/js/setup_banner.webp"

# Form sections whose options are stored in the display settings
DISPLAY_SETTINGS_SECTIONS = {
    CONF_MENU_STATUS_SETTINGS: (CONF_STATUS_ICON_SIZE, CONF_STATUS_ICONS),
    CONF_LEGACY_MENU: (CONF_MENU_CONFIG, CONF_MENU_ITEMS, CONF_MENU_TIMEOUT),
}

MASTER_FORM_DESCRIPTION = "Values here will be used when no value is set on the View Assist satellite device configuration"
DEVICE_FORM_DESCRIPTION = (
    "Setting values here will override the master config settings for this device"
)

BASE_DEVICE_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_NAME): str,
        vol.Required(CONF_MIC_DEVICE): EntitySelector(
            EntitySelectorConfig(domain=ASSIST_SAT_DOMAIN)
        ),
        vol.Required(CONF_MEDIAPLAYER_DEVICE): EntitySelector(
            EntitySelectorConfig(domain=MEDIAPLAYER_DOMAIN)
        ),
        vol.Required(CONF_MUSICPLAYER_DEVICE): EntitySelector(
            EntitySelectorConfig(domain=MEDIAPLAYER_DOMAIN)
        ),
        vol.Optional(CONF_INTENT_DEVICE, default=vol.UNDEFINED): EntitySelector(
            EntitySelectorConfig(domain=SENSOR_DOMAIN)
        ),
    }
)


def get_vaca_config(hass: HomeAssistant, device_id: str) -> dict[str, Any]:
    """Get the config for a VACA device."""

    def get_entity(
        domain: str, suffix: str, entities: list[er.RegistryEntry]
    ) -> str | None:
        for entity in entities:
            if entity.entity_id.startswith(f"{domain}."):
                if (not suffix) or (suffix and entity.entity_id.endswith(f"_{suffix}")):
                    return entity.entity_id
        return None

    def get_display_id(device_id: str) -> str | None:
        device_registry = dr.async_get(hass)
        if device := device_registry.async_get(device_id):
            return f"va-{device.name.split(' ')[1]}"
        return None

    entity_registry = er.async_get(hass)
    entities = er.async_entries_for_device(entity_registry, device_id)

    return {
        CONF_MIC_DEVICE: get_entity("assist_satellite", "", entities) or "",
        CONF_MEDIAPLAYER_DEVICE: get_entity("media_player", "", entities) or "",
        CONF_MUSICPLAYER_DEVICE: get_entity("media_player", "", entities) or "",
        CONF_INTENT_DEVICE: get_entity("sensor", "intent", entities) or "",
        CONF_DISPLAY_DEVICE: get_display_id(device_id) or "",
        CONF_ORIENTATION_SENSOR: get_entity("sensor", "orientation", entities) or "",
    }


def get_display_devices(
    hass: HomeAssistant, config: VAConfigEntry | None = None
) -> dict[str, Any]:
    """Get display device options."""

    # Make into options dict
    return [
        {
            "value": key,
            "label": value,
        }
        for key, value in hass.data[DOMAIN].get("browser_ids", {}).items()
    ]


def get_tap_action_selector(stored: str | list | None) -> ChooseSelector:
    """Return the tap action selector.

    The frontend applies a suggested value to the first choice, so the choice
    matching the stored value is listed first.
    """
    choices = {
        TAP_ACTION_BUILT_IN: {
            "selector": {
                "select": {
                    "translation_key": "tap_action_selector",
                    "options": [e.value for e in VATapAction],
                    "mode": SelectSelectorMode.DROPDOWN,
                }
            }
        },
        TAP_ACTION_CUSTOM: {"selector": {"action": {}}},
    }
    if isinstance(stored, list):
        choices = dict(reversed(choices.items()))
    return ChooseSelector(
        {"translation_key": "tap_action_choose_selector", "choices": choices}
    )


def get_core_config_schema(
    hass: HomeAssistant, va_type: VAType, display_device: str | None = None
) -> vol.Schema:
    """Return schema for the core device configuration."""
    if va_type not in (VAType.VIEW_AUDIO, VAType.VACA):
        return BASE_DEVICE_SCHEMA.extend(
            {
                vol.Optional(CONF_DEVICE_STYLE): SelectSelector(
                    SelectSelectorConfig(
                        translation_key="device_style_selector",
                        options=[e.value for e in VADeviceStyle],
                        mode=SelectSelectorMode.DROPDOWN,
                    )
                ),
            }
        )
    display_devices = get_display_devices(hass)
    # Keep the configured display selectable while its browser is not connected
    if display_device and display_device not in [d["value"] for d in display_devices]:
        display_devices.append({"value": display_device, "label": display_device})
    return BASE_DEVICE_SCHEMA.extend(
        {
            vol.Optional(CONF_ORIENTATION_SENSOR, default=vol.UNDEFINED): (
                EntitySelector(EntitySelectorConfig(domain=SENSOR_DOMAIN))
            ),
            vol.Required(CONF_DISPLAY_DEVICE): SelectSelector(
                SelectSelectorConfig(
                    options=display_devices,
                    mode=SelectSelectorMode.DROPDOWN,
                )
            ),
        }
    )


async def get_dashboard_options_schema(
    hass: HomeAssistant, config_entry: VAConfigEntry | None
) -> vol.Schema:
    """Return schema for dashboard options."""
    is_master = (
        config_entry is not None
        and config_entry.data[CONF_TYPE] == VAType.MASTER_CONFIG
    )

    # Modify any option lists
    if is_master:
        background_source_options = [
            e.value for e in VABackgroundMode if e != VABackgroundMode.LINKED
        ]
        background_extra = {}
    else:
        background_source_options = [e.value for e in VABackgroundMode]
        background_extra = {
            vol.Optional(CONF_ROTATE_BACKGROUND_LINKED_ENTITY): (
                EntitySelector(
                    EntitySelectorConfig(
                        integration=DOMAIN,
                        domain=SENSOR_DOMAIN,
                        exclude_entities=[],
                    )
                )
            )
        }

    # Get the overlay options
    installed_dashboard = await AssetsManager.get(hass).get_installed_version(
        AssetClass.DASHBOARD, "dashboard"
    )
    if AwesomeVersion(installed_dashboard) >= MIN_DASHBOARD_FOR_OVERLAYS:
        available_overlays = await hass.async_add_executor_job(
            get_available_overlays, hass
        )
        overlay_options = [
            {"value": key, "label": value} for key, value in available_overlays.items()
        ]
    else:
        _LOGGER.debug("No overlays available, using default options")
        overlay_options = [e.value for e in VAAssistPrompt]

    BASE = {vol.Optional(CONF_DASHBOARD): str}  # noqa: N806
    VIEWS = {vol.Optional(key): str for key in VIEW_CARDS}  # noqa: N806
    BACKGROUND_SETTINGS = {  # noqa: N806
        vol.Optional(CONF_BACKGROUND_MODE): SelectSelector(
            SelectSelectorConfig(
                translation_key="rotate_backgound_source_selector",
                options=background_source_options,
                mode=SelectSelectorMode.DROPDOWN,
            )
        ),
        vol.Optional(CONF_BACKGROUND): str,
        vol.Optional(CONF_ROTATE_BACKGROUND_PATH): str,
        vol.Optional(CONF_ROTATE_BACKGROUND_MEDIA_FOLDER): MediaSelector(
            MediaSelectorConfig(accept=["directory", "image/*"])
        ),
        vol.Optional(CONF_ROTATE_BACKGROUND_INTERVAL): int,
        vol.Optional(CONF_IMMICH_SERVER_URL): str,
        vol.Optional(CONF_IMMICH_API_KEY): TextSelector(
            TextSelectorConfig(type=TextSelectorType.PASSWORD)
        ),
        vol.Optional(CONF_IMMICH_ALBUM_NAME): str,
    }

    icons = hass.data.get(DOMAIN, {}).get("StatusIconsManager")
    MENU_STATUS_SETTINGS = {  # noqa: N806
        vol.Optional(CONF_STATUS_ICON_SIZE): SelectSelector(
            SelectSelectorConfig(
                translation_key="status_icons_size_selector",
                options=[e.value for e in VAIconSizes],
                mode=SelectSelectorMode.DROPDOWN,
            )
        ),
        vol.Optional(CONF_STATUS_ICONS): SelectSelector(
            SelectSelectorConfig(
                translation_key="status_icons_selector",
                options=[*BUILT_IN_STATUS_ICONS, *(icons.names if icons else [])],
                mode=SelectSelectorMode.LIST,
                multiple=True,
                custom_value=True,
            )
        ),
    }

    LEGACY_MENU = {  # noqa: N806
        vol.Optional(CONF_MENU_CONFIG): SelectSelector(
            SelectSelectorConfig(
                translation_key="menu_config_selector",
                options=[e.value for e in VAMenuConfig],
                mode=SelectSelectorMode.DROPDOWN,
            )
        ),
        vol.Optional(CONF_MENU_ITEMS): SelectSelector(
            SelectSelectorConfig(
                translation_key="menu_icons_selector",
                options=[],
                mode=SelectSelectorMode.LIST,
                multiple=True,
                custom_value=True,
            )
        ),
        vol.Optional(CONF_MENU_TIMEOUT): int,
    }

    DISPLAY_SETTINGS = {  # noqa: N806
        vol.Optional(CONF_ASSIST_PROMPT): SelectSelector(
            SelectSelectorConfig(
                translation_key="assist_prompt_selector",
                options=overlay_options,
                mode=SelectSelectorMode.DROPDOWN,
            )
        ),
        vol.Optional(CONF_FONT_STYLE): str,
        vol.Optional(CONF_TIME_FORMAT): SelectSelector(
            SelectSelectorConfig(
                options=[e.value for e in VATimeFormat],
                mode=SelectSelectorMode.DROPDOWN,
                translation_key="lookup_selector",
            )
        ),
        vol.Optional(CONF_SCREEN_MODE): SelectSelector(
            SelectSelectorConfig(
                options=[e.value for e in VAScreenMode],
                mode=SelectSelectorMode.DROPDOWN,
                translation_key="lookup_selector",
            )
        ),
        vol.Optional(CONF_CYCLE_VIEWS): SelectSelector(
            SelectSelectorConfig(
                translation_key="cycle_views_selector",
                options=[],
                mode=SelectSelectorMode.LIST,
                multiple=True,
                custom_value=True,
            )
        ),
        vol.Optional(CONF_NAVIGATION_TRANSITION): BooleanSelector(),
        vol.Optional(CONF_KEEP_TIMER_SCREEN_ON): BooleanSelector(),
        vol.Optional(CONF_CLOCK_STYLE): SelectSelector(
            SelectSelectorConfig(
                translation_key="clock_style_selector",
                options=VA_CLOCK_STYLES,
                mode=SelectSelectorMode.DROPDOWN,
            )
        ),
    }

    stored_tap_actions = (
        config_entry.options.get(CONF_TAP_ACTIONS, {}) if config_entry else {}
    )
    TAP_ACTIONS = {  # noqa: N806
        vol.Optional(key): get_tap_action_selector(stored_tap_actions.get(key))
        for key in (
            CONF_SINGLE_TAP_ACTION,
            CONF_DOUBLE_TAP_ACTION,
            CONF_TRIPLE_TAP_ACTION,
            CONF_LONG_PRESS_ACTION,
        )
    }

    BACKGROUND_SETTINGS.update(background_extra)

    schema = BASE
    schema[vol.Required(CONF_VIEWS)] = section(
        vol.Schema(VIEWS), options=SectionConfig(collapsed=True)
    )
    schema[vol.Required(CONF_VIEW_PARAMETER_SETTINGS)] = section(
        get_view_parameters_schema(is_master), options=SectionConfig(collapsed=True)
    )
    schema[vol.Required(CONF_BACKGROUND_SETTINGS)] = section(
        vol.Schema(BACKGROUND_SETTINGS), options=SectionConfig(collapsed=True)
    )
    schema[vol.Required(CONF_MENU_STATUS_SETTINGS)] = section(
        vol.Schema(MENU_STATUS_SETTINGS), options=SectionConfig(collapsed=True)
    )
    schema[vol.Required(CONF_LEGACY_MENU)] = section(
        vol.Schema(LEGACY_MENU), options=SectionConfig(collapsed=True)
    )
    schema[vol.Required(CONF_CARD_MENU)] = section(
        get_menu_options_schema(is_master), options=SectionConfig(collapsed=True)
    )
    schema[vol.Required(CONF_DISPLAY_SETTINGS)] = section(
        vol.Schema(DISPLAY_SETTINGS), options=SectionConfig(collapsed=True)
    )
    schema[vol.Required(CONF_TAP_ACTIONS)] = section(
        vol.Schema(TAP_ACTIONS), options=SectionConfig(collapsed=True)
    )
    schema[vol.Required(CONF_ATTRACT_SETTINGS)] = section(
        get_attract_options_schema(is_master), options=SectionConfig(collapsed=True)
    )
    return vol.Schema(schema)


DEFAULT_OPTIONS_SCHEMA = vol.Schema(
    {
        vol.Optional(CONF_WEATHER_ENTITY): EntitySelector(
            EntitySelectorConfig(domain=WEATHER_DOMAIN)
        ),
        vol.Optional(CONF_MODE): str,
        vol.Optional(CONF_VIEW_TIMEOUT): NumberSelector(
            NumberSelectorConfig(min=5, max=999, mode=NumberSelectorMode.BOX)
        ),
        vol.Optional(CONF_CAMERA_TIMEOUT): NumberSelector(
            NumberSelectorConfig(
                min=0,
                max=3600,
                step=1,
                mode=NumberSelectorMode.BOX,
                unit_of_measurement="seconds",
            )
        ),
        vol.Optional(CONF_DO_NOT_DISTURB): SelectSelector(
            SelectSelectorConfig(
                options=["on", "off"],
                mode=SelectSelectorMode.DROPDOWN,
                translation_key="lookup_selector",
            )
        ),
        vol.Optional(CONF_USE_ANNOUNCE): SelectSelector(
            SelectSelectorConfig(
                options=["on", "off"],
                mode=SelectSelectorMode.DROPDOWN,
                translation_key="lookup_selector",
            )
        ),
        vol.Optional(CONF_MIC_UNMUTE): SelectSelector(
            SelectSelectorConfig(
                options=["on", "off"],
                mode=SelectSelectorMode.DROPDOWN,
                translation_key="lookup_selector",
            )
        ),
        vol.Optional(CONF_DUCKING_VOLUME): NumberSelector(
            NumberSelectorConfig(
                min=0,
                max=100,
                step=1.0,
                mode=NumberSelectorMode.BOX,
            )
        ),
        vol.Optional(CONF_MUSIC_MODE_AUTO): SelectSelector(
            SelectSelectorConfig(
                options=["on", "off"],
                mode=SelectSelectorMode.DROPDOWN,
                translation_key="lookup_selector",
            )
        ),
        vol.Optional(CONF_MUSIC_MODE_TIMEOUT): NumberSelector(
            NumberSelectorConfig(
                min=0,
                max=3600,
                step=1,
                mode=NumberSelectorMode.BOX,
                unit_of_measurement="seconds",
            )
        ),
    }
)

EXPERIMENTAL_OPTIONS_SCHEMA = vol.Schema(
    {
        vol.Optional(CONF_ENABLE_INTENT_OVERRIDES): BooleanSelector(),
        vol.Optional(CONF_INSTALL_CUSTOM_SENTENCES): BooleanSelector(),
        vol.Optional(CONF_USE_LLM_FOR_TIMER_ENHANCEMENT): BooleanSelector(),
    }
)

INTEGRATION_OPTIONS_SCHEMA = vol.Schema(
    {
        vol.Optional(CONF_ENABLE_UPDATES): BooleanSelector(),
        vol.Required(CONF_EXPERIMENTAL_OPTIONS): section(
            EXPERIMENTAL_OPTIONS_SCHEMA, options=SectionConfig(collapsed=True)
        ),
    }
)


CONF_MENU_ITEM_NAME = "name"
CONF_MENU_ITEM_ICON = "icon"
CONF_MENU_ITEM_ACTION = "action"
CONF_MENU_ITEM_VIEW = "view"
CONF_MENU_ITEM_ENTITY = "entity"

MENU_ACTION_NAVIGATE = "navigate"
MENU_ACTION_TOGGLE = "toggle_entity"

MENU_ITEMS_SCHEMA = vol.Schema(
    {
        vol.Optional(CONF_MENU): ObjectSelector(
            ObjectSelectorConfig(
                multiple=True,
                label_field=CONF_MENU_ITEM_NAME,
                fields={
                    CONF_MENU_ITEM_NAME: {
                        "required": True,
                        "selector": {"text": {}},
                    },
                    CONF_MENU_ITEM_ICON: {
                        "selector": {"icon": {}},
                    },
                    CONF_MENU_ITEM_ACTION: {
                        "required": True,
                        "selector": {
                            "select": {
                                "options": [
                                    {
                                        "value": MENU_ACTION_NAVIGATE,
                                        "label": "Navigate to view",
                                    },
                                    {
                                        "value": MENU_ACTION_TOGGLE,
                                        "label": "Toggle entity",
                                    },
                                ],
                                "mode": "dropdown",
                            }
                        },
                    },
                    CONF_MENU_ITEM_VIEW: {
                        "selector": {"text": {}},
                    },
                    CONF_MENU_ITEM_ENTITY: {
                        "selector": {"entity": {}},
                    },
                },
            )
        ),
    }
)


CONF_VIEW_PARAMETER_NAME = "name"
CONF_VIEW_PARAMETER_VALUE = "value"

# The object selector dialog shows these keys as the choice labels
VIEW_PARAMETER_TEXT = "Text"
VIEW_PARAMETER_SWITCH = "On/off"
VIEW_PARAMETER_ENTITY = "Entity"
VIEW_PARAMETER_LIST = "List"
VIEW_PARAMETER_PAIRS = "Key/value"

VIEW_PARAMETERS_SCHEMA = vol.Schema(
    {
        vol.Optional(CONF_VIEW_PARAMETERS): ObjectSelector(
            ObjectSelectorConfig(
                multiple=True,
                label_field=CONF_VIEW_PARAMETER_NAME,
                fields={
                    CONF_VIEW_PARAMETER_NAME: {
                        "label": "Parameter name",
                        "required": True,
                        "selector": {"text": {}},
                    },
                    CONF_VIEW_PARAMETER_VALUE: {
                        "label": "Value",
                        "required": True,
                        "selector": {
                            "choose": {
                                "choices": {
                                    VIEW_PARAMETER_TEXT: {"selector": {"text": {}}},
                                    VIEW_PARAMETER_SWITCH: {
                                        "selector": {"boolean": {}}
                                    },
                                    VIEW_PARAMETER_ENTITY: {"selector": {"entity": {}}},
                                    VIEW_PARAMETER_LIST: {
                                        "selector": {"text": {"multiple": True}}
                                    },
                                    VIEW_PARAMETER_PAIRS: {"selector": {"object": {}}},
                                }
                            }
                        },
                    },
                },
            )
        ),
    }
)


def get_view_parameters_schema(is_master: bool) -> vol.Schema:
    """Return schema for view parameters."""
    if is_master:
        return VIEW_PARAMETERS_SCHEMA
    return vol.Schema(
        {
            vol.Optional(
                CONF_VIEW_PARAMETERS_INCLUDE_MASTER, default=False
            ): BooleanSelector()
        }
    ).extend(VIEW_PARAMETERS_SCHEMA.schema)


def restore_predefined_view_parameters(
    parameters: list[dict[str, Any]], saved: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Return the parameters with any missing predefined ones added.

    The saved value is used where there is one.
    """
    names = {slugify(parameter["name"]) for parameter in parameters}
    saved_by_name = {slugify(parameter["name"]): parameter for parameter in saved}
    missing = [
        saved_by_name.get(name, predefined)
        for predefined in PREDEFINED_VIEW_PARAMETERS
        if (name := slugify(predefined["name"])) not in names
    ]
    return missing + parameters


def wrap_view_parameters(
    hass: HomeAssistant, parameters: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Return stored view parameters with the values as the choose selector needs them.

    The frontend can't tell which choice a plain list or object belongs to.
    """
    wrapped = []
    for parameter in parameters:
        value = parameter[CONF_VIEW_PARAMETER_VALUE]
        if isinstance(value, str):
            choice = (
                VIEW_PARAMETER_ENTITY if hass.states.get(value) else VIEW_PARAMETER_TEXT
            )
        elif isinstance(value, bool):
            choice = VIEW_PARAMETER_SWITCH
        elif isinstance(value, list) and all(isinstance(item, str) for item in value):
            choice = VIEW_PARAMETER_LIST
        else:
            choice = VIEW_PARAMETER_PAIRS
        wrapped.append(
            parameter
            | {CONF_VIEW_PARAMETER_VALUE: {"active_choice": choice, choice: value}}
        )
    return wrapped


def unwrap_view_parameters(parameters: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Return submitted view parameters with plain values."""
    unwrapped = []
    for parameter in parameters:
        value = parameter[CONF_VIEW_PARAMETER_VALUE]
        # The selector only accepts an object value if it has an active choice
        if isinstance(value, dict):
            value = value[value["active_choice"]]
        unwrapped.append(parameter | {CONF_VIEW_PARAMETER_VALUE: value})
    return unwrapped


def get_menu_options_schema(is_master: bool) -> vol.Schema:
    """Return schema for menu options."""
    if is_master:
        return MENU_ITEMS_SCHEMA
    return vol.Schema(
        {vol.Optional(CONF_MENU_INCLUDE_MASTER, default=False): BooleanSelector()}
    ).extend(MENU_ITEMS_SCHEMA.schema)


def get_attract_options_schema(is_master: bool) -> vol.Schema:
    """Return schema for attract mode."""

    def number(minimum: int, maximum: int, unit: str | None = None) -> NumberSelector:
        config = NumberSelectorConfig(
            min=minimum, max=maximum, step=1, mode=NumberSelectorMode.BOX
        )
        if unit:
            config["unit_of_measurement"] = unit
        return NumberSelector(config)

    include_master = (
        {}
        if is_master
        else {vol.Optional(CONF_ATTRACT_INCLUDE_MASTER): BooleanSelector()}
    )
    return vol.Schema(
        {
            vol.Optional(CONF_ATTRACT_ENABLED): BooleanSelector(),
            vol.Optional(CONF_ATTRACT_IDLE_MINUTES): number(1, 1440, "min"),
            vol.Optional(CONF_ATTRACT_SCREENS): number(1, 50),
            vol.Optional(CONF_ATTRACT_SCREEN_SECONDS): number(5, 3600, "s"),
            vol.Optional(CONF_ATTRACT_START_TIME): TimeSelector(),
            vol.Optional(CONF_ATTRACT_END_TIME): TimeSelector(),
            vol.Optional(CONF_ATTRACT_SPEAK): BooleanSelector(),
            **include_master,
            vol.Optional(CONF_ATTRACT_ITEMS): ObjectSelector(
                ObjectSelectorConfig(
                    multiple=True,
                    label_field="name",
                    translation_key="attract_items_selector",
                    fields={
                        "name": {"required": True, "selector": {"text": {}}},
                        "action": {"selector": {"action": {}}},
                    },
                )
            ),
        }
    )


def get_developer_options_schema(
    hass: HomeAssistant, config_entry: VAConfigEntry | None
) -> vol.Schema:
    """Return schema for dashboard options."""
    return vol.Schema(
        {
            vol.Optional(CONF_DEVELOPER_DEVICE): SelectSelector(
                SelectSelectorConfig(
                    options=get_display_devices(hass, config_entry),
                    mode=SelectSelectorMode.DROPDOWN,
                )
            ),
            vol.Optional(CONF_DEVELOPER_MIMIC_DEVICE): EntitySelector(
                EntitySelectorConfig(integration=DOMAIN, domain=Platform.SENSOR)
            ),
        }
    )


def get_suggested_option_values(config: VAConfigEntry) -> dict[str, Any]:
    """Get suggested values for the config entry."""
    if config.data[CONF_TYPE] == VAType.MASTER_CONFIG:
        option_values = DEFAULT_VALUES.copy()
        for option in DEFAULT_VALUES:
            if config.options.get(option) is not None:
                option_values[option] = config.options.get(option)
        return option_values
    return config.options


class ViewAssistConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle a config flow for View Assist."""

    VERSION = 1
    MINOR_VERSION = 8

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        """Get the options flow for this handler.

        Remove this method and the ExampleOptionsFlowHandler class
        if you do not want any options for your integration.
        """
        return ViewAssistOptionsFlowHandler()

    def __init__(self) -> None:
        """Initialise."""
        super().__init__()
        self.type = None

    async def async_step_user(self, user_input=None):
        """Handle the initial step."""
        if user_input is not None:
            self.type = user_input[CONF_TYPE]
            return await self.async_step_options()

        # Show the initial form to select the type with descriptive text
        if get_master_config_entry(self.hass):
            return self.async_show_form(
                step_id="user",
                last_step=False,
                data_schema=vol.Schema(
                    {
                        vol.Required(CONF_TYPE, default=DEFAULT_TYPE): SelectSelector(
                            SelectSelectorConfig(
                                translation_key="type_selector",
                                options=[
                                    e.value for e in VAType if e != VAType.MASTER_CONFIG
                                ],
                                mode=SelectSelectorMode.DROPDOWN,
                            )
                        ),
                    }
                ),
            )

        return await self.async_step_companion_app()

    async def async_step_integration_discovery(self, discovery_info=None):
        """Handle the master config integration discovery step.

        This is called from init.py if no master config instance exists
        """
        if discovery_info.get(CONF_NAME) != VAType.MASTER_CONFIG:
            return self.async_abort(reason="wrong integration")

        await self.async_set_unique_id(f"{DOMAIN}_{VAType.MASTER_CONFIG}")
        self._abort_if_unique_id_configured()

        self.context.update({"title_placeholders": {"name": "Master Configuration"}})
        return await self.async_step_companion_app()

    async def async_step_options(self, user_input=None):
        """Handle the options step."""
        if user_input is not None:
            # Auto populate config parameters if VACA device
            if self.type == VAType.VACA:
                device_id = user_input.pop(CONF_DEVICE)
                user_input = user_input | get_vaca_config(self.hass, device_id)

            # Include the type in the data to save in the config entry
            user_input[CONF_TYPE] = self.type

            return self.async_create_entry(
                title=user_input.get(CONF_NAME, DEFAULT_NAME), data=user_input
            )

        # Define the schema based on the selected type
        if self.type == VAType.VACA:
            # Special simple VACA setup
            data_schema = vol.Schema(
                {
                    vol.Required(CONF_NAME): str,
                    vol.Required(CONF_DEVICE): DeviceSelector(
                        DeviceSelectorConfig(
                            integration=VACA_DOMAIN,
                        )
                    ),
                }
            )
        elif self.type == VAType.VIEW_AUDIO:
            data_schema = BASE_DEVICE_SCHEMA.extend(
                {
                    vol.Optional(
                        CONF_ORIENTATION_SENSOR, default=vol.UNDEFINED
                    ): EntitySelector(EntitySelectorConfig(domain=SENSOR_DOMAIN)),
                    vol.Required(CONF_DISPLAY_DEVICE): SelectSelector(
                        SelectSelectorConfig(
                            options=get_display_devices(self.hass),
                            mode=SelectSelectorMode.DROPDOWN,
                        )
                    ),
                }
            )
        else:  # audio_only
            data_schema = BASE_DEVICE_SCHEMA

        # Show the form for the selected type
        return self.async_show_form(step_id="options", data_schema=data_schema)

    @callback
    def _async_create_master_entry(self):
        """Finish the setup, with a link to the settings panel."""
        # It can have been added while this window was open
        if get_master_config_entry(self.hass):
            return self.async_abort(reason="already_configured")
        return self.async_create_entry(
            title="Master Configuration",
            data={"type": VAType.MASTER_CONFIG},
            description="master_config",
            description_placeholders={
                "banner_url": BANNER_URL,
                "settings_url": f"/{SETTINGS_PANEL_URL}",
                # Tags are not allowed in the translations
                "box_start": '<ha-alert alert-type="info"><big>',
                "box_end": "</big></ha-alert>",
            },
        )

    async def async_step_companion_app(self, user_input=None):
        """Welcome the user and offer to install the companion app integration."""
        # These import this module
        from .core.javascript import async_register_js_path  # noqa: PLC0415
        from .core.onboarding import (  # noqa: PLC0415
            async_has_vaca,
            async_install_vaca,
            can_install_vaca,
        )

        # The banner is shown before View Assist is set up
        await async_register_js_path(self.hass)
        if await async_has_vaca(self.hass):
            if user_input is not None:
                return self._async_create_master_entry()
            return await self.async_step_companion_app_installed()
        if not can_install_vaca(self.hass):
            return await self.async_step_companion_app_manual()

        errors: dict[str, str] = {}
        install = True
        if user_input is not None:
            install = user_input["install_companion_app"]
            if not install or await async_install_vaca(self.hass):
                return self._async_create_master_entry()
            errors["base"] = "companion_app_install_failed"

        return self.async_show_form(
            step_id="companion_app",
            errors=errors,
            data_schema=vol.Schema(
                {
                    vol.Required(
                        "install_companion_app", default=install
                    ): BooleanSelector(),
                }
            ),
            description_placeholders={
                "banner_url": BANNER_URL,
                "box_start": '<ha-alert alert-type="info">',
                "box_end": "</ha-alert>",
            },
            last_step=False,
        )

    async def async_step_companion_app_installed(self, user_input=None):
        """Welcome the user if the companion app integration is installed."""
        if user_input is not None:
            return self._async_create_master_entry()
        return self.async_show_form(
            step_id="companion_app_installed",
            data_schema=vol.Schema(
                {
                    # Only shows the state, so it cannot be changed
                    vol.Optional(
                        "install_companion_app", default=True
                    ): BooleanSelector(BooleanSelectorConfig(read_only=True)),
                }
            ),
            description_placeholders={
                "banner_url": BANNER_URL,
                "box_start": '<ha-alert alert-type="success">',
                "box_end": "</ha-alert>",
            },
            last_step=False,
        )

    async def async_step_companion_app_manual(self, user_input=None):
        """Explain the companion app if it cannot be installed from here."""
        if user_input is not None:
            return self._async_create_master_entry()
        return self.async_show_form(
            step_id="companion_app_manual",
            data_schema=vol.Schema({}),
            description_placeholders={
                "banner_url": BANNER_URL,
                "box_start": '<ha-alert alert-type="warning">',
                "box_end": "</ha-alert>",
            },
            last_step=False,
        )


class ViewAssistOptionsFlowHandler(OptionsFlow):
    """Handles the options flow.

    Here we use an initial menu to select different options forms,
    and show how to use api data to populate a selector.
    """

    async def async_step_init(self, user_input=None):
        """Handle options flow."""

        # Display an options menu if display device
        # Display reconfigure form if audio only

        # Also need to be in strings.json and translation files.
        self.va_type = self.config_entry.data[CONF_TYPE]  # pylint: disable=attribute-defined-outside-init

        if self.va_type in DISPLAY_DEVICE_TYPES:
            return self.async_show_menu(
                step_id="init",
                menu_options=[
                    "main_config",
                    "dashboard_options",
                    "default_options",
                ],
            )
        if self.va_type == VAType.MASTER_CONFIG:
            return self.async_show_menu(
                step_id="init",
                menu_options=[
                    "integration_options",
                    "dashboard_options",
                    "default_options",
                    "developer_options",
                ],
            )

        return await self.async_step_main_config()

    async def async_step_main_config(self, user_input=None):
        """Handle main config flow."""

        if user_input is not None:
            # This is just updating the core config so update config_entry.data
            user_input[CONF_TYPE] = self.va_type
            self.hass.config_entries.async_update_entry(
                self.config_entry,
                data=user_input,
                title=user_input[CONF_NAME],
            )
            return self.async_create_entry(data=None)

        data_schema = self.add_suggested_values_to_schema(
            get_core_config_schema(
                self.hass,
                self.va_type,
                self.config_entry.data.get(CONF_DISPLAY_DEVICE),
            ),
            self.config_entry.data,
        )

        # Show the form for the selected type
        return self.async_show_form(
            step_id="main_config",
            data_schema=data_schema,
            description_placeholders={"name": self.config_entry.title},
        )

    async def async_step_dashboard_options(self, user_input=None):
        """Handle dashboard options flow."""
        suggested = get_suggested_option_values(self.config_entry)
        display_settings = suggested.get(CONF_DISPLAY_SETTINGS, {})
        is_master = self.config_entry.data[CONF_TYPE] == VAType.MASTER_CONFIG
        saved_parameters = self.config_entry.options.get(CONF_VIEW_PARAMETERS, [])
        if is_master:
            saved_parameters = restore_predefined_view_parameters(saved_parameters, [])
        data_schema = self.add_suggested_values_to_schema(
            await get_dashboard_options_schema(self.hass, self.config_entry),
            suggested
            | {
                CONF_VIEWS: {
                    key: suggested[key] for key in VIEW_CARDS if key in suggested
                },
                CONF_CARD_MENU: self.config_entry.options,
                CONF_VIEW_PARAMETER_SETTINGS: self.config_entry.options
                | {
                    CONF_VIEW_PARAMETERS: wrap_view_parameters(
                        self.hass, saved_parameters
                    )
                },
            }
            | {
                name: {
                    key: display_settings[key]
                    for key in keys
                    if key in display_settings
                }
                for name, keys in DISPLAY_SETTINGS_SECTIONS.items()
            },
        )

        if user_input is not None:
            # These options are stored flat; the sections are only for the UI
            user_input = dict(user_input)
            for name in (CONF_VIEWS, CONF_CARD_MENU, CONF_VIEW_PARAMETER_SETTINGS):
                user_input |= user_input.pop(name, {})
            parameters = unwrap_view_parameters(
                user_input.pop(CONF_VIEW_PARAMETERS, [])
            )
            if is_master:
                # Unedited ones are not stored, so they follow changes to the defaults
                parameters = [
                    parameter
                    for parameter in restore_predefined_view_parameters(
                        parameters, saved_parameters
                    )
                    if parameter not in PREDEFINED_VIEW_PARAMETERS
                ]
            if parameters:
                user_input[CONF_VIEW_PARAMETERS] = parameters
            display_settings = dict(user_input.get(CONF_DISPLAY_SETTINGS, {}))
            for name in DISPLAY_SETTINGS_SECTIONS:
                display_settings |= user_input.pop(name, {})
            user_input[CONF_DISPLAY_SETTINGS] = display_settings
            options = self.config_entry.options | user_input
            for o in (
                *data_schema.schema,
                *VIEW_CARDS,
                CONF_MENU,
                CONF_VIEW_PARAMETERS,
            ):
                if o not in user_input:
                    options.pop(o, None)
            return self.async_create_entry(data=options)

        # Show the form
        return self.async_show_form(
            step_id="dashboard_options",
            data_schema=data_schema,
            description_placeholders={
                "name": self.config_entry.title,
                "description": MASTER_FORM_DESCRIPTION
                if self.config_entry.data[CONF_TYPE] == VAType.MASTER_CONFIG
                else DEVICE_FORM_DESCRIPTION,
            },
        )

    async def async_step_default_options(self, user_input=None):
        """Handle default options flow."""

        data_schema = self.add_suggested_values_to_schema(
            DEFAULT_OPTIONS_SCHEMA, get_suggested_option_values(self.config_entry)
        )

        if user_input is not None:
            # This is just updating the core config so update config_entry.data
            options = self.config_entry.options | user_input
            for o in data_schema.schema:
                if o not in user_input:
                    options.pop(o, None)
            return self.async_create_entry(data=options)

        # Show the form
        return self.async_show_form(
            step_id="default_options",
            data_schema=data_schema,
            description_placeholders={
                "name": self.config_entry.title,
                "description": MASTER_FORM_DESCRIPTION
                if self.config_entry.data[CONF_TYPE] == VAType.MASTER_CONFIG
                else DEVICE_FORM_DESCRIPTION,
            },
        )

    async def async_step_integration_options(self, user_input=None):
        """Handle integration options flow."""

        data_schema = self.add_suggested_values_to_schema(
            INTEGRATION_OPTIONS_SCHEMA,
            {
                CONF_ENABLE_UPDATES: self.config_entry.options.get(CONF_ENABLE_UPDATES),
                CONF_EXPERIMENTAL_OPTIONS: get_suggested_option_values(
                    self.config_entry
                ),
            },
        )

        if user_input is not None:
            # Experimental options are stored flat; the section is only for the UI
            user_input = dict(user_input)
            experimental = user_input.pop(CONF_EXPERIMENTAL_OPTIONS, {})
            options = self.config_entry.options | user_input | experimental
            for o in (
                *INTEGRATION_OPTIONS_SCHEMA.schema,
                *EXPERIMENTAL_OPTIONS_SCHEMA.schema,
            ):
                if o not in user_input and o not in experimental:
                    options.pop(o, None)
            return self.async_create_entry(data=options)

        # Show the form
        return self.async_show_form(
            step_id="integration_options",
            data_schema=data_schema,
            description_placeholders={"name": self.config_entry.title},
        )

    async def async_step_developer_options(self, user_input=None):
        """Handle default options flow."""

        data_schema = self.add_suggested_values_to_schema(
            get_developer_options_schema(self.hass, self.config_entry),
            get_suggested_option_values(self.config_entry),
        )

        if user_input is not None:
            # This is just updating the core config so update config_entry.data
            options = self.config_entry.options | user_input
            for o in data_schema.schema:
                if o not in user_input:
                    options.pop(o, None)
            return self.async_create_entry(data=options)

        # Show the form
        return self.async_show_form(
            step_id="developer_options",
            data_schema=data_schema,
            description_placeholders={"name": self.config_entry.title},
        )
