"""Side panel for editing the master and satellite settings, and the plugins."""

import logging
from collections.abc import Callable, Mapping
from dataclasses import dataclass, replace
from enum import StrEnum
from pathlib import Path
from typing import Any

import voluptuous as vol
from aiohttp import ClientError
from homeassistant.components import frontend, panel_custom
from homeassistant.components.websocket_api import (
    ActiveConnection,
    async_register_command,
    async_response,
    require_admin,
    websocket_command,
)
from homeassistant.const import CONF_NAME, CONF_TYPE, STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import section
from homeassistant.exceptions import ServiceValidationError, TemplateError
from homeassistant.helpers.intent import IntentResponseType
from homeassistant.helpers.json import json_dumps
from homeassistant.helpers.selector import Selector
from homeassistant.util import slugify
from homeassistant.util.yaml import dump

from ..assets import AssetsManager  # noqa: TID252
from ..config_flow import (  # noqa: TID252
    DEFAULT_OPTIONS_SCHEMA,
    INTEGRATION_OPTIONS_SCHEMA,
    get_core_config_schema,
    get_dashboard_options_schema,
    get_developer_options_schema,
    get_tap_action_selector,
)
from ..const import (  # noqa: TID252
    CONF_ATTRACT_SETTINGS,
    CONF_BACKGROUND_SETTINGS,
    CONF_CARD_MENU,
    CONF_DEVICE_STYLE,
    CONF_DISABLED_INTENTS,
    CONF_DISPLAY_DEVICE,
    CONF_DISPLAY_SETTINGS,
    CONF_INTENT_VARIABLES,
    CONF_LEGACY_MENU,
    CONF_MENU_STATUS_SETTINGS,
    CONF_MIC_DEVICE,
    CONF_TAP_ACTIONS,
    CONF_VIEW_PARAMETER_SETTINGS,
    CONF_VIEW_PARAMETERS,
    CONF_VIEW_PARAMETERS_INCLUDE_MASTER,
    CONF_VIEWS,
    DEFAULT_VALUES,
    DOMAIN,
    PREDEFINED_INTENT_VARIABLES,
    PREDEFINED_VIEW_PARAMETERS,
    SETTINGS_PANEL_FILENAME,
    SETTINGS_PANEL_URL,
    SETTINGS_PANEL_VERSION,
    VADeviceStyle,
)
from ..devices.attract import AttractManager  # noqa: TID252
from ..helpers import get_integration_entries, get_master_config_entry  # noqa: TID252
from ..typed import DISPLAY_DEVICE_TYPES, VAConfigEntry, VAType  # noqa: TID252
from .intents import IntentFeature, IntentsManager
from .javascript import JS_URL
from .onboarding import async_setup_onboarding
from .plugin_credit import async_get_logo, find_source
from .plugin_data import async_get_data
from .plugin_entries import find_lists, pick_entry
from .plugin_keys import describe_selector, describe_setting, get_plugin_keys
from .plugin_pictures import use_downloaded_pictures
from .plugin_setup import (
    async_get_dashboard_view,
    async_load_plugins,
    async_remove_view,
    async_update_words,
)
from .plugin_store import (
    async_describe_store,
    async_download_plugin,
    async_get_screenshot,
    async_get_store,
    get_installed_details,
    install_plugin,
    read_screenshot,
)
from .plugin_thumbnails import (
    MAX_PAGE_SIZE,
    async_create_page,
    copy_thumbnail,
    save_page,
)
from .plugin_words import (
    GROUP,
    WORDS_SCHEMA,
    async_get_details,
    async_look_up,
    async_look_up_missing,
)
from .plugins import (
    CATEGORIES,
    COMPARISONS,
    OWN_DIR,
    PLUGIN_LOCK,
    SOURCE_ERRORS,
    PluginEditError,
    ViewAssistPlugin,
    apply_draft,
    async_get_plugin_data,
    async_get_word_values,
    async_render_plugin,
    check_new_name,
    copy_plugin,
    create_empty_plugin,
    delete_plugin,
    get_plugins_root,
    get_view_data,
    read_voice,
    render_reply,
    restore_plugin,
    save_new_plugin,
    save_plugin,
)
from .satellite_status import (
    async_register_status_commands,
    detect_device_style,
    get_satellite_status,
)
from .timers import TimerManager

_LOGGER = logging.getLogger(__name__)

# Home Assistant has intents of its own for these, which View Assist does not replace
BUILT_IN_FEATURES = ("list", "person_locate", "weather")
PANEL_COMPONENT = "view-assist-settings-panel"

# The preview follows typing, so it asks a website less often than a plugin may
MAX_FOUND_WORDS = 10
PREVIEW_KEEP_SECONDS = 60
PLUGIN_DRAFT = {
    vol.Required("name"): str,
    vol.Optional("settings", default=dict): {str: object},
    vol.Optional("word_choices"): dict,
    vol.Optional("content", default=dict): {
        vol.Optional("view"): str,
        vol.Optional("show_header"): bool,
        vol.Optional("full_screen"): bool,
        vol.Optional("needs_screen"): bool,
        vol.Optional("url"): str,
        vol.Optional("keep_seconds"): object,
        vol.Optional("entity"): str,
        vol.Optional("pick"): dict,
        vol.Optional("credit"): dict,
        vol.Optional("layout"): vol.Any(None, dict),
        vol.Optional("integration"): str,
        vol.Optional("action"): vol.Any(None, dict),
        vol.Optional("words"): dict,
        vol.Optional("requirements"): list,
        vol.Optional("own_view"): str,
        vol.Optional("template"): str,
        vol.Optional("author"): str,
        vol.Optional("version"): str,
        vol.Optional("category"): str,
        vol.Optional("voice"): {
            str: {
                vol.Required("name"): str,
                vol.Required("description"): str,
                vol.Required("title"): str,
                vol.Optional("credit", default=""): str,
                vol.Required("sentences"): [str],
                vol.Required("reply"): str,
                vol.Required("error"): str,
                vol.Optional("no_display", default=""): str,
                vol.Optional("on_screen", default=None): vol.Any(None, str),
                vol.Optional("answers", default=list): [
                    {
                        vol.Required("field"): str,
                        vol.Required("compare"): str,
                        vol.Required("value"): str,
                        vol.Required("reply"): str,
                    }
                ],
                vol.Optional("words", default=dict): {
                    str: [{vol.Required("in"): str, vol.Required("out"): str}]
                },
            }
        },
    },
}

# Form sections whose values are stored somewhere other than under the section name
SECTION_STORAGE = {
    CONF_VIEWS: None,
    CONF_MENU_STATUS_SETTINGS: CONF_DISPLAY_SETTINGS,
    CONF_LEGACY_MENU: CONF_DISPLAY_SETTINGS,
    CONF_CARD_MENU: None,
}
# View parameters are shown as variables, on a tab of their own
HIDDEN_SECTIONS = (CONF_VIEW_PARAMETER_SETTINGS,)
SECTION_TABS = {
    CONF_VIEWS: "views",
    CONF_BACKGROUND_SETTINGS: "background",
    CONF_MENU_STATUS_SETTINGS: "menu",
    CONF_LEGACY_MENU: "menu",
    CONF_CARD_MENU: "menu",
    CONF_DISPLAY_SETTINGS: "display",
    CONF_TAP_ACTIONS: "tap_actions",
    CONF_ATTRACT_SETTINGS: "attract",
}

# Variables are lists of a name and a value, by intent. The views share a single list
VIEWS_GROUP = ""
VARIABLES_SCHEMA = vol.Schema(
    {
        str: [
            vol.Schema(
                {
                    vol.Required("name"): vol.All(str, vol.Strip, vol.Length(min=1)),
                    vol.Required("value"): vol.Any(bool, str, int, float, list, dict),
                },
                extra=vol.REMOVE_EXTRA,
            )
        ]
    }
)
type Variables = dict[str, list[dict[str, Any]]]


class DevicePreview(StrEnum):
    """What the panel shows as the picture of a satellite."""

    MIRROR = "mirror"
    VOICE = "voice"


class InvalidSettingError(Exception):
    """Raised when a submitted setting is not valid."""


@dataclass
class SettingField:
    """A single setting shown in the panel."""

    tab: str
    key: str
    storage: str | None
    translation: str
    validator: Any
    required: bool = False
    is_core: bool = False

    @property
    def id(self) -> str:
        """Return the id of the field, unique within its config entry."""
        if self.is_core:
            return f"core.{self.key}"
        return f"{self.storage}.{self.key}" if self.storage else self.key

    @property
    def selector(self) -> dict[str, Any]:
        """Return the frontend selector for the field."""
        if isinstance(self.validator, Selector):
            return self.validator.serialize()["selector"]
        if self.validator is int:
            return {"number": {"mode": "box", "min": 0}}
        return {"text": {}}

    @property
    def is_secret(self) -> bool:
        """Return if the value must not be sent to the browser."""
        return (self.selector.get("text") or {}).get("type") == "password"

    def read(self, values: Mapping[str, Any]) -> Any:
        """Return the stored value from config entry data or options."""
        if self.storage:
            values = values.get(self.storage) or {}
        return values.get(self.key)

    def write(self, values: dict[str, Any], value: Any) -> None:
        """Store the value, or remove the setting if it is None."""
        if self.storage:
            values[self.storage] = dict(values.get(self.storage) or {})
            values = values[self.storage]
        if value is None:
            values.pop(self.key, None)
        else:
            values[self.key] = value


def _is_master(entry: VAConfigEntry) -> bool:
    """Return if the entry is the master config."""
    return entry.data[CONF_TYPE] == VAType.MASTER_CONFIG


def _get_entries(hass: HomeAssistant) -> list[VAConfigEntry]:
    """Return the master entry followed by the satellites by name."""
    master = get_master_config_entry(hass)
    devices = sorted(
        get_integration_entries(hass, [e for e in VAType if e != VAType.MASTER_CONFIG]),
        key=lambda entry: entry.title.casefold(),
    )
    return [master, *devices] if master else devices


def _get_preview(hass: HomeAssistant, entry: VAConfigEntry) -> DevicePreview | None:
    """Return the kind of picture to show for a config entry."""
    if _is_master(entry):
        return None
    if entry.data[CONF_TYPE] == VAType.AUDIO_ONLY:
        return DevicePreview.VOICE
    return DevicePreview.MIRROR


def _get_schema_fields(
    schema: vol.Schema, tab: str, translation: str, is_core: bool = False
) -> list[SettingField]:
    """Return the fields of a config flow schema."""
    fields = []
    for marker, validator in schema.schema.items():
        key = str(marker)
        if key in HIDDEN_SECTIONS:
            continue
        if isinstance(validator, section):
            storage = SECTION_STORAGE.get(key, key) if tab == "views" else None
            fields.extend(
                SettingField(
                    SECTION_TABS.get(key, tab),
                    str(sub_marker),
                    storage,
                    f"{translation}.sections.{key}",
                    sub_validator,
                )
                for sub_marker, sub_validator in validator.schema.schema.items()
            )
            continue
        fields.append(
            SettingField(
                tab,
                key,
                None,
                translation,
                validator,
                isinstance(marker, vol.Required),
                is_core,
            )
        )
    return fields


async def _get_fields(hass: HomeAssistant, entry: VAConfigEntry) -> list[SettingField]:
    """Return all fields for a config entry, in display order."""
    is_master = _is_master(entry)
    fields: list[SettingField] = []

    if not is_master:
        fields += _get_schema_fields(
            get_core_config_schema(
                hass, entry.data[CONF_TYPE], entry.data.get(CONF_DISPLAY_DEVICE)
            ),
            "device",
            "main_config",
            is_core=True,
        )
        if entry.data[CONF_TYPE] == VAType.AUDIO_ONLY:
            return fields

    fields += _get_schema_fields(
        await get_dashboard_options_schema(hass, entry), "views", "dashboard_options"
    )
    fields += _get_schema_fields(DEFAULT_OPTIONS_SCHEMA, "defaults", "default_options")
    if is_master:
        fields += _get_schema_fields(
            INTEGRATION_OPTIONS_SCHEMA, "integration", "integration_options"
        )
        fields += _get_schema_fields(
            get_developer_options_schema(hass, entry), "developer", "developer_options"
        )
    return fields


def _is_set(value: Any) -> bool:
    """Return if a satellite value overrides the master, as set_runtime_data_for_config does."""
    return value is not None and value not in ({}, [])


def _describe_field(
    field: SettingField, entry: VAConfigEntry, master: VAConfigEntry | None
) -> dict[str, Any]:
    """Return the field and its current value for the panel."""
    result = {
        "id": field.id,
        "tab": field.tab,
        "key": field.key,
        "translation": field.translation,
        "required": field.required,
        "core": field.is_core,
        "secret": field.is_secret,
    }

    if field.is_core:
        value = field.read(entry.data)
        if field.key == CONF_DEVICE_STYLE and value is None:
            value = VADeviceStyle.AUTO
        return result | {
            "selector": field.selector,
            "value": value,
            "inherited": None,
            "own": False,
        }

    default = field.read(DEFAULT_VALUES)
    value = field.read(entry.options)
    if _is_master(entry):
        inherited = default
        own = value is not None and value != default
    else:
        inherited = field.read(master.options) if master else None
        if inherited is None:
            inherited = default
        own = _is_set(value)
    effective = value if own else inherited

    if field.storage == CONF_TAP_ACTIONS:
        field.validator = get_tap_action_selector(effective)

    if field.is_secret:
        return result | {
            "selector": field.selector,
            "value": None,
            "inherited": None,
            "own": own,
            "has_value": bool(effective),
        }
    return result | {
        "selector": field.selector,
        "value": effective,
        "inherited": inherited,
        "own": own,
    }


def _validate(field: SettingField, value: Any) -> Any:
    """Return the validated value, or None if the setting is to be removed."""
    if value is None or value == "":
        if field.required:
            raise InvalidSettingError(field.id)
        return None
    try:
        return vol.Schema(field.validator)(value)
    except vol.Invalid as ex:
        raise InvalidSettingError(field.id) from ex


def _get_variable_ids(entry: VAConfigEntry) -> list[str]:
    """Return the settings of a config entry that hold variables."""
    if entry.data[CONF_TYPE] == VAType.AUDIO_ONLY:
        return [CONF_INTENT_VARIABLES]
    return [CONF_INTENT_VARIABLES, CONF_VIEW_PARAMETERS]


def _read_variables(options: Mapping[str, Any], setting: str) -> Variables:
    """Return the stored variables by group."""
    stored = options.get(setting) or {}
    return {VIEWS_GROUP: stored} if isinstance(stored, list) else stored


def _get_predefined_variables(setting: str) -> Variables:
    """Return the variables that are always there."""
    if setting == CONF_VIEW_PARAMETERS:
        return {VIEWS_GROUP: PREDEFINED_VIEW_PARAMETERS}
    return PREDEFINED_INTENT_VARIABLES


def _get_inherited_variables(
    setting: str, entry: VAConfigEntry, master: VAConfigEntry | None
) -> Variables:
    """Return the variables that apply where the config entry has none of its own."""
    predefined = _get_predefined_variables(setting)
    if _is_master(entry) or master is None:
        return predefined
    from_master = _read_variables(master.options, setting)
    if (
        setting == CONF_VIEW_PARAMETERS
        and entry.options.get(CONF_VIEW_PARAMETERS)
        and not entry.options.get(CONF_VIEW_PARAMETERS_INCLUDE_MASTER)
    ):
        # As in _build_view_parameters, only the predefined ones are used then
        names = {slugify(item["name"]) for item in PREDEFINED_VIEW_PARAMETERS}
        from_master = {
            group: [item for item in items if slugify(item["name"]) in names]
            for group, items in from_master.items()
        }
    return {
        group: list(
            {
                slugify(item["name"]): item
                for item in (*predefined.get(group, []), *from_master.get(group, []))
            }.values()
        )
        for group in {**predefined, **from_master}
    }


def _describe_variables(
    setting: str,
    entry: VAConfigEntry,
    master: VAConfigEntry | None,
    features: list[IntentFeature],
) -> dict[str, Any]:
    """Return variables for the panel, as one field."""

    def add_keys(variables: Variables) -> Variables:
        return {
            group: [item | {"key": slugify(item["name"])} for item in items]
            for group, items in variables.items()
            if items
        }

    own = add_keys(_read_variables(entry.options, setting))
    return {
        "id": setting,
        "tab": setting,
        "variables": True,
        "groups": [{"key": item.key, "name": item.name} for item in features]
        if setting == CONF_INTENT_VARIABLES
        else None,
        "value": own,
        "inherited": add_keys(_get_inherited_variables(setting, entry, master)),
        "own": bool(own),
    }


def _write_variables(
    setting: str,
    entry: VAConfigEntry,
    options: dict[str, Any],
    value: Any,
    intent_keys: set[str],
) -> None:
    """Validate the variables and store them in the options."""
    try:
        variables: Variables = VARIABLES_SCHEMA(value or {})
    except vol.Invalid as ex:
        raise InvalidSettingError(setting) from ex

    stored = _read_variables(options, setting)
    groups = (
        {VIEWS_GROUP} if setting == CONF_VIEW_PARAMETERS else intent_keys | set(stored)
    )
    if not set(variables) <= groups:
        raise InvalidSettingError(setting)
    for items in variables.values():
        if len({slugify(item["name"]) for item in items}) < len(items):
            raise InvalidSettingError(setting)

    if _is_master(entry):
        # Unedited ones are not stored, so they follow changes to the defaults
        predefined = _get_predefined_variables(setting)
        variables = {
            group: [item for item in items if item not in predefined.get(group, [])]
            for group, items in variables.items()
        }
    variables = {group: items for group, items in variables.items() if items}

    if not variables:
        options.pop(setting, None)
    elif setting == CONF_VIEW_PARAMETERS:
        options[setting] = variables[VIEWS_GROUP]
    else:
        options[setting] = variables
    if setting == CONF_VIEW_PARAMETERS and not _is_master(entry):
        if not variables:
            options.pop(CONF_VIEW_PARAMETERS_INCLUDE_MASTER, None)
        elif not stored:
            # A satellite changes single variables and keeps following the master
            options[CONF_VIEW_PARAMETERS_INCLUDE_MASTER] = True


async def _apply_changes(
    hass: HomeAssistant,
    entry: VAConfigEntry,
    changes: dict[str, Any],
    intent_keys: set[str],
) -> Callable[[], None]:
    """Validate the changes and return a function that saves them."""
    fields = {field.id: field for field in await _get_fields(hass, entry)}
    data = dict(entry.data)
    options = dict(entry.options)

    for field_id, value in changes.items():
        if field_id in _get_variable_ids(entry):
            _write_variables(field_id, entry, options, value, intent_keys)
            continue
        if (field := fields.get(field_id)) is None:
            raise InvalidSettingError(field_id)
        field.write(data if field.is_core else options, _validate(field, value))

    def save() -> None:
        hass.config_entries.async_update_entry(
            entry,
            data=data,
            options=options,
            title=data.get(CONF_NAME, entry.title),
        )

    return save


class SettingsPanelManager:
    """Class to manage the settings side panel."""

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialise."""
        self.hass = hass
        self.config = config

    async def async_setup(self) -> bool:
        """Register the panel and its websocket commands."""
        async_register_command(self.hass, handle_get_settings)
        async_register_command(self.hass, handle_save_settings)
        async_register_command(self.hass, handle_test_attract)
        async_register_command(self.hass, handle_run_command)
        async_register_status_commands(self.hass)
        await async_setup_onboarding(self.hass)
        async_register_command(self.hass, handle_get_intents)
        async_register_command(self.hass, handle_save_intents)
        async_register_command(self.hass, handle_get_plugins)
        async_register_command(self.hass, handle_save_plugin)
        async_register_command(self.hass, handle_switch_plugin)
        async_register_command(self.hass, handle_copy_plugin)
        async_register_command(self.hass, handle_create_plugin)
        async_register_command(self.hass, handle_get_website)
        async_register_command(self.hass, handle_reset_plugin)
        async_register_command(self.hass, handle_preview_plugin)
        async_register_command(self.hass, handle_allow_plugin)
        async_register_command(self.hass, handle_check_plugin)
        async_register_command(self.hass, handle_get_view)
        async_register_command(self.hass, handle_find_word)
        async_register_command(self.hass, handle_browse_plugins)
        async_register_command(self.hass, handle_get_plugin_screenshot)
        async_register_command(self.hass, handle_save_plugin_picture)
        async_register_command(self.hass, handle_check_plugin_logo)
        async_register_command(self.hass, handle_install_plugin)
        async_register_command(self.hass, handle_uninstall_plugin)

        try:
            await panel_custom.async_register_panel(
                self.hass,
                frontend_url_path=SETTINGS_PANEL_URL,
                webcomponent_name=PANEL_COMPONENT,
                sidebar_title="View Assist Settings",
                sidebar_icon="mdi:tablet-dashboard",
                module_url=f"{JS_URL}/{SETTINGS_PANEL_FILENAME}?v={SETTINGS_PANEL_VERSION}",
                require_admin=True,
            )
        except ValueError:
            _LOGGER.debug("Settings panel already registered")
        return True

    async def async_unload(self) -> bool:
        """Remove the panel if the master config is disabled."""
        # Saving master settings reloads the entry, which must not close the open panel
        if self.config.disabled_by:
            async_remove_settings_panel(self.hass)
        return True


def async_remove_settings_panel(hass: HomeAssistant) -> None:
    """Remove the settings panel from the sidebar."""
    frontend.async_remove_panel(hass, SETTINGS_PANEL_URL, warn_if_unknown=False)


@websocket_command({vol.Required("type"): f"{DOMAIN}/settings/get"})
@require_admin
@async_response
async def handle_get_settings(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send the settings of the master and every satellite."""
    manager = IntentsManager.get(hass)
    if AssetsManager.get(hass) is None or manager is None:
        connection.send_error(msg["id"], "not_ready", "View Assist is reloading")
        return

    master = get_master_config_entry(hass)
    features = await manager.async_get_features()

    async def describe_fields(entry: VAConfigEntry) -> list[dict[str, Any]]:
        fields = [
            _describe_field(field, entry, master)
            for field in await _get_fields(hass, entry)
        ]
        # The variables come after the defaults, before what only the master has
        position = next(
            (i for i, field in enumerate(fields) if field["tab"] == "integration"),
            len(fields),
        )
        fields[position:position] = [
            _describe_variables(setting, entry, master, features)
            for setting in _get_variable_ids(entry)
        ]
        return fields

    connection.send_result(
        msg["id"],
        {
            "entries": [
                {
                    "entry_id": entry.entry_id,
                    "title": entry.title,
                    "is_master": _is_master(entry),
                    "preview": _get_preview(hass, entry),
                    "detected_style": detect_device_style(hass, entry),
                    "status": None
                    if _is_master(entry)
                    else get_satellite_status(hass, entry),
                    "fields": await describe_fields(entry),
                }
                for entry in _get_entries(hass)
            ]
        },
    )


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/settings/save",
        vol.Required("changes"): {str: {str: object}},
    }
)
@require_admin
@async_response
async def handle_save_settings(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Save changed settings, keyed by config entry id and field id."""
    manager = IntentsManager.get(hass)
    if AssetsManager.get(hass) is None or manager is None:
        connection.send_error(msg["id"], "not_ready", "View Assist is reloading")
        return

    entries = {entry.entry_id: entry for entry in _get_entries(hass)}
    intent_keys = {feature.key for feature in await manager.async_get_features()}
    saves = []
    for entry_id, changes in msg["changes"].items():
        if (entry := entries.get(entry_id)) is None:
            connection.send_error(msg["id"], "not_found", entry_id)
            return
        try:
            saves.append(await _apply_changes(hass, entry, changes, intent_keys))
        except InvalidSettingError as ex:
            connection.send_error(
                msg["id"],
                "invalid_setting",
                json_dumps({"entry_id": entry_id, "field": str(ex)}),
            )
            return

    # Nothing is saved unless every change is valid
    for save in saves:
        save()
    connection.send_result(msg["id"])


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/settings/test_attract",
        vol.Required("entry_id"): str,
        vol.Required("item"): {
            vol.Required("name"): str,
            vol.Optional("action"): vol.Any(None, list),
        },
        vol.Required("speak"): bool,
    }
)
@require_admin
@async_response
async def handle_test_attract(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Run an attract mode item on a satellite, which need not be saved yet."""
    entries = {entry.entry_id: entry for entry in _get_entries(hass)}
    entry = entries.get(msg["entry_id"])
    manager = AttractManager.get(hass, entry) if entry else None
    if manager is None or not manager.is_connected:
        connection.send_error(msg["id"], "not_connected", "Display is not connected")
        return
    worked = await manager.async_test(msg["item"], msg["speak"])
    connection.send_result(msg["id"], {"worked": worked})


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/settings/run_command",
        vol.Required("entry_id"): str,
        vol.Required("command"): vol.All(str, vol.Strip, vol.Length(min=1)),
    }
)
@require_admin
@async_response
async def handle_run_command(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Run a command as if it was said to a satellite, and send its reply."""
    entries = {entry.entry_id: entry for entry in _get_entries(hass)}
    entry = entries.get(msg["entry_id"])
    timers = TimerManager.get(hass)
    satellite = (
        hass.states.get(entry.data.get(CONF_MIC_DEVICE) or "") if entry else None
    )
    if timers is None or satellite is None or satellite.state == STATE_UNAVAILABLE:
        connection.send_error(msg["id"], "not_connected", "Satellite is not connected")
        return
    try:
        response = await timers.async_run_command(entry, msg["command"])
    except ServiceValidationError as ex:
        connection.send_error(msg["id"], "not_connected", str(ex))
        return
    connection.send_result(
        msg["id"],
        {
            "worked": response is not None
            and response.response_type != IntentResponseType.ERROR,
            "reply": response.speech.get("plain", {}).get("speech", "")
            if response
            else "",
        },
    )


@websocket_command({vol.Required("type"): f"{DOMAIN}/intents/get"})
@require_admin
@async_response
async def handle_get_intents(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send the intents that can be turned on or off."""
    master = get_master_config_entry(hass)
    manager = IntentsManager.get(hass)
    if AssetsManager.get(hass) is None or master is None or manager is None:
        connection.send_error(msg["id"], "not_ready", "View Assist is reloading")
        return
    disabled = master.options.get(CONF_DISABLED_INTENTS, [])
    experimental = master.runtime_data.experimental
    connection.send_result(
        msg["id"],
        {
            "intents": [
                {
                    "key": feature.key,
                    "name": feature.name,
                    "example": feature.example,
                    "enabled": feature.key not in disabled,
                    "has_built_in": feature.key in BUILT_IN_FEATURES
                    or any(name.startswith("Hass") for name in feature.intents),
                }
                for feature in await manager.async_get_features()
            ],
            "is_voice_on": bool(
                experimental.enable_intent_overrides
                and experimental.install_custom_sentences
            ),
        },
    )


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/intents/save",
        vol.Required("disabled"): [str],
    }
)
@require_admin
@async_response
async def handle_save_intents(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Save which intents are off. View Assist reloads to use the change."""
    master = get_master_config_entry(hass)
    manager = IntentsManager.get(hass)
    if AssetsManager.get(hass) is None or master is None or manager is None:
        connection.send_error(msg["id"], "not_ready", "View Assist is reloading")
        return
    keys = {feature.key for feature in await manager.async_get_features()}
    if unknown := set(msg["disabled"]) - keys:
        connection.send_error(msg["id"], "not_found", ", ".join(sorted(unknown)))
        return
    options = {**master.options, CONF_DISABLED_INTENTS: sorted(set(msg["disabled"]))}
    if not msg["disabled"]:
        del options[CONF_DISABLED_INTENTS]
    hass.config_entries.async_update_entry(master, options=options)
    connection.send_result(msg["id"])


async def _load_plugins(
    hass: HomeAssistant,
) -> tuple[list[ViewAssistPlugin], dict[str, str]]:
    """Load the plugins and the reasons that any were skipped."""
    return await async_load_plugins(hass)


async def _get_plugin(hass: HomeAssistant, name: str) -> ViewAssistPlugin:
    """Return a plugin by name."""
    plugins, _ = await _load_plugins(hass)
    for plugin in plugins:
        if plugin.name == name:
            return plugin
    raise PluginEditError("plugin", f"There is no plugin named {name}")


def _describe_plugin(plugin: ViewAssistPlugin) -> dict[str, Any]:
    """Return a plugin as the panel needs it."""
    settings = [
        {
            "key": key,
            **describe_setting(plugin, key),
            "selector": describe_selector(plugin, key),
            "default": option["default"],
        }
        for key, option in plugin.setting_options.items()
    ]
    return {
        "name": plugin.name,
        "display_name": plugin.text.get("name") or plugin.name,
        "description": plugin.text.get("description", ""),
        "is_own": plugin.is_own,
        "is_game": bool(plugin.game),
        "is_changed": plugin.is_changed,
        "enabled": plugin.enabled,
        "is_ready": plugin.is_ready,
        "needs": plugin.needs,
        "word_choices": plugin.word_choices,
        # How many words each group has
        "found": {
            name: {key: len(group["words"]) for key, group in groups.items()}
            for name, groups in plugin.state.get("words", {}).items()
        },
        "setting_options": settings,
        "settings": plugin.settings,
        "code": dump(plugin.config),
        "content": {
            "author": plugin.author,
            "version": plugin.version,
            "category": plugin.category,
            "view": plugin.view,
            "show_header": plugin.show_header,
            "full_screen": plugin.full_screen,
            "needs_screen": plugin.needs_screen,
            "url": plugin.url,
            "keep_seconds": plugin.keep_seconds,
            "entity": plugin.entity,
            "pick": plugin.pick,
            "credit": plugin.credit,
            "layout": plugin.layout or None,
            "integration": plugin.integration,
            "action": plugin.action,
            "words": plugin.words,
            "requirements": plugin.requirements,
            "own_view": dump(plugin.own_view) if plugin.own_view else "",
            "template": plugin.template,
            "voice": {
                language: voice
                for language in plugin.sentences
                if (voice := read_voice(plugin, language))
            },
        },
    }


def _send_plugin_error(
    connection: ActiveConnection, msg: dict[str, Any], err: PluginEditError
) -> None:
    """Send which part of a plugin is not valid, and why."""
    connection.send_error(
        msg["id"],
        "invalid_plugin",
        json_dumps({"field": err.field, "message": err.message}),
    )


async def _get_sentence_language(hass: HomeAssistant) -> str:
    """Return the language for new sentence files."""
    if manager := IntentsManager.get(hass):
        return await hass.async_add_executor_job(lambda: manager.sentence_language)
    return hass.config.language


async def _refresh_plugins(hass: HomeAssistant) -> None:
    """Use the changed plugins straight away."""
    # Without a manager View Assist is reloading, which loads them too
    if manager := IntentsManager.get(hass):
        await manager.async_refresh_plugins()


@websocket_command({vol.Required("type"): f"{DOMAIN}/plugins/get"})
@require_admin
@async_response
async def handle_get_plugins(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send the plugins and what is needed to edit them."""
    master = get_master_config_entry(hass)
    if AssetsManager.get(hass) is None or master is None:
        connection.send_error(msg["id"], "not_ready", "View Assist is reloading")
        return
    plugins, errors = await _load_plugins(hass)
    details = await hass.async_add_executor_job(
        lambda: [
            get_installed_details(plugin, hass.config.language) for plugin in plugins
        ]
    )
    experimental = master.runtime_data.experimental
    connection.send_result(
        msg["id"],
        {
            "plugins": [
                {**_describe_plugin(plugin), **detail}
                for plugin, detail in zip(plugins, details, strict=True)
            ],
            "errors": errors,
            "is_voice_on": bool(
                experimental.enable_intent_overrides
                and experimental.install_custom_sentences
            ),
            "dashboard": master.runtime_data.dashboard.dashboard,
            "language": await _get_sentence_language(hass),
            "categories": CATEGORIES,
            "comparisons": list(COMPARISONS),
            "displays": [
                {"entry_id": entry.entry_id, "title": entry.title}
                for entry in get_integration_entries(hass, DISPLAY_DEVICE_TYPES)
            ],
        },
    )


@websocket_command({vol.Required("type"): f"{DOMAIN}/plugins/save", **PLUGIN_DRAFT})
@require_admin
@async_response
async def handle_save_plugin(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Save the changes to a plugin."""
    async with PLUGIN_LOCK:
        try:
            plugin = apply_draft(
                hass,
                await _get_plugin(hass, msg["name"]),
                msg["content"],
                msg["settings"],
                msg.get("word_choices"),
            )
        except PluginEditError as err:
            _send_plugin_error(connection, msg, err)
            return
        await hass.async_add_executor_job(
            save_plugin, get_plugins_root(hass), plugin, hass.config.language
        )
        await get_plugin_keys(hass).async_save(plugin)
        await _refresh_plugins(hass)
    connection.send_result(msg["id"])


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plugins/switch",
        vol.Required("name"): str,
        vol.Required("enabled"): bool,
    }
)
@require_admin
@async_response
async def handle_switch_plugin(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Turn a plugin on or off."""
    async with PLUGIN_LOCK:
        try:
            plugin = await _get_plugin(hass, msg["name"])
        except PluginEditError as err:
            _send_plugin_error(connection, msg, err)
            return
        await hass.async_add_executor_job(
            save_plugin,
            get_plugins_root(hass),
            replace(plugin, enabled=msg["enabled"]),
            hass.config.language,
        )
        await _refresh_plugins(hass)
    connection.send_result(msg["id"])


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plugins/copy",
        vol.Required("new_name"): str,
        vol.Required("new_display_name"): str,
        vol.Required("new_author"): str,
        **PLUGIN_DRAFT,
    }
)
@require_admin
@async_response
async def handle_copy_plugin(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Save a plugin as a new one, and turn off the original."""
    root = get_plugins_root(hass)
    async with PLUGIN_LOCK:
        try:
            plugins, _ = await _load_plugins(hass)
            original = await _get_plugin(hass, msg["name"])
            draft = apply_draft(
                hass,
                original,
                msg["content"],
                msg["settings"],
                msg.get("word_choices"),
            )
            if not all(read_voice(draft, language) for language in draft.sentences):
                raise PluginEditError("sentences", "Its sentence file cannot be copied")
            if draft.own_view:
                await _check_view_name(hass, msg["new_name"])
            await hass.async_add_executor_job(
                copy_plugin,
                root,
                draft,
                plugins,
                msg["new_name"],
                msg["new_display_name"],
                msg["new_author"],
                hass.config.language,
            )
            await hass.async_add_executor_job(
                copy_thumbnail, original, root / OWN_DIR / msg["new_name"]
            )
        except PluginEditError as err:
            _send_plugin_error(connection, msg, err)
            return
        await get_plugin_keys(hass).async_save(replace(draft, name=msg["new_name"]))
        # Both would otherwise answer to the same words
        await hass.async_add_executor_job(
            save_plugin, root, replace(original, enabled=False), hass.config.language
        )
        await _refresh_plugins(hass)
    connection.send_result(msg["id"])


async def _check_view_name(hass: HomeAssistant, name: str) -> None:
    """Check that a plugin's own view does not get the name of another view."""
    if await async_get_dashboard_view(hass, name):
        raise PluginEditError(
            "new_name", "The dashboard already has a view with this name"
        )


@websocket_command({vol.Required("type"): f"{DOMAIN}/plugins/create", **PLUGIN_DRAFT})
@require_admin
@async_response
async def handle_create_plugin(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Create a plugin from the panel's form."""
    root = get_plugins_root(hass)
    async with PLUGIN_LOCK:
        try:
            plugins, _ = await _load_plugins(hass)
            await hass.async_add_executor_job(
                check_new_name, root, plugins, msg["name"]
            )
            empty = create_empty_plugin(
                root, msg["name"], await _get_sentence_language(hass)
            )
            plugin = apply_draft(
                hass,
                empty,
                msg["content"],
                msg["settings"],
                msg.get("word_choices"),
            )
            if plugin.own_view:
                await _check_view_name(hass, plugin.name)
                title = plugin.text.get("name") or plugin.name
                view = {**plugin.own_view, "title": title, "path": plugin.name}
                plugin = replace(plugin, own_view=view, view=plugin.name)
        except PluginEditError as err:
            _send_plugin_error(connection, msg, err)
            return
        await hass.async_add_executor_job(
            save_new_plugin, root, plugin, hass.config.language
        )
        await get_plugin_keys(hass).async_save(plugin)
        await _refresh_plugins(hass)
    connection.send_result(msg["id"])


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plugins/website",
        vol.Required("url"): vol.All(str, vol.Match(r"^https://")),
    }
)
@require_admin
@async_response
async def handle_get_website(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send a website's data, for choosing what a new plugin shows."""
    try:
        data = await async_get_data(hass, msg["url"], PREVIEW_KEEP_SECONDS)
    except (ClientError, TimeoutError, ValueError) as err:
        _send_plugin_error(
            connection, msg, PluginEditError("url", str(err) or type(err).__name__)
        )
        return
    connection.send_result(msg["id"], {"data": data, "lists": find_lists(data)})


@websocket_command(
    {vol.Required("type"): f"{DOMAIN}/plugins/reset", vol.Required("name"): str}
)
@require_admin
@async_response
async def handle_reset_plugin(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Restore an author's plugin, or delete one of the user's own."""
    async with PLUGIN_LOCK:
        try:
            plugin = await _get_plugin(hass, msg["name"])
        except PluginEditError as err:
            _send_plugin_error(connection, msg, err)
            return
        if plugin.is_own and plugin.own_view:
            await async_remove_view(hass, plugin)
        await hass.async_add_executor_job(
            delete_plugin if plugin.is_own else restore_plugin, plugin
        )
        await get_plugin_keys(hass).async_delete(plugin.name)
        await _refresh_plugins(hass)
    connection.send_result(msg["id"])


@websocket_command({vol.Required("type"): f"{DOMAIN}/plugins/browse"})
@require_admin
@async_response
async def handle_browse_plugins(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send the official plugins that can be installed."""
    try:
        store = await async_get_store(hass)
    except (ClientError, OSError, TimeoutError, ValueError) as err:
        connection.send_error(msg["id"], "store_failed", str(err) or type(err).__name__)
        return
    plugins, _ = await _load_plugins(hass)
    connection.send_result(
        msg["id"],
        {
            "plugins": await async_describe_store(hass, store, plugins),
            "is_local": store.is_local,
        },
    )


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plugins/screenshot",
        vol.Required("name"): str,
        # The picture of the plugin that is there, and not of the one to install
        vol.Optional("installed", default=False): bool,
    }
)
@require_admin
@async_response
async def handle_get_plugin_screenshot(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send the screenshot of a plugin."""
    try:
        if msg["installed"]:
            plugin = await _get_plugin(hass, msg["name"])
            picture = await hass.async_add_executor_job(read_screenshot, plugin)
        else:
            picture = {"image": await async_get_screenshot(hass, msg["name"])}
    except (
        ClientError,
        OSError,
        PluginEditError,
        TimeoutError,
        ValueError,
    ) as err:
        connection.send_error(
            msg["id"], "screenshot_failed", str(err) or type(err).__name__
        )
        return
    connection.send_result(msg["id"], picture)


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plugins/picture",
        vol.Required("name"): str,
        # What the preview showed, as it can be another entry the next time
        vol.Required("html"): vol.All(str, vol.Length(min=1, max=MAX_PAGE_SIZE)),
        vol.Required("show_header"): bool,
        vol.Required("full_screen"): bool,
    }
)
@require_admin
@async_response
async def handle_save_plugin_picture(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Keep what the preview showed as the picture of a plugin."""
    try:
        page = await async_create_page(
            hass, msg["html"], msg["show_header"], msg["full_screen"]
        )
        async with PLUGIN_LOCK:
            plugin = await _get_plugin(hass, msg["name"])
            await hass.async_add_executor_job(save_page, plugin, page)
    except PluginEditError as err:
        _send_plugin_error(connection, msg, err)
        return
    connection.send_result(msg["id"])


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plugins/logo",
        vol.Required("url"): vol.All(str, vol.Match(r"^https://")),
    }
)
@require_admin
@async_response
async def handle_check_plugin_logo(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send what a logo needs behind it, or nothing if it cannot be shown."""
    logo = await async_get_logo(hass, msg["url"])
    connection.send_result(msg["id"], {"behind": logo.behind if logo else None})


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plugins/install",
        vol.Required("name"): str,
        vol.Required("version"): str,
    }
)
@require_admin
@async_response
async def handle_install_plugin(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Install an official plugin, or update it."""
    try:
        files = await async_download_plugin(hass, msg["name"], msg["version"])
        async with PLUGIN_LOCK:
            await hass.async_add_executor_job(
                install_plugin,
                get_plugins_root(hass),
                msg["name"],
                msg["version"],
                files,
                hass.config.language,
            )
            await _refresh_plugins(hass)
    except PluginEditError as err:
        _send_plugin_error(connection, msg, err)
        return
    connection.send_result(msg["id"])


@websocket_command(
    {vol.Required("type"): f"{DOMAIN}/plugins/uninstall", vol.Required("name"): str}
)
@require_admin
@async_response
async def handle_uninstall_plugin(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Remove an official plugin, which can be installed again."""
    async with PLUGIN_LOCK:
        try:
            plugin = await _get_plugin(hass, msg["name"])
            if plugin.is_own:
                raise PluginEditError("plugin", "This is not an official plugin")
        except PluginEditError as err:
            _send_plugin_error(connection, msg, err)
            return
        if plugin.own_view:
            await async_remove_view(hass, plugin)
        await hass.async_add_executor_job(delete_plugin, plugin)
        await get_plugin_keys(hass).async_delete(plugin.name)
        await _refresh_plugins(hass)
    connection.send_result(msg["id"])


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plugins/preview",
        vol.Optional("entry_id"): str,
        # What is said for each word that can change
        vol.Optional("said", default=dict): {str: str},
        # Which of the entries that can be picked, as a random one would change all the time
        vol.Optional("turn", default=0): vol.All(int, vol.Range(min=0)),
        **PLUGIN_DRAFT,
    }
)
@require_admin
@async_response
async def handle_preview_plugin(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send what an unsaved plugin shows, and show it on a satellite if asked."""
    data = None
    lists: list[dict[str, Any]] = []
    language = await _get_sentence_language(hass)
    try:
        # A plugin that is still being created has no name yet
        plugin = apply_draft(
            hass,
            await _get_plugin(hass, msg["name"])
            if msg["name"]
            else create_empty_plugin(Path(), "new_plugin", language),
            msg["content"],
            msg["settings"],
            msg.get("word_choices"),
        )
        words = await _get_preview_words(hass, plugin, language, msg["said"])
        try:
            data = await async_get_plugin_data(
                hass, plugin, words, max(plugin.keep_seconds, PREVIEW_KEEP_SECONDS)
            )
        except SOURCE_ERRORS as err:
            raise PluginEditError(
                "url" if plugin.url else "entity", str(err) or type(err).__name__
            ) from err
        lists = find_lists(data)
        data, _ = pick_entry(data, plugin.pick, turn=msg["turn"])
        try:
            html = await async_render_plugin(hass, plugin, data, words)
        except TemplateError as err:
            raise PluginEditError("template", str(err)) from err
        try:
            # What a device with a display says, and then one without
            replies = [
                render_reply(hass, plugin, data, language, words, has_screen)
                for has_screen in (True, False)
            ]
        except TemplateError as err:
            raise PluginEditError("reply", str(err)) from err
    except PluginEditError as err:
        # The website's data helps to correct a template
        connection.send_result(
            msg["id"],
            {
                "data": data,
                "lists": lists,
                "error": {"field": err.field, "message": err.message},
            },
        )
        return

    if entry_id := msg.get("entry_id"):
        shown = use_downloaded_pictures(hass, html)
        _show_on_display(hass, entry_id, plugin, get_view_data(plugin, shown, words))
    connection.send_result(
        msg["id"],
        {
            "data": data,
            "lists": lists,
            "html": html,
            "replies": replies,
            "words": words,
            "source": find_source(data, plugin.url),
        },
    )


async def _get_preview_words(
    hass: HomeAssistant, plugin: ViewAssistPlugin, language: str, said: dict[str, str]
) -> dict[str, Any]:
    """Return the words to preview a plugin with, which are the first ones if not given."""
    if not plugin.words:
        return {}
    known = plugin.state.get("words", {})
    found, errors = await async_look_up_missing(
        hass, plugin.words, plugin.word_choices, known
    )
    plugin.state = {**plugin.state, "words": found}
    keys = {}
    for name, words in plugin.get_words(language).items():
        text = said.get(name, "").strip().lower()
        key = next(
            (
                key
                for key, word in words.items()
                if not text or text in [item.lower() for item in word["names"]]
            ),
            None,
        )
        if key is None:
            failed = "; ".join(f"{label}: {error}" for label, error in errors.items())
            raise PluginEditError("words", failed or f"{name}: {text or '-'} not found")
        keys[name] = key
    try:
        return await async_get_word_values(hass, plugin, language, keys)
    except SOURCE_ERRORS as err:
        raise PluginEditError("words", str(err) or type(err).__name__) from err


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plugins/allow",
        vol.Required("name"): str,
        vol.Required("permission"): str,
    }
)
@require_admin
@async_response
async def handle_allow_plugin(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Let a plugin use its action and view, if they are still those that were shown."""
    async with PLUGIN_LOCK:
        try:
            plugin = await _get_plugin(hass, msg["name"])
            if plugin.permission != msg["permission"]:
                raise PluginEditError("plugin", "The plugin has changed")
        except PluginEditError as err:
            _send_plugin_error(connection, msg, err)
            return
        await hass.async_add_executor_job(
            save_plugin,
            get_plugins_root(hass),
            replace(plugin, allowed=plugin.permission),
            hass.config.language,
        )
        await _refresh_plugins(hass)
    connection.send_result(msg["id"])


@websocket_command(
    {vol.Required("type"): f"{DOMAIN}/plugins/check", vol.Required("name"): str}
)
@require_admin
@async_response
async def handle_check_plugin(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Check again what a plugin needs, and look its words up again."""
    async with PLUGIN_LOCK:
        try:
            plugin = await _get_plugin(hass, msg["name"])
        except PluginEditError as err:
            _send_plugin_error(connection, msg, err)
            return
        errors = await async_update_words(hass, [plugin], renew=True)
        await _refresh_plugins(hass)
    connection.send_result(msg["id"], {"errors": errors})


@websocket_command(
    {vol.Required("type"): f"{DOMAIN}/plugins/view", vol.Required("path"): str}
)
@require_admin
@async_response
async def handle_get_view(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send the code of a view, for starting a plugin's own view from it."""
    view = await async_get_dashboard_view(hass, msg["path"])
    connection.send_result(msg["id"], {"code": dump(view) if view else ""})


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plugins/find_word",
        vol.Required("word"): dict,
        vol.Required("group"): vol.Any(None, dict),
        vol.Required("text"): str,
        # The whole name, to get all of its codes
        vol.Optional("is_exact", default=False): bool,
    }
)
@require_admin
@async_response
async def handle_find_word(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Find words by a part of their name, for the user to add."""
    text = " ".join(msg["text"].lower().split())
    try:
        word = vol.Schema(WORDS_SCHEMA)({"word": msg["word"]})["word"]
        group = vol.Schema(GROUP)(msg["group"]) if msg["group"] else None
        found = await async_look_up(hass, word["lookup"], group)
        if msg["is_exact"]:
            found = [entry for entry in found if entry["names"][0].lower() == text][:1]
            for entry in found:
                entry["values"] = await async_get_details(
                    hass,
                    {**word, "groups": [group] if group else []},
                    {},
                    {**entry, "group": group["id"] if group else ""},
                )
        else:
            # Names that start with the text first
            found = sorted(
                (
                    entry
                    for entry in found
                    if any(text in name.lower() for name in entry["names"])
                ),
                key=lambda entry: (
                    not any(name.lower().startswith(text) for name in entry["names"])
                ),
            )[:MAX_FOUND_WORDS]
    except (KeyError, *SOURCE_ERRORS) as err:
        _send_plugin_error(
            connection, msg, PluginEditError("words", str(err) or type(err).__name__)
        )
        return
    connection.send_result(msg["id"], {"words": found})


def _show_on_display(
    hass: HomeAssistant,
    entry_id: str,
    plugin: ViewAssistPlugin,
    view_data: dict[str, Any],
) -> None:
    """Show a plugin on a satellite."""
    from ..devices.navigation import NavigationManager  # noqa: PLC0415, TID252

    for entry in get_integration_entries(hass, DISPLAY_DEVICE_TYPES):
        if entry.entry_id == entry_id and (
            manager := NavigationManager.get(hass, entry)
        ):
            manager.navigate_to_view(plugin.view, view_data)
