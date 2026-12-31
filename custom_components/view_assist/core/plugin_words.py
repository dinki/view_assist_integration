"""The words that can change in a View Assist plugin's sentences, such as a team.

Each word has names to say, and codes that a website or an action needs for it. They are
typed by the author, looked up from a website in groups, or added by the user.
"""

import asyncio
from collections import Counter
import re
from typing import Any
from urllib.parse import quote

from aiohttp import ClientError
import voluptuous as vol

from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv

from .plugin_data import async_get_data

LOOKUP_KEEP_SECONDS = 600
DETAILS_KEEP_SECONDS = 24 * 60 * 60
MAX_WORDS = 5000

# Names that a template already uses for something else, or that sentences have a list for
RESERVED_WORDS = {
    *(
        "data",
        "variables",
        "settings",
        "text",
        "show_header",
        "full_screen",
        "error",
        "state",
    ),
    *("entity_id", "name", "area", "floor", "entity", "title", "message"),
}
PLACEHOLDER = re.compile(r"\{(\w+)(?:\.(\w+))?\}")
# These mean something in a sentence
SENTENCE_SIGNS = re.compile(r"[()\[\]{}<>|:;*\\]")

WORD_NAME = vol.All(
    cv.string, vol.Match(r"^[a-z][a-z0-9_]*$"), vol.NotIn(RESERVED_WORDS)
)
CODES = {vol.All(cv.string, vol.Match(r"^[A-Za-z_]\w*$")): cv.string}
_TEXT = vol.All(cv.string, vol.Strip, vol.Length(min=1))


def check_url(value: Any) -> str:
    """Return a web address, which may have placeholders after the website's name."""
    value = cv.url(value)
    host = value.removeprefix("https://").split("/", 1)[0]
    if not value.startswith("https://") or not host or "{" in host:
        raise vol.Invalid("The address must start with https://")
    return value


GROUP = {
    vol.Required("id"): cv.slug,
    vol.Optional("name", default=""): cv.string,
    vol.Optional("values", default=dict): CODES,
    # If its words need the second address
    vol.Optional("details", default=False): bool,
    # If it is used before the user has chosen
    vol.Optional("default", default=False): bool,
}
WORDS_SCHEMA = {
    WORD_NAME: {
        vol.Optional("values", default=dict): {cv.string: CODES},
        vol.Optional("lookup"): {
            vol.Required("url"): check_url,
            # Where the list is, and where the names and codes are in each entry
            vol.Optional("entries", default=""): cv.string,
            vol.Required("names"): vol.All([_TEXT], vol.Length(min=1)),
            vol.Optional("values", default=dict): CODES,
            vol.Optional("leave_out", default=list): [_TEXT],
            vol.Optional("details"): {
                vol.Required("url"): check_url,
                vol.Required("values"): CODES,
            },
        },
        vol.Optional("groups", default=list): [GROUP],
    }
}
WORD_CHOICES_SCHEMA = {
    str: {
        # The groups in use, the one that wins a shared name first
        vol.Optional("groups"): [str],
        # Groups and words of the user's own
        vol.Optional("own_groups", default=list): [GROUP],
        vol.Optional("added", default=list): [
            {
                vol.Required("names"): vol.All([_TEXT], vol.Length(min=1)),
                vol.Optional("values", default=dict): CODES,
            }
        ],
    }
}


def get_path(value: Any, path: str) -> Any:
    """Return what is at a path such as teams.0.name, or None."""
    for step in path.split(".") if path else []:
        if isinstance(value, dict):
            value = value.get(step)
        elif isinstance(value, list) and step.isdigit() and int(step) < len(value):
            value = value[int(step)]
        else:
            return None
    return value


def fill_url(url: str, values: dict[str, Any]) -> str:
    """Fill in an address. A word is a dict with its name and codes."""

    def get(match: re.Match) -> str:
        value = values.get(match[1])
        if isinstance(value, dict):
            value = value.get(match[2] or "name")
        if value is None or value == "":
            raise ValueError(f"There is no value for {match[0]} in the address")
        return quote(str(value), safe="")

    return PLACEHOLDER.sub(get, url)


def clean_name(name: str) -> str:
    """Return a name without what would mean something in a sentence."""
    return " ".join(SENTENCE_SIGNS.sub(" ", name).split())


def get_groups(word: dict[str, Any], choices: dict[str, Any]) -> list[dict[str, Any]]:
    """Return every group of a word, the author's and the user's."""
    return [*word["groups"], *choices.get("own_groups", [])]


def get_chosen_groups(
    word: dict[str, Any], choices: dict[str, Any]
) -> list[dict[str, Any]]:
    """Return the groups that are in use, in the user's order."""
    groups = {group["id"]: group for group in get_groups(word, choices)}
    chosen = choices.get("groups")
    if chosen is None:
        chosen = [key for key, group in groups.items() if group["default"]]
    return [groups[key] for key in chosen if key in groups]


def _get_names(entry: Any, lookup: dict[str, Any]) -> list[str]:
    """Return the names to say for an entry, the full one first."""
    names = []
    for path in lookup["names"]:
        name = get_path(entry, path)
        if isinstance(name, str) and (name := clean_name(name)):
            names.append(name)
    leave_out = {word.lower() for word in lookup["leave_out"]}
    for name in list(names):
        kept = [part for part in name.split() if part.lower() not in leave_out]
        names += [" ".join(kept)] if kept else []
        names += [name.replace("&", " and ")] if "&" in name else []
    return list(dict.fromkeys(" ".join(name.split()) for name in names))


async def async_look_up(
    hass: HomeAssistant, lookup: dict[str, Any], group: dict[str, Any] | None
) -> list[dict[str, Any]]:
    """Return the words that a website has for a group."""
    codes = group["values"] if group else {}
    data = await async_get_data(
        hass, fill_url(lookup["url"], codes), LOOKUP_KEEP_SECONDS
    )
    entries = get_path(data, lookup["entries"])
    if isinstance(entries, dict):
        entries = list(entries.values())
    if not isinstance(entries, list) or not entries:
        raise ValueError("There is no list at this place in the data")

    words = []
    for entry in entries[:MAX_WORDS]:
        if not (names := _get_names(entry, lookup)):
            continue
        found = {key: get_path(entry, path) for key, path in lookup["values"].items()}
        words.append(
            {
                "names": names,
                "values": codes
                | {
                    key: str(value) for key, value in found.items() if value is not None
                },
            }
        )
    # A name that several have says nothing, except for the full one
    count = Counter(name.lower() for word in words for name in word["names"])
    for word in words:
        word["names"] = [
            name
            for index, name in enumerate(word["names"])
            if index == 0 or count[name.lower()] == 1
        ]
    return words


async def async_look_up_missing(
    hass: HomeAssistant,
    words: dict[str, Any],
    choices: dict[str, Any],
    known: dict[str, Any],
    renew: bool = False,
) -> tuple[dict[str, Any], dict[str, str]]:
    """Return the looked-up words by group, and why any could not be looked up.

    A group that fails keeps the words it had.
    """
    wanted: list[tuple[str, str, dict[str, Any], dict[str, Any] | None]] = []
    result: dict[str, Any] = {}
    for name, word in words.items():
        result[name] = {}
        if not (lookup := word.get("lookup")):
            continue
        chosen: list[dict[str, Any] | None] = [
            *get_chosen_groups(word, choices.get(name, {}))
        ]
        if not get_groups(word, choices.get(name, {})):
            chosen = [None]
        for group in chosen:
            key = group["id"] if group else ""
            source = {"lookup": lookup, "values": group["values"] if group else {}}
            old = known.get(name, {}).get(key)
            if old and old["source"] == source:
                result[name][key] = old
                if not renew:
                    continue
            wanted.append((name, key, source, group))

    errors = {}
    found = await asyncio.gather(
        *(
            async_look_up(hass, source["lookup"], group)
            for _, _, source, group in wanted
        ),
        return_exceptions=True,
    )
    for (name, key, source, group), value in zip(wanted, found, strict=True):
        if isinstance(value, (ClientError, TimeoutError, ValueError, vol.Invalid)):
            label = (group["name"] or key) if group else name
            errors[label] = str(value) or type(value).__name__
        elif isinstance(value, BaseException):
            raise value
        else:
            result[name][key] = {"source": source, "words": value}
    return result, errors


def build_words(
    words: dict[str, Any],
    choices: dict[str, Any],
    known: dict[str, Any],
    typed: dict[str, list[dict[str, str]]],
) -> dict[str, dict[str, dict[str, Any]]]:
    """Return every word by the text that the sentences give for it.

    The first one with a name gets it: what the user added, then what the author typed,
    then the groups in the user's order.
    """
    result: dict[str, dict[str, dict[str, Any]]] = {}
    for name, word in words.items():
        own = choices.get(name, {})
        entries = [
            {"names": entry["names"], "values": entry["values"], "group": ""}
            for entry in own.get("added", [])
        ]
        for key in dict.fromkeys(entry["out"] for entry in typed.get(name, [])):
            names = [entry["in"] for entry in typed[name] if entry["out"] == key]
            values = word["values"].get(key, {})
            entries.append({"names": names, "values": values, "group": ""})
        groups = [group["id"] for group in get_chosen_groups(word, own)]
        for key in groups if get_groups(word, own) else [""]:
            entries += [
                {**entry, "group": key}
                for entry in known.get(name, {}).get(key, {}).get("words", [])
            ]

        taken: set[str] = set()
        result[name] = {}
        for entry in entries:
            names = []
            for text in entry["names"]:
                text = clean_name(text)
                if text and text.lower() not in taken:
                    taken.add(text.lower())
                    names.append(text)
            if names:
                key = title = entry["names"][0]
                number = 2
                while key in result[name]:
                    key = f"{title} {number}"
                    number += 1
                result[name][key] = {
                    "names": names,
                    "group": entry["group"],
                    "values": {**entry["values"], "name": title},
                }
    return result


async def async_get_details(
    hass: HomeAssistant,
    word: dict[str, Any],
    choices: dict[str, Any],
    entry: dict[str, Any],
) -> dict[str, Any]:
    """Return the codes of a word, asking the website for those not in its list."""
    values = entry["values"]
    details = word.get("lookup", {}).get("details")
    group = next(
        (item for item in get_groups(word, choices) if item["id"] == entry["group"]),
        None,
    )
    if not details or (group and not group["details"]) or not entry["group"]:
        return values
    data = await async_get_data(
        hass, fill_url(details["url"], values), DETAILS_KEEP_SECONDS
    )
    found = {key: get_path(data, path) for key, path in details["values"].items()}
    return values | {
        key: str(value) for key, value in found.items() if value is not None
    }
