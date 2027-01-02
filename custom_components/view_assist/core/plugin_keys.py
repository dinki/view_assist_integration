"""Fill in what a plugin's website needs from the user, such as an API key.

A plugin writes {name of a setting} in its address or headers. API keys are kept in
Home Assistant's .storage folder, apart from the plugins, so that a plugin's files and
settings can be shared. They never reach a template, the side panel or the log.
"""

import re
from typing import TYPE_CHECKING, Any
from urllib.parse import quote, urlsplit

import voluptuous as vol
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store

from ..const import DOMAIN  # noqa: TID252
from .plugin_words import PLACEHOLDER, check_url, fill_url

if TYPE_CHECKING:
    from .plugins import ViewAssistPlugin

KEYS_STORE = f"{DOMAIN}.plugin_keys"
READY = "ready"
FILL_IN = "fill_in"

# What is shown in place of a key that is saved
SAVED_KEY = "•" * 8
# The user's own server, which can be anywhere
OWN_SERVER = re.compile(r"^\{(\w+)\}(?=[/?]|$)")
HEADER_NAME = re.compile(r"^[A-Za-z0-9-]+$")


def _get_text_type(option: dict[str, Any]) -> str | None:
    """Return what kind of text a setting is."""
    return ((option.get("selector") or {}).get("text") or {}).get("type")


def is_key(option: dict[str, Any]) -> bool:
    """Return if a setting is an API key or something else that is secret."""
    return _get_text_type(option) == "password"


def is_address(option: dict[str, Any]) -> bool:
    """Return if a setting is the address of the user's own server."""
    return _get_text_type(option) == "url"


def check_source_url(value: Any) -> str:
    """Return an address, which can also start with a setting for an own server."""
    if isinstance(value, str) and OWN_SERVER.match(value):
        return value
    return check_url(value)


def _check_header(value: Any) -> str:
    """Return the value of a header."""
    value = cv.string(value)
    if not value.isprintable():
        raise vol.Invalid("A header must be a single line")
    return value


HEADERS_SCHEMA = {vol.All(str, vol.Match(HEADER_NAME)): _check_header}


def check_source(url: str, headers: dict[str, str], options: dict[str, Any]) -> None:
    """Check that an address and headers only use settings that are there."""
    if (match := OWN_SERVER.match(url)) and not is_address(options.get(match[1], {})):
        raise vol.Invalid(f"{match[1]} must be a setting for a web address")
    for value in headers.values():
        for name, _ in PLACEHOLDER.findall(value):
            if name not in options:
                raise vol.Invalid(f"There is no setting named {name} for the headers")


def check_value(option: dict[str, Any], value: Any) -> Any:
    """Return what the user filled in, checked beyond what the form does."""
    if not isinstance(value, str):
        return value
    value = value.strip()
    if value and is_address(option):
        return cv.url(value).rstrip("/")
    if is_key(option) and not value.isprintable():
        raise vol.Invalid("The key must be a single line")
    return value


def merge_key(value: str, saved: str) -> str:
    """Return a key from the form, where dots stand for the one that is saved."""
    typed = value.replace("•", "").strip()
    return typed or (saved if value.strip() else "")


def get_used_settings(plugin: ViewAssistPlugin) -> list[str]:
    """Return the settings that the address and headers need."""
    names = [
        name
        for value in (plugin.url, *plugin.headers.values())
        for name, _ in PLACEHOLDER.findall(value)
    ]
    return [
        name
        for name in dict.fromkeys(names)
        if name in plugin.setting_options and name not in plugin.words
    ]


def describe_setting(plugin: ViewAssistPlugin, key: str) -> dict[str, str]:
    """Return how a setting is called, from the sentence file."""
    label = (plugin.text.get("settings") or {}).get(key) or key
    if not isinstance(label, dict):
        label = {"name": label}
    return {
        "name": label.get("name", key),
        "description": label.get("description", ""),
    }


def describe_selector(plugin: ViewAssistPlugin, key: str) -> dict[str, Any]:
    """Return the selector of a setting, with its choices as the sentence file calls them."""
    selector = plugin.setting_options[key]["selector"]
    label = (plugin.text.get("settings") or {}).get(key)
    names = label.get("options") if isinstance(label, dict) else None
    select = selector.get("select")
    if not names or not select:
        return selector
    options = [
        {"value": option, "label": str(names.get(option, option))}
        if isinstance(option, str)
        else option
        for option in select["options"]
    ]
    return {"select": {**select, "options": options}}


def _is_filled_in(plugin: ViewAssistPlugin, name: str) -> bool:
    """Return if a setting has a value."""
    return plugin.settings[name] not in (None, "")


def get_setting_needs(plugin: ViewAssistPlugin) -> list[dict[str, Any]]:
    """Return what the user has to fill in, and if that is done."""
    return [
        {
            "type": "key" if is_key(plugin.setting_options[name]) else "detail",
            "id": name,
            "name": describe_setting(plugin, name)["name"],
            "url": "",
            "status": READY if _is_filled_in(plugin, name) else FILL_IN,
        }
        for name in get_used_settings(plugin)
    ]


def describe_fill_in(plugin: ViewAssistPlugin) -> dict[str, Any]:
    """Return what the panel tells about the settings that must be filled in."""
    # One with a value of the author works as it is
    names = [
        name
        for name in get_used_settings(plugin)
        if is_key(plugin.setting_options[name])
        or plugin.setting_options[name]["default"] in (None, "")
    ]
    has_key = any(is_key(plugin.setting_options[name]) for name in names)
    return {
        "needs_key": has_key,
        "needs_details": bool(names) and not has_key,
        "is_filled_in": all(_is_filled_in(plugin, name) for name in names),
        "fill_in": [
            {
                **describe_setting(plugin, name),
                "is_key": is_key(plugin.setting_options[name]),
            }
            for name in names
        ],
    }


def fill_source(
    plugin: ViewAssistPlugin, words: dict[str, Any]
) -> tuple[str, dict[str, str] | None]:
    """Return the address and headers to use. Without settings there are no headers."""
    names = get_used_settings(plugin)
    if not names and not plugin.headers:
        return fill_url(plugin.url, words), None
    values = {
        name: str(plugin.keys.get(name, "") if is_key(option) else value)
        for name in names
        if (option := plugin.setting_options[name])
        and (value := plugin.settings[name]) is not None
    }

    def fill_header(match: re.Match) -> str:
        if not (value := values.get(match[1])):
            raise ValueError(f"There is no value for {match[0]} in the headers")
        return value

    url, server = plugin.url, ""
    if match := OWN_SERVER.match(url):
        server = values.get(match[1], "").rstrip("/")
        if not server.startswith(("http://", "https://")):
            raise ValueError("The address of the server is not filled in")
        url = url[match.end() :]
    return (
        server + fill_url(url, {**values, **words}),
        {
            name: PLACEHOLDER.sub(fill_header, value)
            for name, value in plugin.headers.items()
        },
    )


def hide_keys(plugin: ViewAssistPlugin, text: str) -> str:
    """Return a message without the keys, as errors can have the whole address."""
    for key in plugin.keys.values():
        for form in (key, quote(key, safe=""), quote(key)):
            if form:
                text = text.replace(form, SAVED_KEY)
    return text


def _get_website(plugin: ViewAssistPlugin) -> str:
    """Return the website that a plugin's keys are for."""
    if match := OWN_SERVER.match(plugin.url):
        return match[0]
    return urlsplit(plugin.url).netloc


class PluginKeys:
    """The API keys of all plugins."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialise."""
        self._store: Store[dict[str, dict[str, Any]]] = Store(
            hass, 1, KEYS_STORE, private=True
        )
        self._data: dict[str, dict[str, Any]] | None = None

    async def _async_load(self) -> dict[str, dict[str, Any]]:
        """Return what is saved."""
        if self._data is None:
            self._data = await self._store.async_load() or {}
        return self._data

    async def async_apply(self, plugin: ViewAssistPlugin) -> None:
        """Give a plugin its keys."""
        saved = (await self._async_load()).get(plugin.name, {})
        # An update that reads another website must not get the key of this one
        if saved.get("website") != _get_website(plugin):
            return
        plugin.keys = {
            name: key
            for name, key in saved["keys"].items()
            if is_key(plugin.setting_options.get(name, {}))
        }
        plugin.settings |= dict.fromkeys(plugin.keys, SAVED_KEY)

    async def async_save(self, plugin: ViewAssistPlugin) -> None:
        """Save a plugin's keys, or remove those that are gone."""
        data = await self._async_load()
        new = {"website": _get_website(plugin), "keys": plugin.keys}
        if not plugin.keys:
            await self.async_delete(plugin.name)
        elif data.get(plugin.name) != new:
            data[plugin.name] = new
            await self._store.async_save(data)

    async def async_delete(self, name: str) -> None:
        """Remove the keys of a plugin."""
        data = await self._async_load()
        if data.pop(name, None):
            await self._store.async_save(data)


def get_plugin_keys(hass: HomeAssistant) -> PluginKeys:
    """Return the API keys of the plugins."""
    return hass.data.setdefault(KEYS_STORE, PluginKeys(hass))
