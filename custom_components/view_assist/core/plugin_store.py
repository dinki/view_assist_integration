"""Find, install and update the official plugins, which are kept on GitHub.

Only the list of plugins is downloaded, until the user installs one of them.
"""

import json
import logging
import re
import shutil
from base64 import b64encode
from dataclasses import dataclass, field
from pathlib import Path
from time import monotonic
from typing import Any
from urllib.parse import urlsplit

import voluptuous as vol
from aiohttp import ClientError, ClientTimeout
from awesomeversion import AwesomeVersion
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from ..const import DOMAIN, GITHUB_BRANCH, GITHUB_REPO, PLUGINS_GITHUB_PATH  # noqa: TID252
from .plugin_keys import describe_fill_in
from .plugin_setup import async_get_required
from .plugin_thumbnails import (
    PAGE_FILE,
    SCREENSHOT_FILE,
    find_thumbnail,
    get_thumbnail_time,
    read_page,
)
from .plugins import (
    CATEGORIES,
    OFFICIAL_DIR,
    OTHER_CATEGORY,
    OWN_DIR,
    REQUIREMENTS_SCHEMA,
    STATE_DIR,
    PluginEditError,
    ViewAssistPlugin,
    get_plugins_root,
    load_plugin,
)

_LOGGER = logging.getLogger(__name__)

STORE_URL = f"https://raw.githubusercontent.com/{GITHUB_REPO}/{GITHUB_BRANCH}/{PLUGINS_GITHUB_PATH}"
# A local copy of the folder on GitHub is used instead, to try plugins before they are there
LOCAL_DIR = "catalog"
INDEX_FILE = "index.json"
DOWNLOAD_DIR = "download"
STORE_CACHE = f"{DOMAIN}_plugin_store"
KEEP_SECONDS = 5 * 60
TIMEOUT = ClientTimeout(total=20)
MAX_EXAMPLES = 4
MAX_FILE_SIZE = 512 * 1024
MAX_SCREENSHOT_SIZE = 3 * 1024 * 1024
CHOICES = re.compile(r"[\[(]([^\[\]()|]*)[^\[\]()]*[\])]")
DOUBLE_WORD = re.compile(r"\b(\w+)(?: \1\b)+", re.IGNORECASE)
PNG_START = b"\x89PNG\r\n\x1a\n"
# Nothing else is ever downloaded into a plugin's folder
FILE_NAME = re.compile(
    r"plugin\.yaml|template\.html|view\.yaml|sentences/[A-Za-z]{2,3}(-[A-Za-z]+)?\.yaml"
)

ENTRY_SCHEMA = vol.Schema(
    {
        vol.Required("name"): cv.slug,
        vol.Required("version"): vol.All(str, vol.Length(min=1)),
        vol.Required("author"): str,
        vol.Required("category"): vol.Any(vol.In(CATEGORIES), lambda _: OTHER_CATEGORY),
        vol.Required("text"): {
            str: vol.Schema(
                {
                    vol.Required("name"): str,
                    vol.Optional("description", default=""): str,
                    vol.Optional("examples", default=list): [str],
                    # What the user has to fill in, such as an API key
                    vol.Optional("fill_in", default=list): [
                        vol.Schema(
                            {
                                vol.Required("name"): str,
                                vol.Optional("description", default=""): str,
                                vol.Optional("is_key", default=False): bool,
                            },
                            extra=vol.REMOVE_EXTRA,
                        )
                    ],
                },
                extra=vol.REMOVE_EXTRA,
            )
        },
        vol.Optional("requirements", default=list): REQUIREMENTS_SCHEMA,
        vol.Optional("websites", default=list): [str],
        vol.Optional("integration", default=""): str,
        vol.Optional("action", default=""): str,
        vol.Optional("has_view", default=False): bool,
        vol.Optional("has_screenshot", default=False): bool,
        vol.Required("files"): vol.All(
            [vol.All(str, lambda name: _check_file_name(name))],
            vol.Length(min=2, max=60),
        ),
    },
    # Newer lists may tell more
    extra=vol.REMOVE_EXTRA,
)


def _check_file_name(name: str) -> str:
    """Return a file's name if it can be part of a plugin."""
    if not FILE_NAME.fullmatch(name):
        raise vol.Invalid(f"{name} cannot be part of a plugin")
    return name


@dataclass
class Store:
    """The plugins that can be installed."""

    entries: dict[str, dict[str, Any]] = field(default_factory=dict)
    is_local: bool = False
    time: float = 0


def _get_local_dir(hass: HomeAssistant) -> Path | None:
    """Return the folder with a local copy, if there is one."""
    folder = get_plugins_root(hass) / LOCAL_DIR
    return folder if (folder / INDEX_FILE).is_file() else None


async def _async_fetch(
    hass: HomeAssistant, folder: Path | None, name: str, max_size: int = MAX_FILE_SIZE
) -> bytes:
    """Return a file of the store."""
    if folder:
        return await hass.async_add_executor_job((folder / name).read_bytes)
    session = async_get_clientsession(hass)
    async with session.get(f"{STORE_URL}/{name}", timeout=TIMEOUT) as result:
        result.raise_for_status()
        content = bytearray()
        async for chunk in result.content.iter_chunked(65536):
            content += chunk
            if len(content) > max_size:
                raise ValueError(f"{name} is too big")
    return bytes(content)


async def async_get_store(hass: HomeAssistant) -> Store:
    """Return the plugins that can be installed."""
    folder = await hass.async_add_executor_job(_get_local_dir, hass)
    store: Store | None = hass.data.get(STORE_CACHE)
    if store and not folder and not store.is_local:
        if monotonic() < store.time + KEEP_SECONDS:
            return store
    content = json.loads(await _async_fetch(hass, folder, INDEX_FILE))
    if not isinstance(content, dict) or not isinstance(content.get("plugins"), list):
        raise ValueError("The list of plugins has a mistake")  # noqa: TRY004
    store = Store(is_local=bool(folder), time=monotonic())
    for item in content["plugins"]:
        try:
            entry = ENTRY_SCHEMA(item)
        except vol.Invalid as err:
            _LOGGER.warning("Skipping a plugin of the store: %s", err)
            continue
        store.entries[entry["name"]] = entry
    hass.data[STORE_CACHE] = store
    return store


def _is_newer(version: str, installed: str) -> bool:
    """Return if a version is newer than the one that is installed."""
    try:
        return AwesomeVersion(version) > AwesomeVersion(installed)
    except Exception:  # noqa: BLE001
        # They cannot be compared, such as a date and a number
        return version != installed


async def async_describe_store(
    hass: HomeAssistant, store: Store, plugins: list[ViewAssistPlugin]
) -> list[dict[str, Any]]:
    """Return the plugins that can be installed, as the panel needs them."""
    installed = {plugin.name: plugin for plugin in plugins}
    language = hass.config.language
    result = []
    for name, entry in store.entries.items():
        plugin = installed.get(name)
        texts = entry["text"]
        codes = (language, language.split("-", 1)[0], "en", *texts)
        text = next((texts[code] for code in codes if code in texts), None)
        fill_in = text["fill_in"] if text else []
        has_key = any(item["is_key"] for item in fill_in)
        is_official = plugin is not None and not plugin.is_own
        result.append(
            {
                **{key: entry[key] for key in entry if key not in ("text", "files")},
                "display_name": text["name"] if text else name,
                "description": text["description"] if text else "",
                "examples": text["examples"] if text else [],
                "fill_in": fill_in,
                "needs_key": has_key,
                "needs_details": bool(fill_in) and not has_key,
                "is_filled_in": is_official
                and describe_fill_in(plugin)["is_filled_in"],
                "needs": await async_get_required(hass, entry["requirements"]),
                "installed_version": plugin.version if is_official else None,
                "has_update": is_official
                and _is_newer(entry["version"], plugin.version),
                # The user made one with the same name, which stays
                "is_taken": plugin is not None and plugin.is_own,
            }
        )
    return result


def _find_websites(value: Any) -> set[str]:
    """Return the websites in a plugin's settings."""
    if isinstance(value, dict):
        value = list(value.values())
    if isinstance(value, list):
        return {website for item in value for website in _find_websites(item)}
    if isinstance(value, str) and value.startswith("https://"):
        return {urlsplit(value).netloc}
    return set()


def _simplify(sentence: str, words: dict[str, str]) -> str:
    """Return a sentence template as someone could say it."""
    # The first choice of each group, with the optional words
    while (simple := CHOICES.sub(r"\1", sentence)) != sentence:
        sentence = simple
    sentence = re.sub(
        r"\{([^{}:]+)[^{}]*\}", lambda match: words.get(match[1], match[1]), sentence
    )
    # Such as "the the", from optional words that follow each other
    return DOUBLE_WORD.sub(r"\1", " ".join(sentence.split()))


def get_installed_details(plugin: ViewAssistPlugin, language: str) -> dict[str, Any]:
    """Return what is shown on the page about a plugin that is installed."""
    codes = (language, language.split("-", 1)[0], "en", *plugin.sentences)
    code = next((code for code in codes if code in plugin.sentences), language)
    examples = plugin.text.get("examples")
    if not isinstance(examples, list):
        words = {
            name: next(iter(found.values()))["names"][0]
            for name, found in plugin.get_words(code).items()
            if found
        }
        intents = plugin.sentences.get(code, {}).get("intents") or {}
        examples = [
            _simplify(sentence, words)
            for intent in intents.values()
            for block in intent.get("data") or []
            for sentence in block.get("sentences") or []
        ]
    return {
        "examples": [str(example) for example in examples[:MAX_EXAMPLES]],
        **describe_fill_in(plugin),
        "websites": sorted(_find_websites([plugin.url, plugin.words])),
        # Changes with the picture, or is 0 without one
        "screenshot": get_thumbnail_time(plugin),
    }


def read_screenshot(plugin: ViewAssistPlugin) -> dict[str, Any]:
    """Return the picture of an installed plugin, which is an image or a page."""
    if not (file := find_thumbnail(plugin)):
        raise ValueError("There is no screenshot")
    if file.name == PAGE_FILE:
        return {"page": read_page(file)}
    if file.stat().st_size > MAX_SCREENSHOT_SIZE:
        raise ValueError("The screenshot is too big")
    return {"image": _encode_screenshot(file.read_bytes())}


def _encode_screenshot(image: bytes) -> str:
    """Return a screenshot as text, if it is one."""
    if not image.startswith(PNG_START):
        raise ValueError("The screenshot is not a PNG picture")
    return b64encode(image).decode()


async def async_get_screenshot(hass: HomeAssistant, name: str) -> str:
    """Return the screenshot of a plugin that can be installed, as text."""
    store = await async_get_store(hass)
    if not (entry := store.entries.get(name)) or not entry["has_screenshot"]:
        raise ValueError("There is no screenshot")
    folder = await hass.async_add_executor_job(_get_local_dir, hass)
    image = await _async_fetch(
        hass, folder, f"{name}/{SCREENSHOT_FILE}", MAX_SCREENSHOT_SIZE
    )
    return _encode_screenshot(image)


async def async_download_plugin(
    hass: HomeAssistant, name: str, version: str
) -> dict[str, bytes]:
    """Return the files of a plugin, if it still has the version that was shown."""
    try:
        store = await async_get_store(hass)
        entry = store.entries.get(name)
        if not entry or entry["version"] != version:
            raise ValueError("The plugin has changed. Open the list again")
        folder = await hass.async_add_executor_job(_get_local_dir, hass)
        files = {
            file: await _async_fetch(hass, folder, f"{name}/{file}")
            for file in entry["files"]
        }
        if entry["has_screenshot"]:
            image = await _async_fetch(
                hass, folder, f"{name}/{SCREENSHOT_FILE}", MAX_SCREENSHOT_SIZE
            )
            if image.startswith(PNG_START):
                files[SCREENSHOT_FILE] = image
        return files
    except (ClientError, OSError, TimeoutError, ValueError) as err:
        raise PluginEditError("plugin", str(err) or type(err).__name__) from err


def install_plugin(
    root: Path, name: str, version: str, files: dict[str, bytes], language: str
) -> None:
    """Put a downloaded plugin in its place, but only once all of it is right."""
    if (root / OWN_DIR / name).exists():
        raise PluginEditError("plugin", "You have your own plugin with this name")
    downloads = root / STATE_DIR / DOWNLOAD_DIR
    shutil.rmtree(downloads, ignore_errors=True)
    new, old = downloads / "new" / name, downloads / "old" / name
    target = root / OFFICIAL_DIR / name
    try:
        for file, content in files.items():
            (new / file).parent.mkdir(parents=True, exist_ok=True)
            (new / file).write_bytes(content)
        plugin = load_plugin(root, new, language, with_edits=False)
        if plugin.version != version:
            raise ValueError(f"It is version {plugin.version}, not {version}")
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists():
            old.parent.mkdir(parents=True)
            target.rename(old)
        try:
            new.rename(target)
        except OSError:
            if old.exists():
                old.rename(target)
            raise
    except (
        HomeAssistantError,
        OSError,
        TypeError,
        AttributeError,
        ValueError,
        vol.Invalid,
    ) as err:
        raise PluginEditError("plugin", str(err)) from err
    finally:
        shutil.rmtree(downloads, ignore_errors=True)
