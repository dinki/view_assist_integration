"""Read the data of View Assist plugins from websites, as JSON or as a feed."""

import asyncio
from dataclasses import dataclass, field
from html import unescape
from html.entities import html5
import json
import re
from time import monotonic
from typing import Any
from xml.etree import ElementTree as ET

from aiohttp import ClientResponse, ClientSession, ClientTimeout
from yarl import URL

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.json import json_dumps
from homeassistant.util import dt as dt_util

from ..const import DOMAIN  # noqa: TID252

DATA_CACHE = f"{DOMAIN}_plugin_data"
FETCH_TIMEOUT = ClientTimeout(total=8)
ENTITY_LOCKS = f"{DOMAIN}_plugin_entity_locks"
ACTION_TIMEOUT = 15
MAX_SIZE = 5 * 1024 * 1024
REDIRECTS = (301, 302, 303, 307, 308)
MAX_REDIRECTS = 3

# What RSS and Atom call their entries, which are a list even if there is only one
FEED_ENTRIES = ("item", "entry")
IMAGE = re.compile(r"<img\b[^>]*?\bsrc\s*=\s*[\"']([^\"']+)", re.IGNORECASE)
# Feeds use invisible pictures to count their readers
TRACKER = re.compile(r"pixel|/tracking/|doubleclick|feedburner", re.IGNORECASE)
TAG = re.compile(r"</?[A-Za-z][^>]*>|<!--.*?-->", re.DOTALL)
# Such as &apos; or &#39;, but not a part of an address such as &copy=1
CHARACTER_CODE = re.compile(
    r"&(?:#[0-9]{1,7}|#[xX][0-9a-fA-F]{1,6}|[A-Za-z0-9]{2,31});"
)


class QuietDict(dict):
    """A dict that does not fill the log."""

    def __repr__(self) -> str:
        """Return a short description."""
        return f"<{len(self)} values>"


class QuietList(list):
    """A list that does not fill the log."""

    def __repr__(self) -> str:
        """Return a short description."""
        return f"<{len(self)} items>"


def quiet(value: Any) -> Any:
    """Return a value from a website so that logging it stays short."""
    if isinstance(value, dict):
        return QuietDict(value)
    if isinstance(value, list):
        return QuietList(value)
    return value


def _get_size(element: ET.Element) -> dict[str, str]:
    """Return the width of a picture, if it is known."""
    return {"width": width} if (width := element.get("width")) else {}


def _read_element(element: ET.Element) -> Any:
    """Return an XML element as text, or as a dict of what is in it."""
    if not len(element):
        return (element.text or "").strip() or dict(element.attrib)

    children: dict[str, list[tuple[bool, Any]]] = {}
    for child in element:
        namespace, _, name = child.tag.rpartition("}")
        children.setdefault(name, []).append((bool(namespace), _read_element(child)))

    # A picture's address stays, even if there is also a credit inside it
    url = element.get("url")
    result: dict[str, Any] = {"url": url} | _get_size(element) if url else {}
    for name, found in children.items():
        # A feed's own tag wins over an extension's tag with the same name
        values = [value for is_extension, value in found if not is_extension] or [
            value for _, value in found
        ]
        is_list = len(values) > 1 or name in FEED_ENTRIES
        result[name] = values if is_list else values[0]
    return result


def _read_html(entry: Any) -> None:
    """Turn an entry's HTML into plain text and its first picture.

    Feeds put the picture of a comic in there, and plugins show no HTML of a website.
    """
    if not isinstance(entry, dict):
        return
    for key, value in list(entry.items()):
        if isinstance(value, str) and TAG.search(value):
            for url in map(unescape, IMAGE.findall(value)):
                if not TRACKER.search(url):
                    entry.setdefault("picture", url)
            entry[key] = " ".join(unescape(TAG.sub(" ", value)).split())


def _read_code(match: re.Match[str]) -> str:
    """Return the character that a code stands for, or the same text if it is no code."""
    code = match[0]
    return unescape(code) if code[1] == "#" or code[1:] in html5 else code


def _read_codes(value: Any) -> Any:
    """Return data with real characters in its texts, such as ' instead of &apos;."""
    if isinstance(value, dict):
        return {key: _read_codes(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_read_codes(item) for item in value]
    if not isinstance(value, str) or not CHARACTER_CODE.search(value):
        return value
    # Some websites do it twice, which gives &amp;apos;
    for _ in range(2):
        value = CHARACTER_CODE.sub(_read_code, value)
    return value.replace("\xa0", " ")


def _find_picture(entry: Any) -> None:
    """Give an entry the largest picture that came with it, as news feeds send several."""
    if not isinstance(entry, dict) or "picture" in entry:
        return
    found: list[tuple[int, str]] = []

    def look(value: Any, is_picture: bool) -> None:
        if isinstance(value, list):
            for item in value:
                look(item, is_picture)
        elif isinstance(value, dict):
            kind = f"{value.get('medium', '')} {value.get('type', '')}"
            url = value.get("url")
            if (
                isinstance(url, str)
                and url.startswith("https://")
                and not TRACKER.search(url)
                and ("image" in kind or (is_picture and not kind.strip()))
            ):
                width = str(value.get("width", ""))
                found.append((int(width) if width.isdecimal() else 0, url))
            for name in ("content", "thumbnail"):
                look(value.get(name), True)

    for name in ("content", "thumbnail", "group"):
        look(entry.get(name), name != "group")
    look(entry.get("enclosure"), False)
    if found:
        entry["picture"] = max(found, key=lambda item: item[0])[1]


def _read_feed(content: bytes) -> Any:
    """Return an RSS or Atom feed as the same kind of data as JSON."""
    # Neither belongs in a feed, and entities can be made to use up all memory
    if b"<!DOCTYPE" in content or b"<!ENTITY" in content or b"<html" in content[:500]:
        raise ValueError("This is a web page, not data or a feed")
    try:
        root = ET.fromstring(content)  # noqa: S314
    except ET.ParseError as err:
        raise ValueError(f"The feed has a mistake: {err}") from err
    # RSS has everything in one channel
    data = _read_element(root[0] if len(root) == 1 else root)
    if isinstance(data, dict):
        for name in FEED_ENTRIES:
            for entry in data.get(name, []):
                _read_html(entry)
                _find_picture(entry)
    return data


def read_data(content: bytes) -> Any:
    """Return the data in a website's answer."""
    content = content.removeprefix(b"\xef\xbb\xbf").lstrip()
    if content[:9].lower() == b"<!doctype":
        raise ValueError("This is a web page, not data or a feed")
    if content.startswith(b"<"):
        return _read_codes(_read_feed(content))
    try:
        data = json.loads(content)
    except ValueError as err:
        raise ValueError("The website did not send JSON or a feed") from err
    return _read_codes(data)


@dataclass
class _WebsiteData:
    """The last answer from a website."""

    lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    data: Any = None
    time: float | None = None
    keep_seconds: int = 0

    def is_recent(self, keep_seconds: int) -> bool:
        """Return if the data is recent enough to use again."""
        return self.time is not None and monotonic() < self.time + keep_seconds


async def _async_open(
    session: ClientSession, url: str, headers: dict[str, str] | None
) -> ClientResponse:
    """Ask a website, without taking what the user filled in to another one."""
    if headers is None:
        return await session.get(url, timeout=FETCH_TIMEOUT)
    target = URL(url)
    for _ in range(MAX_REDIRECTS + 1):
        result = await session.get(
            target, headers=headers, timeout=FETCH_TIMEOUT, allow_redirects=False
        )
        if result.status not in REDIRECTS:
            return result
        result.release()
        old, target = target, target.join(URL(result.headers.get("Location", "")))
        is_upgrade = (old.scheme, target.scheme) == ("http", "https")
        if old.host != target.host or not (
            is_upgrade or old.origin() == target.origin()
        ):
            raise ValueError(f"The website sends you on to {target.host}")
    raise ValueError("The website keeps sending you on")


async def async_get_data(
    hass: HomeAssistant,
    url: str,
    keep_seconds: int,
    headers: dict[str, str] | None = None,
) -> Any:
    """Return a website's data, reusing a recent copy so it is not hammered.

    Headers are given, even if empty, when the user filled in a part of the request.
    """
    cache: dict[Any, _WebsiteData] = hass.data.setdefault(DATA_CACHE, {})
    request = (url, *sorted((headers or {}).items()))
    for key, entry in list(cache.items()):
        if (
            key != request
            and not entry.lock.locked()
            and not entry.is_recent(entry.keep_seconds)
        ):
            del cache[key]
    entry = cache.setdefault(request, _WebsiteData())
    async with entry.lock:
        if entry.is_recent(keep_seconds):
            return entry.data
        session = async_get_clientsession(hass)
        async with await _async_open(session, url, headers) as result:
            result.raise_for_status()
            content = bytearray()
            async for chunk in result.content.iter_chunked(65536):
                content += chunk
                if len(content) > MAX_SIZE:
                    raise ValueError("The website sent too much data")
        entry.data = await hass.async_add_executor_job(read_data, bytes(content))
        entry.time = monotonic()
        entry.keep_seconds = keep_seconds
        return entry.data


async def async_get_entity_data(
    hass: HomeAssistant,
    entity_id: str,
    action: str | None = None,
    data: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Return an entity's state and attributes, after running an action to update it."""
    locks: dict[str, asyncio.Lock] = hass.data.setdefault(ENTITY_LOCKS, {})
    # Another question must not change the entity before it is read
    async with locks.setdefault(entity_id, asyncio.Lock()):
        if action:
            domain, service = action.split(".", 1)
            started = dt_util.utcnow()
            async with asyncio.timeout(ACTION_TIMEOUT):
                await hass.services.async_call(
                    domain,
                    service,
                    data or {},
                    blocking=True,
                    # As a list, because some actions do nothing with only a name
                    target={"entity_id": [entity_id]},
                )
                # An old answer would be about something else
                while (
                    state := hass.states.get(entity_id)
                ) and state.last_reported < started:
                    await asyncio.sleep(0.1)
        state = hass.states.get(entity_id)
        if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            raise ValueError(f"{entity_id} is not available")
        attributes = json.loads(json_dumps(dict(state.attributes)))
    return attributes | {"entity_id": entity_id, "state": state.state}
