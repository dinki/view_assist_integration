"""Choose which entry of a list a View Assist plugin shows.

The chosen entry is moved to the top of its list, so the screen and the answer both
find it as the first one, and always agree.
"""

import json
import random
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from typing import Any

import voluptuous as vol

from .plugin_words import get_path

FIRST = "first"
NEWEST = "newest"
RANDOM = "random"
ALL = "all"

MAX_DEPTH = 7
MAX_OUTER = 10
# Where entries have their date. The day it came out says more than the last change
DATES = (
    "published",
    "pubdate",
    "publishedat",
    "datepublished",
    "publisheddate",
    "publicationdate",
    "date",
    "createdat",
    "created",
    "createdutc",
    "timestamp",
    "time",
    "updated",
    "updatedat",
)
# What tells one entry from another, even if the rest of it changes
IDENTITIES = ("guid", "id", "link", "url", "title")


def _clean_pick(pick: dict[str, Any]) -> dict[str, Any]:
    """Leave out what makes no difference."""
    if pick["entry"] == FIRST:
        keys = ["entry"]
    elif pick["entry"] == NEWEST:
        keys = ["entry", "list"]
    elif pick["out_of"] == ALL:
        keys = ["entry", "list", "out_of"]
    else:
        keys = ["entry", "list", "out_of", "count"]
    return {key: pick[key] for key in keys}


PICK_SCHEMA = vol.All(
    {
        vol.Optional("entry", default=FIRST): vol.In([FIRST, NEWEST, RANDOM]),
        # A path such as data.items. If empty, it is the main list
        vol.Optional("list", default=""): str,
        vol.Optional("out_of", default=ALL): vol.In([ALL, FIRST, NEWEST]),
        vol.Optional("count", default=10): vol.All(
            vol.Coerce(int), vol.Range(min=1, max=1000)
        ),
    },
    _clean_pick,
)


def _read_date(value: Any) -> float | None:
    """Return a date as a number that can be compared."""
    try:
        number = float(value)
    except TypeError, ValueError:
        pass
    else:
        # Seconds since 1970, or milliseconds. Smaller numbers are something else
        if 1e8 < number < 1e11 and not isinstance(value, str):
            return number
        if 1e9 <= number < 1e10:
            return number
        if 1e11 <= number < 1e14:
            return number / 1000
    if not isinstance(value, str):
        return None
    for read in (datetime.fromisoformat, parsedate_to_datetime):
        try:
            date = read(value.strip())
            return (date if date.tzinfo else date.replace(tzinfo=UTC)).timestamp()
        except TypeError, ValueError, IndexError, OverflowError:
            continue
    return None


def _get_dates(entries: list[Any]) -> list[float | None]:
    """Return the date of each entry, or nothing if most have none."""
    found: dict[str, list[float | None]] = {}
    for index, entry in enumerate(entries):
        if not isinstance(entry, dict):
            continue
        # Some websites wrap every entry in another layer
        inner = [value for value in entry.values() if isinstance(value, dict)]
        for source in (entry, *inner):
            for key, value in source.items():
                name = "".join(filter(str.isalnum, str(key))).lower()
                if name not in DATES or (date := _read_date(value)) is None:
                    continue
                dates = found.setdefault(name, [None] * len(entries))
                if dates[index] is None:
                    dates[index] = date
    for name in DATES:
        dates = found.get(name, [])
        if sum(date is not None for date in dates) * 2 > len(entries):
            return dates
    return []


def find_lists(data: Any) -> list[dict[str, Any]]:
    """Return the lists an entry can be picked from, the main one first."""
    lists: list[dict[str, Any]] = []

    def look(value: Any, path: tuple[str, ...]) -> None:
        if len(path) > MAX_DEPTH:
            return
        if isinstance(value, dict):
            for key, inner in value.items():
                if "." not in str(key):
                    look(inner, (*path, str(key)))
        elif isinstance(value, list):
            if len(value) > 1 and isinstance(value[0], dict):
                lists.append(
                    {
                        "path": ".".join(path),
                        "count": len(value),
                        "dated": bool(_get_dates(value)),
                    }
                )
            # Only a short list holds lists of its own, such as one for each poll
            for index, inner in enumerate(value if len(value) <= MAX_OUTER else []):
                look(inner, (*path, str(index)))

    look(data, ())
    return sorted(
        lists, key=lambda item: (len(item["path"].split(".")), -item["count"])
    )


def _get_identity(entry: Any) -> str:
    """Return what an entry can be recognized by."""
    if isinstance(entry, dict):
        for key in IDENTITIES:
            if entry.get(key):
                return json.dumps(entry[key], sort_keys=True, default=str)
    return json.dumps(entry, sort_keys=True, default=str)


def _move_to_top(data: Any, steps: list[str], index: int) -> Any:
    """Return the data with one entry on top. The original is kept for the next time."""
    if not steps:
        return [data[index], *data[:index], *data[index + 1 :]]
    copy = data.copy()
    step: Any = int(steps[0]) if isinstance(data, list) else steps[0]
    copy[step] = _move_to_top(data[step], steps[1:], index)
    return copy


def pick_entry(
    data: Any, pick: dict[str, Any], last: str = "", turn: int | None = None
) -> tuple[Any, str]:
    """Return the data with the chosen entry on top, and what that is recognized by.

    A random one is never the last one again if there is another. For a preview, turn
    chooses instead, so that it only changes when that is asked for.
    """
    if pick["entry"] == FIRST:
        return data, ""
    path = pick["list"]
    if not path and not isinstance(data, list):
        path = next((item["path"] for item in find_lists(data)), "")
    entries = get_path(data, path)
    if not isinstance(entries, list) or not entries:
        return data, ""

    order = list(range(len(entries)))
    if NEWEST in (pick["entry"], pick.get("out_of")) and (dates := _get_dates(entries)):
        # Those without a date go last
        order.sort(key=lambda index: -(dates[index] or 0))
    if pick["entry"] == NEWEST:
        order = order[:1]
    elif pick["out_of"] != ALL:
        order = order[: pick["count"]]

    if turn is not None:
        index = order[turn % len(order)]
    else:
        others = [index for index in order if _get_identity(entries[index]) != last]
        index = random.choice(others or order)  # noqa: S311
    steps = path.split(".") if path else []
    return _move_to_top(data, steps, index), _get_identity(entries[index])
