"""Load, edit and answer View Assist plugins.

A plugin is a folder with a plugin.yaml, a template.html and
sentences/<language>.yaml. Everything spoken or shown is written in the sentence
file. Plugins contain no Python.

In <config>/view_assist/plugins:
  official/  the authors' plugins, which are never changed here
  mine/      the user's own plugins
  edits/     the user's changes to the official ones, and every plugin's settings
  data/      what View Assist finds and makes for plugins, which can be made again
"""

import asyncio
import hashlib
import json
import logging
import re
import shutil
from collections.abc import Callable
from contextlib import suppress
from dataclasses import dataclass, field, replace
from functools import partial
from html import escape
from pathlib import Path
from typing import Any, override

import voluptuous as vol
import yaml
from aiohttp import ClientError
from hassil.parse_expression import parse_sentence
from hassil.parser import ParseError
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, TemplateError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.intent import Intent
from homeassistant.helpers.selector import selector
from homeassistant.helpers.template import Template
from homeassistant.util.yaml import dump, load_yaml_dict

from ..const import DOMAIN  # noqa: TID252
from ..typed import DISPLAY_DEVICE_TYPES  # noqa: TID252
from .intent_handlers import (
    IntentOverrideHandler,
    IntentOverrideResponse,
    VAIntentResponseErrorCode,
)
from .plugin_credit import (
    CREDIT_SCHEMA,
    add_credit,
    async_get_credit_logo,
    find_source,
    make_room,
)
from .plugin_data import async_get_data, async_get_entity_data, quiet
from .plugin_entries import PICK_SCHEMA, pick_entry
from .plugin_game import GAME_SCHEMA, get_example_state
from .plugin_keys import (
    HEADERS_SCHEMA,
    SAVED_KEY,
    check_source,
    check_source_url,
    check_value,
    fill_source,
    hide_keys,
    is_key,
    merge_key,
)
from .plugin_pictures import use_downloaded_pictures
from .plugin_words import (
    PLACEHOLDER,
    WORD_CHOICES_SCHEMA,
    WORDS_SCHEMA,
    async_get_details,
    build_words,
    clean_name,
)

_LOGGER = logging.getLogger(__name__)

# The entry that each plugin picked last, so that it is not picked twice in a row
LAST_ENTRIES = f"{DOMAIN}_plugin_last_entries"

# Held while plugins are saved or loaded again
PLUGIN_LOCK = asyncio.Lock()
PLUGINS_ROOT = "plugins"
OFFICIAL_DIR = "official"
OWN_DIR = "mine"
EDITS_DIR = "edits"
EDITS_FILE = "edits.yaml"
STATE_DIR = "data"
INTENT_PREFIX = "ViewAssistPlugin"
SENTENCE_LINK_PREFIX = "view_assist_plugin_"
FALLBACK_LANGUAGE = "en"

# Lists that Home Assistant offers to every sentence
BUILT_IN_LISTS = {"name", "area", "floor"}
SENTENCE_REFERENCE = re.compile(r"\{([^}:]+)[^}]*\}|<([^>]+)>")
# How a sentence file words the answers, the one for each mistake first
TAG = re.compile(r"{%-?\s*(\w+)\s*(.*?)\s*-?%}", re.DOTALL)
NO_DISPLAY = "slots.error == 'incompatible_device'"
ERROR = "slots.error is defined"
# For a device with a display, where the answer can be seen
HAS_SCREEN = "slots.has_screen"
# Conditions for answers, as they are written and then read back
FIELD = r"[A-Za-z_]\w*(?:\.\w+|\[\d+\])*"
COMPARISONS = {
    "is": ('slots.{} | default("") | string | lower == {}', '"(?P<value>.*)"'),
    "is_not": ('slots.{} | default("") | string | lower != {}', '"(?P<value>.*)"'),
    "above": ("slots.{} | float(-1e99) > {}", r"(?P<value>-?\d+(?:\.\d+)?)"),
    "below": ("slots.{} | float(1e99) < {}", r"(?P<value>-?\d+(?:\.\d+)?)"),
}

_LINK = vol.All(cv.url, vol.Match(r"^https://"))
_TEXT = vol.All(cv.string, vol.Strip, vol.Length(min=1))

# Codes, as the words people see are in the translation files
OTHER_CATEGORY = "other"
CATEGORIES = [
    "fun",
    "sports",
    "news",
    "knowledge",
    "weather",
    "finance",
    "home",
    OTHER_CATEGORY,
]

ACTION_SCHEMA = {
    vol.Required("name"): cv.service,
    vol.Optional("data", default=dict): {cv.string: cv.string},
}
REQUIREMENTS_SCHEMA = [
    {
        vol.Required("type"): vol.In(["integration", "card"]),
        # The domain of an integration, or the file name of a card
        vol.Required("id"): vol.All(_TEXT, vol.Match(r"^[\w.-]+$")),
        vol.Required("name"): _TEXT,
        vol.Required("url"): _LINK,
    }
]

LAYOUT_SCHEMA = vol.Schema({str: vol.Any(str, int, [str, int, dict])})
PLUGIN_SCHEMA = vol.Schema(
    {
        vol.Required("name"): cv.slug,
        vol.Required("version"): _TEXT,
        vol.Required("author"): _TEXT,
        # One that is not known here must not stop a plugin from working
        vol.Optional("category", default=OTHER_CATEGORY): lambda value: (
            value if value in CATEGORIES else OTHER_CATEGORY
        ),
        vol.Optional("view", default="plugin"): cv.slug,
        vol.Optional("show_header", default=True): bool,
        # Without the card around it, so that a picture can reach the edges
        vol.Optional("full_screen", default=False): bool,
        # Whether it is only worth asking for on a device with a display
        vol.Optional("needs_screen", default=False): bool,
        # A website, or an entity that an action can update first. A game has neither
        vol.Optional("source"): vol.Any(
            {
                # A setting can be used in both, such as an API key
                vol.Required("url"): check_source_url,
                vol.Optional("headers", default=dict): HEADERS_SCHEMA,
                vol.Optional("keep_seconds", default=60): cv.positive_int,
            },
            {
                vol.Optional("entity", default=""): vol.Any("", cv.entity_id),
                vol.Optional("integration", default=""): vol.Any("", cv.slug),
                vol.Optional("action"): ACTION_SCHEMA,
            },
        ),
        vol.Optional("game"): GAME_SCHEMA,
        # Which entry of a list goes on top
        vol.Optional("pick", default=dict): PICK_SCHEMA,
        # Shows where the data comes from. Its text is in the sentence file
        vol.Optional("credit", default=dict): CREDIT_SCHEMA,
        # The choices that the panel wrote template.html with
        vol.Optional("layout", default=dict): LAYOUT_SCHEMA,
        vol.Optional("words", default=dict): WORDS_SCHEMA,
        vol.Optional("requirements", default=list): REQUIREMENTS_SCHEMA,
        vol.Optional("variables", default=dict): dict,
        vol.Optional("settings", default=dict): {
            cv.slug: {
                vol.Required("default"): object,
                vol.Required("selector"): dict,
            }
        },
    }
)

EDITABLE_KEYS = (
    "view",
    "show_header",
    "full_screen",
    "needs_screen",
    "url",
    "keep_seconds",
    "entity",
    "pick",
    "credit",
)
EDITS_SCHEMA = vol.Schema(
    {
        vol.Optional("enabled", default=True): bool,
        vol.Optional("settings", default=dict): {str: object},
        vol.Optional("view"): cv.slug,
        vol.Optional("show_header"): bool,
        vol.Optional("full_screen"): bool,
        vol.Optional("needs_screen"): bool,
        vol.Optional("url"): check_source_url,
        vol.Optional("keep_seconds"): cv.positive_int,
        vol.Optional("entity"): vol.Any("", cv.entity_id),
        vol.Optional("pick"): PICK_SCHEMA,
        vol.Optional("credit"): CREDIT_SCHEMA,
        vol.Optional("words", default=dict): WORD_CHOICES_SCHEMA,
        # The action and view that the user has agreed to
        vol.Optional("allowed", default=""): cv.string,
    }
)


# What can go wrong while getting and showing data. Home Assistant's own errors include
# those of templates and of actions
SOURCE_ERRORS = (ClientError, TimeoutError, ValueError, HomeAssistantError, vol.Invalid)


def _get_check(template: str) -> str:
    """Return a code that shows if HTML has changed."""
    return hashlib.sha256(template.strip().encode()).hexdigest()[:16]


class PluginEditError(Exception):
    """Raised when a change to a plugin is not valid."""

    def __init__(self, field_name: str, message: str = "") -> None:
        """Initialise."""
        super().__init__(message or field_name)
        self.field = field_name
        self.message = message


@dataclass
class ViewAssistPlugin:
    """A plugin read from its folder, with the user's changes."""

    name: str
    author: str
    version: str
    category: str
    view: str
    show_header: bool
    needs_screen: bool
    url: str
    keep_seconds: int
    template: str
    path: Path
    edits_path: Path
    is_own: bool
    enabled: bool
    is_changed: bool
    full_screen: bool = False
    pick: dict[str, Any] = field(default_factory=lambda: PICK_SCHEMA({}))
    credit: dict[str, Any] = field(default_factory=lambda: CREDIT_SCHEMA({}))
    layout: dict[str, Any] = field(default_factory=dict)
    variables: dict[str, Any] = field(default_factory=dict)
    setting_options: dict[str, Any] = field(default_factory=dict)
    settings: dict[str, Any] = field(default_factory=dict)
    headers: dict[str, str] = field(default_factory=dict)
    # The user's API keys, which must not get into the log
    keys: dict[str, str] = field(default_factory=dict, repr=False)
    sentences: dict[str, dict[str, Any]] = field(default_factory=dict)
    text: dict[str, Any] = field(default_factory=dict)
    entity: str = ""
    integration: str = ""
    action: dict[str, Any] | None = None
    game: dict[str, Any] | None = None
    words: dict[str, Any] = field(default_factory=dict)
    word_choices: dict[str, Any] = field(default_factory=dict)
    requirements: list[dict[str, str]] = field(default_factory=list)
    own_view: dict[str, Any] | None = None
    allowed: str = ""
    # What View Assist has found for it, such as the words
    state: dict[str, Any] = field(default_factory=dict)
    needs: list[dict[str, Any]] = field(default_factory=list)

    @property
    def permission(self) -> str:
        """Return a code for what it can do to the home, or nothing."""
        if not self.action and not self.own_view:
            return ""
        text = json.dumps([self.action, self.own_view], sort_keys=True)
        return hashlib.sha256(text.encode()).hexdigest()[:16]

    @property
    def is_allowed(self) -> bool:
        """Return if the user agreed to what it does. They made their own plugins."""
        return self.is_own or self.allowed == self.permission

    @property
    def is_ready(self) -> bool:
        """Return if everything it needs is there."""
        return all(need["status"] == "ready" for need in self.needs)

    def get_words(self, language: str) -> dict[str, dict[str, dict[str, Any]]]:
        """Return every word that can be said."""
        return build_words(
            self.words,
            self.word_choices,
            self.state.get("words", {}),
            read_typed_words(self, language),
        )

    @property
    def intent_type(self) -> str:
        """Return the intent name the sentence files must use."""
        return get_intent_type(self.name)

    @property
    def _source(self) -> dict[str, Any]:
        """Return where the data comes from, as it is written in plugin.yaml."""
        if self.url:
            return {
                "url": self.url,
                **({"headers": self.headers} if self.headers else {}),
                "keep_seconds": self.keep_seconds,
            }
        return {
            "entity": self.entity,
            "integration": self.integration,
            **({"action": self.action} if self.action else {}),
        }

    @property
    def config(self) -> dict[str, Any]:
        """Return the contents of plugin.yaml."""
        return {
            "name": self.name,
            "version": self.version,
            "author": self.author,
            "category": self.category,
            "view": self.view,
            "show_header": self.show_header,
            "full_screen": self.full_screen,
            "needs_screen": self.needs_screen,
            **({"game": self.game} if self.game else {"source": self._source}),
            **({"pick": self.pick} if self.pick != PICK_SCHEMA({}) else {}),
            **({"credit": self.credit} if self.credit != CREDIT_SCHEMA({}) else {}),
            **(
                {"layout": self.layout | {"check": _get_check(self.template)}}
                if self.layout
                else {}
            ),
            **({"words": self.words} if self.words else {}),
            **({"requirements": self.requirements} if self.requirements else {}),
            "variables": self.variables,
            "settings": self.setting_options,
        }

    def get_sentence_file(self, language: str) -> Path | None:
        """Return the sentence file to use, which may be the user's."""
        for path in (self.edits_path, self.path):
            file = path / "sentences" / f"{language}.yaml"
            if file.exists():
                return file
        return None


def get_intent_type(name: str) -> str:
    """Return the intent name for a plugin name."""
    return INTENT_PREFIX + "".join(part.capitalize() for part in name.split("_"))


def _plain(value: Any) -> Any:
    """Return loaded YAML without the notes on where it came from."""
    return json.loads(json.dumps(value))


class _TextDumper(yaml.SafeDumper):
    """Writes a text with several lines as it is, so it is easy to translate."""


_TextDumper.add_representer(
    str,
    lambda dumper, value: dumper.represent_scalar(
        "tag:yaml.org,2002:str", value, style="|" if "\n" in value else None
    ),
)


def dump_text(content: dict[str, Any]) -> str:
    """Return a sentence file."""
    return yaml.dump(
        _plain(content),
        Dumper=_TextDumper,
        allow_unicode=True,
        sort_keys=False,
        default_flow_style=False,
        width=1000,
    )


def _get_text(
    sentences: dict[str, dict[str, Any]], name: str, language: str
) -> dict[str, Any]:
    """Return the words shown on screen, in English if not translated."""
    for code in (language, language.split("-", 1)[0], FALLBACK_LANGUAGE):
        if code in sentences:
            return (sentences[code].get("text") or {}).get(name) or {}
    return {}


def read_own_view(text: str) -> dict[str, Any]:
    """Return a dashboard view from its code."""
    try:
        # Without Home Assistant's own tags, which can read other files
        view = yaml.safe_load(text)
    except yaml.YAMLError as err:
        raise ValueError(f"The view has a mistake: {err}") from err
    if not isinstance(view, dict) or not isinstance(view.get("cards"), list):
        raise ValueError("The view must have cards")
    view = _plain(view)
    try:
        cv.slug(view.get("path"))
    except vol.Invalid as err:
        raise ValueError("The view must have a path") from err
    return view


def _read_state(file: Path) -> dict[str, Any]:
    """Return what View Assist found before. It can always be found again."""
    try:
        state = json.loads(file.read_text(encoding="utf-8"))
    except OSError, ValueError:
        return {}
    return state if isinstance(state, dict) else {}


def write_state(plugin: ViewAssistPlugin) -> None:
    """Save what View Assist found for a plugin."""
    root = plugin.edits_path.parent.parent
    _write(root / STATE_DIR / f"{plugin.name}.json", json.dumps(plugin.state))


def load_plugin(
    root: Path, path: Path, language: str, with_edits: bool = True
) -> ViewAssistPlugin:
    """Load one plugin folder."""
    config = PLUGIN_SCHEMA(_plain(load_yaml_dict(str(path / "plugin.yaml"))))
    if config["name"] != path.name:
        raise vol.Invalid(f"name must match the folder name {path.name}")
    is_own = path.parent.name == OWN_DIR
    edits_path = root / EDITS_DIR / path.name
    edits = EDITS_SCHEMA({})
    if with_edits and (edits_path / EDITS_FILE).exists():
        edits = EDITS_SCHEMA(_plain(load_yaml_dict(str(edits_path / EDITS_FILE))))

    files = {file.stem: file for file in path.glob("sentences/*.yaml")}
    template = path / "template.html"
    own_view = path / "view.yaml"
    if ("source" in config) == ("game" in config):
        raise vol.Invalid("a plugin needs either a source or a game")
    source = config.get("source", {})
    state_file = root / STATE_DIR / f"{path.name}.json"
    changed = any(key in edits for key in EDITABLE_KEYS)
    if with_edits and not is_own:
        edited_files = {file.stem: file for file in edits_path.glob("sentences/*.yaml")}
        files |= edited_files
        changed = changed or bool(edited_files)
        if (edits_path / template.name).exists():
            template = edits_path / template.name
            changed = True

    sentences = {
        code: _plain(load_yaml_dict(str(file))) for code, file in sorted(files.items())
    }
    options = config["settings"]
    if "url" in source:
        check_source(edits.get("url", source["url"]), source["headers"], options)
    # A plugin with a view of its own has no HTML
    html = template.read_text(encoding="utf-8") if template.exists() else ""
    # The choices do not fit HTML that was changed by hand
    layout = config["layout"]
    if layout.pop("check", None) != _get_check(html):
        layout = {}
    return ViewAssistPlugin(
        name=config["name"],
        author=config["author"],
        version=config["version"],
        category=config["category"],
        view=edits.get("view", config["view"]),
        show_header=edits.get("show_header", config["show_header"]),
        full_screen=edits.get("full_screen", config["full_screen"]),
        needs_screen=edits.get("needs_screen", config["needs_screen"]),
        url=edits.get("url", source["url"]) if "url" in source else "",
        keep_seconds=edits.get("keep_seconds", source.get("keep_seconds", 0)),
        template=html,
        layout=layout,
        path=path,
        edits_path=edits_path,
        is_own=is_own,
        enabled=edits["enabled"],
        is_changed=changed,
        variables=config["variables"],
        setting_options=options,
        # A setting the author has since removed is ignored
        settings={
            # A key is kept apart, so there is none yet
            key: ""
            if is_key(option)
            else edits["settings"].get(key, option["default"])
            for key, option in options.items()
        },
        headers=source.get("headers", {}),
        sentences=sentences,
        text=_get_text(sentences, config["name"], language),
        entity=edits.get("entity", source.get("entity", "")),
        pick=edits.get("pick", config["pick"]),
        credit=edits.get("credit", config["credit"]),
        integration=source.get("integration", ""),
        action=source.get("action"),
        game=config.get("game"),
        words=config["words"],
        word_choices=edits["words"],
        requirements=config["requirements"],
        own_view=read_own_view(own_view.read_text(encoding="utf-8"))
        if own_view.exists()
        else None,
        allowed=edits["allowed"],
        state=_read_state(state_file),
    )


def get_plugins_root(hass: HomeAssistant) -> Path:
    """Return the folder that holds everything of the plugins."""
    return Path(hass.config.path(DOMAIN, PLUGINS_ROOT))


def get_plugin_files(root: Path) -> dict[str, tuple[int, int]]:
    """Return the files of all plugins with their time and size, to see changes."""
    files = {}
    for folder in (OFFICIAL_DIR, OWN_DIR, EDITS_DIR):
        for file in (root / folder).rglob("*"):
            # Text editors keep other files next to these for a moment
            if file.suffix in (".yaml", ".html") and not file.name.startswith("."):
                with suppress(OSError):
                    stat = file.stat()
                    files[str(file)] = (stat.st_mtime_ns, stat.st_size)
    return files


def load_plugins(
    root: Path, language: str
) -> tuple[list[ViewAssistPlugin], dict[str, str]]:
    """Load every valid plugin, and return why any others were skipped."""
    plugins: dict[str, ViewAssistPlugin] = {}
    errors = {}
    for folder in (OFFICIAL_DIR, OWN_DIR):
        for file in sorted((root / folder).glob("*/plugin.yaml")):
            name = file.parent.name
            try:
                if name in plugins:
                    raise vol.Invalid("another plugin has the same name")
                plugins[name] = load_plugin(root, file.parent, language)
            except (
                HomeAssistantError,
                OSError,
                TypeError,
                AttributeError,
                ValueError,
                vol.Invalid,
            ) as err:
                errors[f"{folder}/{name}"] = str(err)
    return list(plugins.values()), errors


def _get_word_sentences(plugin: ViewAssistPlugin, language: str) -> dict[str, Any]:
    """Return the sentence file with every word that can be said.

    Home Assistant shares lists between all sentence files, so they get a longer name.
    """
    content = _plain(plugin.sentences[language])

    def rename(value: Any) -> Any:
        if isinstance(value, list):
            return [rename(item) for item in value]
        if isinstance(value, dict):
            return {key: rename(item) for key, item in value.items()}
        if not isinstance(value, str):
            return value
        return PLACEHOLDER.sub(
            lambda match: (
                f"{{{SENTENCE_LINK_PREFIX}{plugin.name}_{match[1]}:{match[1]}}}"
                if match[1] in plugin.words
                else match[0]
            ),
            value,
        )

    for section in ("intents", "expansion_rules"):
        if section in content:
            content[section] = rename(content[section])
    lists = content.setdefault("lists", {})
    for name, words in plugin.get_words(language).items():
        lists.pop(name, None)
        lists[f"{SENTENCE_LINK_PREFIX}{plugin.name}_{name}"] = {
            "values": [
                {"in": text, "out": key}
                for key, word in words.items()
                for text in word["names"]
            ]
        }
    return content


def sync_sentence_links(
    path: Path, plugins: list[ViewAssistPlugin], language: str
) -> None:
    """Link the sentence files of the plugins that are on, and unlink the others."""
    wanted = {}
    for plugin in plugins:
        file = plugin.get_sentence_file(language)
        if not plugin.enabled or not plugin.is_ready or not file:
            continue
        if plugin.words:
            root = plugin.edits_path.parent.parent
            file = root / STATE_DIR / "sentences" / f"{plugin.name}.{language}.yaml"
            _write(file, dump(_get_word_sentences(plugin, language)))
        wanted[f"{SENTENCE_LINK_PREFIX}{plugin.name}.yaml"] = file
    for link in path.glob(f"{SENTENCE_LINK_PREFIX}*.yaml"):
        if link.is_symlink() and wanted.get(link.name) != link.readlink():
            link.unlink()
    for name, file in wanted.items():
        link = path / name
        if not link.is_symlink() and not link.exists():
            link.symlink_to(file)


def _read_branches(text: str) -> list[tuple[str, str]] | None:
    """Return the conditions and texts of an answer that is one if block."""
    branches: list[tuple[str, str]] = []
    depth = start = 0
    condition = None
    for match in TAG.finditer(text):
        tag = match[1]
        if tag == "if":
            depth += 1
            if depth > 1:
                continue
            if condition is not None or text[: match.start()].strip():
                return None
        elif tag == "endif":
            depth -= 1
            if depth:
                continue
        elif tag not in ("elif", "else") or depth != 1:
            continue
        if condition is not None:
            branches.append((condition, text[start : match.start()].strip()))
        condition = match[2].replace('"incompatible_device"', "'incompatible_device'")
        start = match.end()
        if tag == "endif":
            return None if text[start:].strip() or branches[-1][0] else branches
    return None


def write_condition(answer: dict[str, str]) -> str:
    """Return the condition for an answer."""
    value = answer["value"].strip()
    if answer["compare"] in ("is", "is_not"):
        value = json.dumps(value.lower(), ensure_ascii=False)
    return COMPARISONS[answer["compare"]][0].format(answer["field"], value)


def _read_condition(condition: str) -> dict[str, str] | None:
    """Return the parts of a condition that the panel can edit."""
    for compare, (text, value) in COMPARISONS.items():
        before, middle, _ = text.split("{}")
        pattern = f"{re.escape(before)}(?P<field>{FIELD}){re.escape(middle)}{value}"
        if match := re.fullmatch(pattern, condition):
            found = match["value"]
            if compare in ("is", "is_not"):
                found = json.loads(f'"{found}"')
            return {"field": match["field"], "compare": compare, "value": found}
    return None


def _read_reply(text: str) -> dict[str, Any] | None:
    """Return the answers in a sentence file, or None if it has other logic."""
    if not (branches := _read_branches(text)):
        return None
    result: dict[str, Any] = {
        "no_display": "",
        "on_screen": None,
        "answers": [],
        "reply": branches[-1][1],
    }
    if branches[0][0] == NO_DISPLAY:
        result["no_display"] = branches.pop(0)[1]
    if branches[0][0] != ERROR or "{% if" in branches[0][1]:
        return None
    result["error"] = branches.pop(0)[1]
    if branches[0][0] == HAS_SCREEN:
        result["on_screen"] = branches.pop(0)[1]
    for condition, reply in branches[:-1]:
        if not (answer := _read_condition(condition)):
            return None
        result["answers"].append({**answer, "reply": reply})
    return result


def _write_reply(voice: dict[str, Any]) -> str:
    """Return the answers as they are in a sentence file."""
    branches = [(ERROR, voice["error"])]
    if voice["no_display"]:
        branches.insert(0, (NO_DISPLAY, voice["no_display"]))
    if voice["on_screen"] is not None:
        branches.append((HAS_SCREEN, voice["on_screen"]))
    branches += [
        (write_condition(answer), answer["reply"]) for answer in voice["answers"]
    ]
    # A line with only spaces would make the file hard to read
    text = "".join(
        f"{{% {'elif' if index else 'if'} {condition} %}}\n"
        + (f"  {reply}\n" if reply else "")
        for index, (condition, reply) in enumerate(branches)
    )
    return f"{text}{{% else %}}\n  {voice['reply']}\n{{% endif %}}\n"


def read_typed_words(
    plugin: ViewAssistPlugin, language: str
) -> dict[str, list[dict[str, str]]]:
    """Return the words that the author typed, as {"in": name, "out": id}."""
    lists = plugin.sentences.get(language, {}).get("lists") or {}
    result = {}
    for name in plugin.words:
        values = (lists.get(name) or {}).get("values") or []
        result[name] = [
            {"in": str(value["in"]), "out": str(value["out"])}
            if isinstance(value, dict)
            else {"in": str(value), "out": str(value)}
            for value in values
        ]
    return result


def read_voice(plugin: ViewAssistPlugin, language: str) -> dict[str, Any] | None:
    """Return the words the panel can edit, or None if the file is not that simple."""
    content = plugin.sentences[language]
    try:
        ((intent, intent_data),) = content["intents"].items()
        (block,) = intent_data["data"]
        reply = _read_reply(content["responses"]["intents"][intent]["default"])
        if intent != plugin.intent_type or not reply:
            return None
        text = (content.get("text") or {}).get(plugin.name) or {}
        return {
            "name": text.get("name", ""),
            "description": text.get("description", ""),
            "title": text.get("title", ""),
            "credit": text.get("credit", ""),
            "sentences": list(block["sentences"]),
            "words": read_typed_words(plugin, language),
            **reply,
        }
    except AttributeError, KeyError, TypeError, ValueError:
        return None


def _write_voice(
    plugin: ViewAssistPlugin, language: str, voice: dict[str, Any]
) -> dict[str, Any]:
    """Return the sentence file with the words from the panel."""
    content = _plain(plugin.sentences[language])
    intent = plugin.intent_type
    content["intents"][intent]["data"][0]["sentences"] = voice["sentences"]
    content["responses"]["intents"][intent]["default"] = _write_reply(voice)
    lists = {
        key: value
        for key, value in (content.pop("lists", None) or {}).items()
        if key not in plugin.words and key not in voice["words"]
    } | {name: {"values": values} for name, values in voice["words"].items() if values}
    if lists:
        content["lists"] = lists
    text = content.setdefault("text", {}).setdefault(plugin.name, {})
    text |= {key: voice[key] for key in ("name", "description", "title")}
    # Most plugins have none
    text.pop("credit", None)
    if voice["credit"]:
        text["credit"] = voice["credit"]
    return content


def _check_sentences(
    sentences: list[str], content: dict[str, Any], words: dict[str, Any]
) -> list[str]:
    """Return the sentences, as one mistake would stop every voice command."""
    result = [line for sentence in sentences if (line := sentence.strip())]
    if not result:
        raise PluginEditError("sentences", "At least one sentence is needed")
    lists = BUILT_IN_LISTS | set(content.get("lists") or {}) | set(words)
    rules = set(content.get("expansion_rules") or {})
    for sentence in result:
        for opening, closing in ("()", "[]", "{}", "<>"):
            if sentence.count(opening) != sentence.count(closing):
                raise PluginEditError(
                    "sentences", f"{sentence}: {opening} and {closing} do not match up"
                )
        try:
            parse_sentence(sentence)
        except (ParseError, ValueError, AssertionError) as err:
            raise PluginEditError("sentences", f"{sentence}: {err}") from err
        for list_name, rule_name in SENTENCE_REFERENCE.findall(sentence):
            if (list_name and list_name not in lists) or (
                rule_name and rule_name not in rules
            ):
                raise PluginEditError(
                    "sentences", f"{sentence}: unknown name {list_name or rule_name}"
                )
    return result


def apply_draft(
    hass: HomeAssistant,
    plugin: ViewAssistPlugin,
    content: dict[str, Any],
    settings: dict[str, Any],
    word_choices: dict[str, Any] | None = None,
) -> ViewAssistPlugin:
    """Return the plugin with the content and settings from the panel, checked."""

    def check(field_name: str, validator: Callable[[Any], Any], value: Any) -> Any:
        try:
            return vol.Schema(validator)(value)
        except vol.Invalid as err:
            message = err.msg
            if isinstance(err, vol.MultipleInvalid):
                err = err.errors[0]
            if isinstance(err, vol.LengthInvalid):
                message = "Something is still empty"
            elif isinstance(err, vol.MatchInvalid):
                message = "Something is empty, or has signs that cannot be used"
            raise PluginEditError(field_name, message) from err

    def check_template(field_name: str, value: str) -> str:
        try:
            Template(value, hass).ensure_valid()
        except TemplateError as err:
            raise PluginEditError(field_name, str(err)) from err
        return value

    values = {}
    keys = {}
    for key, option in plugin.setting_options.items():
        value = settings.get(key, option["default"])
        if is_key(option):
            value = check(f"settings.{key}", str, value)
            value = merge_key(value, plugin.keys.get(key, ""))
            if value:
                keys[key] = check(
                    f"settings.{key}", partial(check_value, option), value
                )
            values[key] = SAVED_KEY if value else ""
            continue
        if value != option["default"]:
            value = check(f"settings.{key}", selector(option["selector"]), value)
            value = check(f"settings.{key}", partial(check_value, option), value)
        values[key] = value

    needs_screen = content.get("needs_screen", plugin.needs_screen)
    author_words = plugin.words
    if plugin.is_own:
        author_words = check("words", WORDS_SCHEMA, content.get("words", plugin.words))
    sentences = dict(plugin.sentences)
    for language, voice in content.get("voice", {}).items():
        if language not in sentences or read_voice(plugin, language) is None:
            raise PluginEditError("sentences", f"{language} cannot be edited here")
        answers = [
            {
                "field": check("answers", vol.Match(f"^{FIELD}$"), answer["field"]),
                "compare": check("answers", vol.In(COMPARISONS), answer["compare"]),
                "value": answer["value"].strip().lower(),
                "reply": check("answers", _TEXT, answer["reply"]),
            }
            for answer in voice.get("answers", [])
        ]
        for answer in answers:
            if answer["compare"] in ("above", "below"):
                check("answers", vol.Match(r"^-?\d+(\.\d+)?$"), answer["value"])
            check_template("answers", answer["reply"])
            check_template("answers", f"{{{{ {write_condition(answer)} }}}}")
        typed = {
            name: [
                {"in": text, "out": word["out"]}
                for word in words
                if (text := clean_name(word["in"]))
            ]
            for name, words in voice.get("words", {}).items()
            if name in author_words
        }
        on_screen = voice.get("on_screen")
        voice = {
            key: voice[key].strip()
            for key in (
                "name",
                "description",
                "title",
                "reply",
                "error",
                "no_display",
            )
        } | {
            "credit": voice.get("credit", "").strip(),
            "sentences": _check_sentences(
                voice["sentences"], sentences[language], author_words
            ),
            # Nothing is said if it is empty, and the usual answer if it is None
            "on_screen": None if on_screen is None else on_screen.strip(),
            "answers": answers,
            "words": {name: typed.get(name, []) for name in author_words},
        }
        for key in ("name", "reply", "error"):
            check(key, _TEXT, voice[key])
        if needs_screen:
            check("no_display", _TEXT, voice["no_display"])
        else:
            voice["no_display"] = ""
        for key in ("reply", "error", "no_display", "credit"):
            check_template(key, voice[key])
        check_template("on_screen", voice["on_screen"] or "")
        if voice == read_voice(plugin, language):
            continue
        sentences[language] = _write_voice(plugin, language, voice)
        # Template tags typed in a reply could change how the file is read back
        written = replace(plugin, sentences=sentences, words=author_words)
        if read_voice(written, language) != voice:
            raise PluginEditError("reply", "The website and answer texts do not fit")

    own = {}
    if plugin.is_own:
        own = {
            key: check(key, _TEXT, content.get(key, getattr(plugin, key)))
            for key in ("author", "version")
        }
        own["category"] = check(
            "category", vol.In(CATEGORIES), content.get("category", plugin.category)
        )
        own["words"] = author_words
        own["requirements"] = check(
            "requirements",
            REQUIREMENTS_SCHEMA,
            content.get("requirements", plugin.requirements),
        )
        own["integration"] = check(
            "entity",
            vol.Any("", cv.slug),
            content.get("integration", plugin.integration),
        )
        action = content.get("action", plugin.action)
        own["action"] = check("action", ACTION_SCHEMA, action) if action else None
        for value in (own["action"] or {}).get("data", {}).values():
            check_template("action", value)
        if "own_view" in content:
            own["own_view"] = None
            if content["own_view"].strip():
                try:
                    own["own_view"] = read_own_view(content["own_view"])
                except ValueError as err:
                    raise PluginEditError("own_view", str(err)) from err
    source = {
        key: content.get(key, getattr(plugin, key))
        for key in ("url", "entity", "integration", "action")
    }
    # An empty address is a mistake, unless something else gives the data
    is_website = not plugin.game and (
        bool(source["url"]) or not any(source.values())
    )
    if is_website:
        source["url"] = check("url", check_source_url, source["url"])
        try:
            check_source(source["url"], plugin.headers, plugin.setting_options)
        except vol.Invalid as err:
            raise PluginEditError("url", err.msg) from err
    credit = content.get("credit", plugin.credit)
    check("credit.logo", CREDIT_SCHEMA, {"logo": credit.get("logo", "")})
    return replace(
        plugin,
        view=check("view", cv.slug, content.get("view", plugin.view)),
        show_header=content.get("show_header", plugin.show_header),
        full_screen=content.get("full_screen", plugin.full_screen),
        needs_screen=needs_screen,
        url=source["url"] if is_website else "",
        entity=""
        if is_website
        else check(
            "entity",
            vol.Any("", cv.entity_id),
            content.get("entity", plugin.entity),
        ),
        word_choices=plugin.word_choices
        if word_choices is None
        else check("words", WORD_CHOICES_SCHEMA, word_choices),
        keep_seconds=check(
            "keep_seconds",
            cv.positive_int,
            content.get("keep_seconds", plugin.keep_seconds),
        ),
        pick=check("pick", PICK_SCHEMA, content.get("pick", plugin.pick)),
        credit=check("credit", CREDIT_SCHEMA, credit),
        layout=check(
            "layout", LAYOUT_SCHEMA, content.get("layout", plugin.layout) or {}
        ),
        template=check_template("template", content.get("template", plugin.template)),
        settings=values,
        keys=keys,
        sentences=sentences,
        text=_get_text(sentences, plugin.name, hass.config.language),
        **own,
    )


def _write(file: Path, content: str) -> None:
    """Write a file, replacing it only once it is complete."""
    file.parent.mkdir(parents=True, exist_ok=True)
    temporary = file.with_name(f"{file.name}.tmp")
    temporary.write_text(content, encoding="utf-8")
    temporary.replace(file)


def _write_plugin(plugin: ViewAssistPlugin) -> None:
    """Write the user's own plugin to its folder."""
    for language, content in plugin.sentences.items():
        _write(plugin.path / "sentences" / f"{language}.yaml", dump_text(content))
    files = {"template.html": plugin.template}
    if plugin.own_view:
        files["view.yaml"] = dump(plugin.own_view)
    for name in ("template.html", "view.yaml"):
        if files.get(name):
            _write(plugin.path / name, files[name])
        else:
            (plugin.path / name).unlink(missing_ok=True)
    # Last, because a folder without it is not a plugin yet
    _write(plugin.path / "plugin.yaml", dump(plugin.config))


def save_plugin(root: Path, plugin: ViewAssistPlugin, language: str) -> None:
    """Save a plugin, keeping changes to an author's plugin apart from it."""
    edits: dict[str, Any] = {}
    if not plugin.enabled:
        edits["enabled"] = False
    if settings := {
        key: value
        for key, value in plugin.settings.items()
        if value != plugin.setting_options[key]["default"]
        and not is_key(plugin.setting_options[key])
    }:
        edits["settings"] = settings
    if plugin.word_choices:
        edits["words"] = plugin.word_choices
    if plugin.allowed and not plugin.is_own:
        edits["allowed"] = plugin.allowed

    if plugin.is_own:
        _write_plugin(plugin)
    else:
        # What still matches the original is not saved, so it follows updates
        original = load_plugin(root, plugin.path, language, with_edits=False)
        edits |= {
            key: getattr(plugin, key)
            for key in EDITABLE_KEYS
            if getattr(plugin, key) != getattr(original, key)
        }
        files = {"template.html": (plugin.template, original.template)} | {
            f"sentences/{code}.yaml": (
                dump_text(content),
                dump_text(original.sentences[code]),
            )
            for code, content in plugin.sentences.items()
            if code in original.sentences
        }
        for name, (content, original_content) in files.items():
            file = plugin.edits_path / name
            if content != original_content:
                _write(file, content)
            else:
                file.unlink(missing_ok=True)

    file = plugin.edits_path / EDITS_FILE
    if edits:
        _write(file, dump(edits))
    else:
        file.unlink(missing_ok=True)


def restore_plugin(plugin: ViewAssistPlugin) -> None:
    """Remove the user's changes to an author's plugin, except if it is off."""
    if plugin.edits_path.exists():
        shutil.rmtree(plugin.edits_path)
    if not plugin.enabled:
        _write(plugin.edits_path / EDITS_FILE, dump({"enabled": False}))


def delete_plugin(plugin: ViewAssistPlugin) -> None:
    """Delete a plugin, with the user's settings for it."""
    shutil.rmtree(plugin.path)
    if plugin.edits_path.exists():
        shutil.rmtree(plugin.edits_path)
    root = plugin.edits_path.parent.parent / STATE_DIR
    for file in (
        root / f"{plugin.name}.json",
        *(root / "sentences").glob(f"{plugin.name}.*.yaml"),
    ):
        file.unlink(missing_ok=True)


def check_new_name(root: Path, plugins: list[ViewAssistPlugin], name: str) -> None:
    """Check that a new plugin can have this name."""
    try:
        cv.slug(name)
    except vol.Invalid as err:
        raise PluginEditError(
            "new_name", "Use lowercase letters, numbers and underscores"
        ) from err
    if any(
        (root / folder / name).exists() for folder in (OFFICIAL_DIR, OWN_DIR)
    ) or any(plugin.intent_type == get_intent_type(name) for plugin in plugins):
        raise PluginEditError("new_name", "This name is already used")


def create_empty_plugin(root: Path, name: str, language: str) -> ViewAssistPlugin:
    """Return a new plugin of the user's own, to be filled in with a draft."""
    intent = get_intent_type(name)
    reply = "{% if slots.error is defined %}{% else %}{% endif %}"
    return ViewAssistPlugin(
        name=name,
        author="",
        version="1.0.0",
        category=OTHER_CATEGORY,
        view="plugin",
        show_header=True,
        needs_screen=False,
        url="",
        keep_seconds=60,
        template="",
        path=root / OWN_DIR / name,
        edits_path=root / EDITS_DIR / name,
        is_own=True,
        enabled=True,
        is_changed=False,
        sentences={
            language: {
                "language": language,
                "intents": {intent: {"data": [{"sentences": []}]}},
                "responses": {"intents": {intent: {"default": reply}}},
                "text": {name: {}},
            }
        },
    )


def save_new_plugin(root: Path, plugin: ViewAssistPlugin, language: str) -> None:
    """Save a new plugin, without the changes left behind by an earlier one."""
    if plugin.edits_path.exists():
        shutil.rmtree(plugin.edits_path)
    save_plugin(root, plugin, language)


def copy_plugin(
    root: Path,
    plugin: ViewAssistPlugin,
    plugins: list[ViewAssistPlugin],
    name: str,
    display_name: str,
    author: str,
    language: str,
) -> None:
    """Save a plugin as a new one of the user's own, and turn the original off."""
    check_new_name(root, plugins, name)
    intent = get_intent_type(name)
    if not display_name.strip():
        raise PluginEditError("new_display_name")
    if not author.strip():
        raise PluginEditError("new_author")

    sentences = {}
    for code, original in plugin.sentences.items():
        content = _plain(original)
        for section in (content["intents"], content["responses"]["intents"]):
            section[intent] = section.pop(plugin.intent_type)
        text = content.setdefault("text", {})
        text[name] = text.pop(plugin.name, None) or {}
        text[name]["name"] = display_name.strip()
        sentences[code] = content
    copy = replace(
        plugin,
        name=name,
        author=author.strip(),
        version="1.0.0",
        path=root / OWN_DIR / name,
        edits_path=root / EDITS_DIR / name,
        is_own=True,
        enabled=True,
        sentences=sentences,
        # The original keeps its view on the dashboard
        state={key: value for key, value in plugin.state.items() if key != "view"},
    )
    if view := plugin.own_view:
        copy = replace(
            copy,
            own_view={**view, "title": display_name.strip(), "path": name},
            view=name if plugin.view == view["path"] else plugin.view,
        )
    save_new_plugin(root, copy, language)


def _escape_html(value: Any) -> Any:
    """Escape text from a website so it cannot add its own HTML."""
    if isinstance(value, str):
        return escape(value)
    if isinstance(value, dict):
        return {key: _escape_html(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_escape_html(item) for item in value]
    return value


def _get_values(
    plugin: ViewAssistPlugin, data: Any, words: dict[str, Any] | None = None
) -> dict[str, Any]:
    """Return the names a template can use. Ours win over the website's."""
    return {
        **(data if isinstance(data, dict) else {}),
        "data": data,
        "variables": plugin.variables,
        "settings": plugin.settings,
        "text": plugin.text,
        "show_header": plugin.show_header,
        **(words or {}),
    }


async def async_get_word_values(
    hass: HomeAssistant, plugin: ViewAssistPlugin, language: str, said: dict[str, str]
) -> dict[str, Any]:
    """Return the name and codes of the words that were said."""
    result = {}
    all_words = plugin.get_words(language)
    for name, word in plugin.words.items():
        if name not in said:
            continue
        if not (entry := all_words[name].get(said[name])):
            raise ValueError(f"There is no {said[name]} for {name}")
        choices = plugin.word_choices.get(name, {})
        result[name] = await async_get_details(hass, word, choices, entry)
    return result


async def async_get_plugin_data(
    hass: HomeAssistant,
    plugin: ViewAssistPlugin,
    words: dict[str, Any],
    keep_seconds: int,
) -> Any:
    """Return the data of a plugin, from its website or its entity."""
    if plugin.game:
        # A game makes its own while it is played, so this is only for a preview
        return get_example_state(plugin.text)
    if plugin.url:
        url, headers = fill_source(plugin, words)
        try:
            return await async_get_data(hass, url, keep_seconds, headers)
        except (ClientError, ValueError) as err:
            if not plugin.keys:
                raise
            # Without the original, as that has the address with the key in it
            raise ValueError(hide_keys(plugin, str(err))) from None
    if not plugin.entity:
        raise ValueError("No entity is chosen")
    if not plugin.action:
        return await async_get_entity_data(hass, plugin.entity)
    if not plugin.is_allowed:
        raise ValueError(f"The action {plugin.action['name']} is not allowed yet")
    values = _get_values(plugin, {}, words)
    data = {
        key: value
        for key, template in plugin.action["data"].items()
        if (value := Template(template, hass).async_render(values, parse_result=False))
    }
    return await async_get_entity_data(hass, plugin.entity, plugin.action["name"], data)


async def async_render_plugin(
    hass: HomeAssistant,
    plugin: ViewAssistPlugin,
    data: Any,
    words: dict[str, Any] | None = None,
) -> str:
    """Fill in the plugin's HTML."""
    values = _get_values(plugin, _escape_html(data), _escape_html(words))
    credit = plugin.credit
    if not credit["enabled"]:
        return Template(plugin.template, hass).async_render(values, parse_result=False)
    logo = await async_get_credit_logo(hass, credit, data)
    template = make_room(plugin.template, credit, bool(logo))
    html = Template(template, hass).async_render(values, parse_result=False)
    # Escaped as a whole, as it is a text and not HTML
    text = Template(plugin.text.get("credit", ""), hass).async_render(
        _get_values(plugin, data, words), parse_result=False
    )
    text = text.strip() or find_source(data, plugin.url)["name"]
    return add_credit(
        html, credit, logo, text, plugin.show_header, plugin.full_screen
    )


def render_reply(
    hass: HomeAssistant,
    plugin: ViewAssistPlugin,
    data: Any,
    language: str,
    words: dict[str, Any] | None = None,
    has_screen: bool = False,
) -> str:
    """Fill in what the plugin answers on a device with or without a display."""
    if language not in plugin.sentences or not read_voice(plugin, language):
        return ""
    content = plugin.sentences[language]["responses"]["intents"][plugin.intent_type]
    slots = _get_values(plugin, data, words)
    slots.pop("error", None)
    slots["has_screen"] = has_screen
    if plugin.needs_screen and not has_screen:
        slots["error"] = "incompatible_device"
    return " ".join(
        Template(content["default"], hass)
        .async_render({"slots": slots}, parse_result=False)
        .split()
    )


def get_view_data(
    plugin: ViewAssistPlugin, html: str, words: dict[str, Any] | None = None
) -> dict[str, Any]:
    """Return what the plugin's view needs to show it."""
    return {
        "title": plugin.text.get("title", ""),
        "message": html,
        "show_header": plugin.show_header,
        "full_screen": plugin.full_screen,
        **({"entity": plugin.entity} if plugin.entity else {}),
        **(words or {}),
    }


class PluginIntentHandler(IntentOverrideHandler):
    """Get a plugin's data, then speak it and show it."""

    def __init__(self, plugin: ViewAssistPlugin, language: str) -> None:
        """Initialise."""
        self.plugin = plugin
        self.language = language
        self.intent_type = plugin.intent_type
        self.description = f"Shows the View Assist plugin {plugin.name}"

    def _has_screen(self, intent_obj: Intent) -> bool:
        """Return if the device that was asked can show something."""
        entry = self.get_device_info(intent_obj).entry
        return (
            entry is not None and entry.runtime_data.core.type in DISPLAY_DEVICE_TYPES
        )

    def _start_game(self, intent_obj: Intent) -> None:
        """Start the plugin's game on the device that was asked."""
        slots = intent_obj.slots
        # The games module imports this one
        intent_obj.hass.data[DOMAIN]["GamesManager"].async_start(
            self.get_device_info(intent_obj).entry,
            self.plugin,
            category=slots.get("category", {}).get("value", ""),
            players=int(slots.get("players", {}).get("value", 0)),
        )

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Answer the command from the plugin's data source."""
        plugin = self.plugin
        response = self.create_override_handler_response(intent_obj)
        if plugin.needs_screen and not self._has_screen(intent_obj):
            response.async_set_error(VAIntentResponseErrorCode.INCOMPATIBLE_DEVICE)
            return response

        hass = intent_obj.hass
        if plugin.game:
            self._start_game(intent_obj)
            return response
        has_screen = self._has_screen(intent_obj)
        said = {
            name: str(intent_obj.slots[name]["value"])
            for name in plugin.words
            if name in intent_obj.slots
        }
        # The name is known even if the rest cannot be found
        words: dict[str, Any] = {name: {"name": value} for name, value in said.items()}
        try:
            words = await async_get_word_values(hass, plugin, self.language, said)
            data = await async_get_plugin_data(hass, plugin, words, plugin.keep_seconds)
            last = hass.data.setdefault(LAST_ENTRIES, {})
            data, last[plugin.name] = pick_entry(
                data, plugin.pick, last.get(plugin.name, "")
            )
            message = await async_render_plugin(hass, plugin, data, words)
            if has_screen:
                message = use_downloaded_pictures(hass, message)
        except SOURCE_ERRORS as err:
            _LOGGER.warning("Plugin %s failed: %s", plugin.name, err)
            response.async_set_error(VAIntentResponseErrorCode.UNAVAILABLE, slots=words)
            return response

        # The sentence file treats an error slot as a failure
        slots = {
            key: quiet(value) for key, value in _get_values(plugin, data, words).items()
        }
        slots.pop("error", None)
        slots["has_screen"] = has_screen
        response.async_set_speech_slots(slots)
        response.async_set_view_data(
            get_view_data(plugin, message, words)
            | {"keep_message": True, "navigate_to": plugin.view}
        )
        return response
