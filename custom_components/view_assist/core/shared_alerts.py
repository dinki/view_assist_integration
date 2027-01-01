"""The alerts that people share: the official list on GitHub, and files of others.

A shared alert has no devices of its own. It has a question for each one instead, which
is answered when it is installed. It is only data, so it can not do anything else than
show and say what is in it.
"""

import json
import logging
import re
from dataclasses import dataclass, field
from pathlib import Path
from time import monotonic
from typing import Any

import voluptuous as vol
import yaml
from aiohttp import ClientError, ClientTimeout

from homeassistant.components.websocket_api import (
    ActiveConnection,
    async_register_command,
    async_response,
    require_admin,
    websocket_command,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.util import slugify

from ..const import (  # noqa: TID252
    ALERTS_GITHUB_PATH,
    DOMAIN,
    GITHUB_BRANCH,
    GITHUB_REPO,
)

_LOGGER = logging.getLogger(__name__)

FORMAT = 1
INDEX_FILE = "index.yaml"
INDEX_URL = (
    f"https://raw.githubusercontent.com/{GITHUB_REPO}/{GITHUB_BRANCH}"
    f"/{ALERTS_GITHUB_PATH}/{INDEX_FILE}"
)
# A local copy of the list on GitHub is used instead, to try alerts before they are there
LOCAL_DIR = ("alerts", "catalog")
STORE_CACHE = f"{DOMAIN}_alert_store"
KEEP_SECONDS = 5 * 60
TIMEOUT = ClientTimeout(total=20)
MAX_SIZE = 1024 * 1024
CATEGORIES = ("security", "house", "people", "weather")
OTHER_CATEGORY = "other"
FIRST_VERSION = "1.0.0"

# Their states mean the same in every home, so they are not asked for
FIXED_STATE_DOMAINS = (
    "alarm_control_panel",
    "binary_sensor",
    "button",
    "calendar",
    "cover",
    "event",
    "input_boolean",
    "input_button",
    "light",
    "lock",
    "schedule",
    "switch",
)
ON_OFF_DOMAINS = ("binary_sensor", "input_boolean", "switch")
# The state of these can be the name of a place
PLACE_DOMAINS = ("device_tracker", "person")
PLACE_STATES = ("", "home", "not_home")

MESSAGE_TEXTS = ("header", "line1", "line2", "speech")
CODE = re.compile(r"<|\{\{|\{%|\{#|\[\[\[")
ICON = re.compile(r"([a-z0-9]+:[a-z0-9-]+)?")
KEY = re.compile(r"[a-z0-9_]{1,40}")


class _FileLoader(yaml.SafeLoader):
    """Reads plain data only, as the file can be from anyone.

    Words such as on, off and no stay text, because they are states and languages here.
    """

    yaml_implicit_resolvers = {}
    yaml_constructors = {
        tag: yaml.SafeLoader.yaml_constructors[tag]
        for tag in (
            None,
            *(f"tag:yaml.org,2002:{kind}" for kind in ("bool", "int", "map", "null", "seq", "str")),
        )
    }

    def compose_node(self, parent: Any, index: Any) -> Any:
        """Refuse references, which can make a small file very big."""
        if self.check_event(yaml.AliasEvent):
            raise yaml.YAMLError("references are not allowed")
        return super().compose_node(parent, index)


for _kind, _pattern, _first in (
    ("bool", r"^(?:true|false)$", "tf"),
    ("int", r"^-?(?:0|[1-9][0-9]*)$", "-0123456789"),
    ("null", r"^(?:~|null|)$", ["~", "n", ""]),
):
    _FileLoader.add_implicit_resolver(
        f"tag:yaml.org,2002:{_kind}", re.compile(_pattern), list(_first)
    )


class _FileDumper(yaml.SafeDumper):
    """Writes YAML the way Home Assistant shows it."""

    def increase_indent(self, flow: bool = False, indentless: bool = False) -> None:
        """Indent the items of a list."""
        super().increase_indent(flow, False)

    def ignore_aliases(self, data: Any) -> bool:
        """Write everything in full."""
        return True


def read_file(text: str | bytes) -> Any:
    """Return what is in a file. Files that were shared as JSON still work."""
    try:
        return json.loads(text)
    except ValueError:
        pass
    except RecursionError as err:
        raise ValueError("The file has a mistake") from err
    try:
        return yaml.load(text, Loader=_FileLoader)  # noqa: S506
    except (yaml.YAMLError, LookupError, RecursionError, ValueError) as err:
        raise ValueError(f"The file has a mistake: {err}") from err


def write_file(content: dict[str, Any]) -> str:
    """Return the text of a file to share."""
    return yaml.dump(
        content, Dumper=_FileDumper, sort_keys=False, allow_unicode=True, width=1000
    )


def _check_text(value: Any) -> str:
    """Return a text, which must not have anything in it that a view could run."""
    if not isinstance(value, str) or len(value) > 300 or CODE.search(value):
        raise vol.Invalid("a text is too long, or has code in it")
    return value.strip()


_NEEDED_TEXT = vol.All(_check_text, vol.Length(min=1))
_ICON = vol.All(str, vol.Match(re.compile(rf"^{ICON.pattern}$")))
_KEY = vol.All(str, vol.Match(re.compile(rf"^{KEY.pattern}$")))
_TIMEOUT = vol.All(int, vol.Range(min=5, max=3600))
_TRIGGERS = vol.All(
    [
        {
            vol.Required("device"): _KEY,
            vol.Optional("from", default=""): _check_text,
            vol.Optional("to", default=""): _check_text,
            vol.Optional("for", default=0): vol.All(int, vol.Range(min=0, max=86400)),
            # The state is different for each brand, so it is asked for as well
            vol.Optional("ask", default=False): bool,
        }
    ],
    vol.Length(min=1, max=10),
)
_FILTER = {
    vol.Required("domain"): cv.slug,
    vol.Optional("device_class"): vol.All([cv.slug], vol.Length(min=1)),
}
_MESSAGE_TEXTS = {
    vol.Optional(key, default=""): _check_text for key in MESSAGE_TEXTS
}


def _check_devices(entry: dict[str, Any]) -> dict[str, Any]:
    """Return a shared alert, if there is a question for each device that it uses."""
    alert = entry["alert"]
    triggers = alert["triggers"] + (alert["stop"]["triggers"] if alert["stop"] else [])
    used = {trigger["device"] for trigger in triggers}
    if used != set(entry["devices"]):
        raise vol.Invalid("the devices are not the same as those of the triggers")
    for text in entry["text"].values():
        if used - set(text["devices"]):
            raise vol.Invalid("a device has no question")
    if any(
        entry["devices"][trigger["device"]]["optional"] for trigger in alert["triggers"]
    ):
        raise vol.Invalid("a device that starts the alert can not be optional")
    return entry


ENTRY_SCHEMA = vol.All(
    vol.Schema(
        {
            vol.Required("format"): FORMAT,
            vol.Required("name"): _KEY,
            vol.Required("version"): _NEEDED_TEXT,
            vol.Required("author"): _NEEDED_TEXT,
            vol.Optional("category", default=OTHER_CATEGORY): vol.Any(
                vol.In(CATEGORIES), lambda _: OTHER_CATEGORY
            ),
            vol.Required("devices"): {
                _KEY: vol.Schema(
                    {
                        vol.Required("filter"): vol.All(
                            [_FILTER], vol.Length(min=1, max=20)
                        ),
                        vol.Optional("optional", default=False): bool,
                    },
                    extra=vol.REMOVE_EXTRA,
                )
            },
            vol.Required("text"): vol.All(
                {
                    str: vol.Schema(
                        {
                            vol.Required("name"): _NEEDED_TEXT,
                            vol.Optional("description", default=""): _check_text,
                            vol.Required("devices"): {_KEY: _NEEDED_TEXT},
                            **_MESSAGE_TEXTS,
                            vol.Optional("stop", default=dict): _MESSAGE_TEXTS,
                        },
                        extra=vol.REMOVE_EXTRA,
                    )
                },
                vol.Length(min=1),
            ),
            vol.Required("alert"): {
                vol.Required("kind"): vol.In(("message", "camera", "icon")),
                vol.Optional("icon", default=""): _ICON,
                vol.Optional("timeout", default=20): _TIMEOUT,
                # The picture of the status icon, or that it is the same as the icon
                vol.Optional("status_icon", default=""): _ICON,
                vol.Optional("keep_icon", default=False): bool,
                vol.Optional("wake_screen", default=False): bool,
                vol.Optional("urgent", default=False): bool,
                vol.Required("triggers"): _TRIGGERS,
                vol.Optional("stop", default=None): vol.Any(
                    None,
                    {
                        vol.Required("triggers"): vol.Any([], _TRIGGERS),
                        # Seconds after the start, or 0 for no time
                        vol.Optional("after", default=0): vol.All(
                            int, vol.Range(min=0, max=86400)
                        ),
                        vol.Optional("show", default=False): bool,
                        vol.Optional("icon", default=""): _ICON,
                        vol.Optional("timeout", default=20): _TIMEOUT,
                    },
                ),
            },
        },
        # Newer ones may tell more
        extra=vol.REMOVE_EXTRA,
    ),
    _check_devices,
)


@dataclass
class AlertStore:
    """The official alerts that can be installed."""

    entries: list[dict[str, Any]] = field(default_factory=list)
    is_local: bool = False
    time: float = 0


def _read_local(hass: HomeAssistant) -> bytes | None:
    """Return the local copy of the list, if there is one."""
    file = Path(hass.config.path(DOMAIN, *LOCAL_DIR, INDEX_FILE))
    return file.read_bytes() if file.is_file() else None


async def _async_download(hass: HomeAssistant) -> bytes:
    """Return the list on GitHub."""
    session = async_get_clientsession(hass)
    async with session.get(INDEX_URL, timeout=TIMEOUT) as result:
        result.raise_for_status()
        content = bytearray()
        async for chunk in result.content.iter_chunked(65536):
            content += chunk
            if len(content) > MAX_SIZE:
                raise ValueError("The list of alerts is too big")
    return bytes(content)


async def async_get_alert_store(hass: HomeAssistant) -> AlertStore:
    """Return the official alerts."""
    local = await hass.async_add_executor_job(_read_local, hass)
    store: AlertStore | None = hass.data.get(STORE_CACHE)
    if store and local is None and not store.is_local:
        if monotonic() < store.time + KEEP_SECONDS:
            return store
    text = local if local is not None else await _async_download(hass)
    content = await hass.async_add_executor_job(read_file, text)
    if not isinstance(content, dict) or not isinstance(content.get("alerts"), list):
        raise ValueError("The list of alerts has a mistake")  # noqa: TRY004
    store = AlertStore(is_local=local is not None, time=monotonic())
    for item in content["alerts"]:
        try:
            store.entries.append(ENTRY_SCHEMA(item))
        except vol.Invalid as err:
            _LOGGER.warning("Skipping an alert of the list: %s", err)
    hass.data[STORE_CACHE] = store
    return store


def describe(entry: dict[str, Any], language: str) -> dict[str, Any]:
    """Return a shared alert in one language, as the panel needs it."""
    texts = entry["text"]
    codes = (language, language.split("-", 1)[0], "en", *texts)
    text = next(texts[code] for code in codes if code in texts)
    alert = {**entry["alert"], **{key: text[key] for key in MESSAGE_TEXTS}}
    if alert["stop"]:
        stop_text = _MESSAGE_SCHEMA(text["stop"])
        alert["stop"] = {**alert["stop"], **stop_text}
    return {
        **{key: entry[key] for key in ("name", "version", "author", "category")},
        "display_name": text["name"],
        "description": text["description"],
        "devices": [
            {"key": key, "question": text["devices"][key], **device}
            for key, device in entry["devices"].items()
        ],
        "alert": alert,
    }


_MESSAGE_SCHEMA = vol.Schema(_MESSAGE_TEXTS)


def _share_trigger(trigger: dict[str, Any], key: str) -> dict[str, Any]:
    """Return a trigger without its device."""
    domain = trigger["entity_id"].split(".")[0]
    states = {
        name: ""
        if domain in PLACE_DOMAINS and trigger[name] not in PLACE_STATES
        else trigger[name]
        for name in ("from", "to")
    }
    return {
        "device": key,
        **states,
        "for": trigger["for"],
        "ask": domain not in FIXED_STATE_DOMAINS,
    }


def create_entry(
    alert: dict[str, Any], info: dict[str, Any], picture: str
) -> dict[str, Any]:
    """Return a saved alert as one to share, without the devices of this home.

    Others do not have its status icon, so only the picture of that is shared.
    """
    stop = alert["stop"]
    start_ids = [trigger["entity_id"] for trigger in alert["triggers"]]
    stop_ids = [trigger["entity_id"] for trigger in stop["triggers"]] if stop else []
    keys = {
        entity_id: f"device_{index}"
        for index, entity_id in enumerate(dict.fromkeys(start_ids + stop_ids), 1)
    }
    devices = {}
    for entity_id, key in keys.items():
        domain = entity_id.split(".")[0]
        domains = ON_OFF_DOMAINS if domain in ON_OFF_DOMAINS else (domain,)
        devices[key] = {
            "filter": [{"domain": item} for item in domains],
            "optional": entity_id not in start_ids,
        }
    # What is not shown is not shared either, since the user does not see it
    shown = MESSAGE_TEXTS if alert["kind"] == "message" else ("speech",)
    text = {
        "name": info["name"],
        "description": info["description"],
        "devices": {key: info["questions"].get(item, "") for item, key in keys.items()},
        **{key: alert[key] for key in shown},
    }
    look = {
        "kind": alert["kind"],
        "icon": {"message": alert["icon"], "icon": picture}.get(alert["kind"], ""),
        "status_icon": picture,
        **{key: alert[key] for key in ("timeout", "wake_screen", "urgent")},
        "triggers": [
            _share_trigger(trigger, keys[trigger["entity_id"]])
            for trigger in alert["triggers"]
        ],
        "stop": None,
    }
    if stop:
        shown = MESSAGE_TEXTS if stop["show"] else ("speech",)
        text["stop"] = {key: stop[key] for key in shown}
        look["stop"] = {
            "show": stop["show"],
            "after": stop["after"],
            "icon": stop["icon"] if stop["show"] else "",
            "timeout": stop["timeout"],
            "triggers": [
                _share_trigger(trigger, keys[trigger["entity_id"]])
                for trigger in stop["triggers"]
            ],
        }
    return ENTRY_SCHEMA(
        {
            "format": FORMAT,
            "name": slugify(info["name"])[:40].strip("_"),
            "version": FIRST_VERSION,
            "author": info["author"],
            "category": info["category"],
            "devices": devices,
            "text": {info["language"]: text},
            "alert": look,
        }
    )


@callback
def async_register_commands(hass: HomeAssistant) -> None:
    """Register the commands of the panel."""
    async_register_command(hass, handle_browse_alerts)
    async_register_command(hass, handle_check_alert)


@websocket_command(
    {vol.Required("type"): f"{DOMAIN}/alerts/browse", vol.Required("language"): str}
)
@require_admin
@async_response
async def handle_browse_alerts(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send the official alerts."""
    try:
        store = await async_get_alert_store(hass)
    except (ClientError, OSError, TimeoutError, ValueError) as err:
        connection.send_error(msg["id"], "not_loaded", str(err) or type(err).__name__)
        return
    connection.send_result(
        msg["id"],
        {
            "alerts": [describe(entry, msg["language"]) for entry in store.entries],
            "is_local": store.is_local,
        },
    )


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/alerts/check",
        vol.Required("content"): vol.All(str, vol.Length(max=MAX_SIZE)),
        vol.Required("language"): str,
    }
)
@require_admin
@async_response
async def handle_check_alert(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send what is in the file of a shared alert, if it is right."""
    try:
        content = await hass.async_add_executor_job(read_file, msg["content"])
        entry = ENTRY_SCHEMA(content)
    except (ValueError, vol.Invalid) as err:
        connection.send_error(msg["id"], "invalid_alert", str(err))
        return
    connection.send_result(msg["id"], describe(entry, msg["language"]))
