"""Download the pictures of View Assist plugins for the displays.

If one of a website's addresses does not work, a display can wait for it for longer than
the view is open. Home Assistant moves on to the next address straight away. It also
starts before the display has opened the view.
"""

import asyncio
import hashlib
import hmac
import logging
import re
import secrets
from dataclasses import dataclass
from html import escape, unescape
from http import HTTPStatus
from ipaddress import ip_address
from socket import SOCK_STREAM
from time import monotonic

from aiohttp import ClientError, ClientResponseError, ClientTimeout, web
from homeassistant.components.http import HomeAssistantView
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from yarl import URL

from ..const import DOMAIN  # noqa: TID252

_LOGGER = logging.getLogger(__name__)

PICTURES = f"{DOMAIN}_plugin_pictures"
PICTURE_URL = f"/api/{DOMAIN}/plugin_picture"
TIMEOUT = ClientTimeout(total=10)
MAX_SIZE = 10 * 1024 * 1024
MAX_TOTAL = 40 * 1024 * 1024
MAX_PICTURES = 200
KEEP_SECONDS = 600
RETRY_SECONDS = 30

IMAGE = re.compile(
    r"(<img\b[^>]*?\ssrc\s*=\s*)([\"'])(https://[^\"']+)\2", re.IGNORECASE
)
# Not SVG, which can hold scripts that would run as a part of Home Assistant
SVG_TYPE = "image/svg+xml"
TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"}


@dataclass
class _Picture:
    """A picture that a plugin showed."""

    url: str
    download: asyncio.Task[bool] | None = None
    time: float = 0
    is_failed: bool = False
    body: bytes = b""
    content_type: str = ""


class PluginPictures:
    """The latest pictures. Only those that a plugin showed can be asked for."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialise."""
        self.hass = hass
        self._key = secrets.token_bytes(32)
        self._pictures: dict[str, _Picture] = {}

    def add(self, url: str) -> str:
        """Start downloading a picture, and return the address to show it from."""
        name = self._add(url)
        self._start(self._pictures[name])
        return f"{PICTURE_URL}/{name}"

    async def async_download(self, url: str) -> tuple[bytes, str]:
        """Return a picture and its type. It is empty if it could not be downloaded."""
        picture = self._pictures[self._add(url)]
        await asyncio.shield(self._start(picture))
        return picture.body, picture.content_type

    def _add(self, url: str) -> str:
        """Return the secret name of a picture, which is now the latest one."""
        name = hmac.new(self._key, url.encode(), hashlib.sha256).hexdigest()[:32]
        # The latest one is last
        picture = self._pictures.pop(name, None) or _Picture(url)
        self._pictures[name] = picture
        while len(self._pictures) > MAX_PICTURES:
            del self._pictures[next(iter(self._pictures))]
        return name

    def _start(self, picture: _Picture) -> asyncio.Task[bool]:
        """Return the download of a picture, which is a new one if it is too old."""
        download = picture.download
        age = monotonic() - picture.time
        if download is None or (
            download.done()
            and (
                age > KEEP_SECONDS
                # A failed one is not tried again while the display waits
                or (picture.is_failed and age > RETRY_SECONDS)
                or (not picture.is_failed and not picture.body)
            )
        ):
            download = picture.download = self.hass.async_create_background_task(
                self._async_download(picture), f"{DOMAIN} plugin picture"
            )
        return download

    async def _async_download(self, picture: _Picture) -> bool:
        """Download a picture, and return if that worked."""
        picture.body = b""
        started = monotonic()
        try:
            try:
                body, content_type = await self._async_fetch(picture.url)
            except ClientResponseError as err:
                if err.status < HTTPStatus.INTERNAL_SERVER_ERROR:
                    raise
                # A busy website often answers the second time
                await asyncio.sleep(1)
                body, content_type = await self._async_fetch(picture.url)
        except (ClientError, OSError, ValueError) as err:
            picture.is_failed = True
            picture.time = monotonic()
            _LOGGER.debug(
                "Could not download %s: %s", picture.url, err or type(err).__name__
            )
            return False
        picture.is_failed = False
        picture.body = body
        picture.content_type = content_type
        picture.time = monotonic()
        _LOGGER.debug("Downloaded %s in %.1f s", picture.url, picture.time - started)
        self._make_room(picture)
        return True

    async def _async_fetch(self, url: str) -> tuple[bytes, str]:
        """Return a picture from a website, and its type."""
        await self._async_check_host(URL(url).host)
        session = async_get_clientsession(self.hass)
        async with session.get(url, timeout=TIMEOUT, max_redirects=3) as result:
            result.raise_for_status()
            if result.url.host != URL(url).host:
                await self._async_check_host(result.url.host)
            if result.content_type not in {*TYPES, SVG_TYPE}:
                raise ValueError(f"It is {result.content_type}")
            body = bytearray()
            async for chunk in result.content.iter_chunked(65536):
                body += chunk
                if len(body) > MAX_SIZE:
                    raise ValueError("It is too big")
            return bytes(body), result.content_type

    async def _async_check_host(self, host: str | None) -> None:
        """Check that a website does not use Home Assistant to reach the home network."""
        found = await self.hass.loop.getaddrinfo(host, 443, type=SOCK_STREAM)
        for *_, address in found:
            if not ip_address(address[0]).is_global:
                raise ValueError("It is not on the internet")

    def _make_room(self, latest: _Picture) -> None:
        """Forget the oldest downloads if there are too many."""
        total = sum(len(picture.body) for picture in self._pictures.values())
        for picture in self._pictures.values():
            if total <= MAX_TOTAL:
                return
            if picture is not latest:
                total -= len(picture.body)
                picture.body = b""

    async def async_get(self, name: str) -> web.Response:
        """Return a picture. If that fails, the display can still try it itself."""
        if not (picture := self._pictures.get(name)):
            return web.Response(status=HTTPStatus.NOT_FOUND)
        # Another display may be waiting for it too
        await asyncio.shield(self._start(picture))
        if not picture.body or picture.content_type == SVG_TYPE:
            return web.Response(
                status=HTTPStatus.FOUND,
                headers={"Location": picture.url, "Cache-Control": "no-store"},
            )
        return web.Response(
            body=picture.body,
            content_type=picture.content_type,
            headers={
                "Cache-Control": f"private, max-age={KEEP_SECONDS}",
                "Content-Security-Policy": "default-src 'none'; sandbox",
                "X-Content-Type-Options": "nosniff",
            },
        )


class PluginPictureView(HomeAssistantView):
    """Sends a plugin's picture. An img tag cannot sign in, but the name is a secret."""

    url = f"{PICTURE_URL}/{{name}}"
    name = f"api:{DOMAIN}:plugin_picture"
    requires_auth = False

    def __init__(self, pictures: PluginPictures) -> None:
        """Initialise."""
        self.pictures = pictures

    async def get(self, request: web.Request, name: str) -> web.Response:
        """Send a picture."""
        return await self.pictures.async_get(name)


def get_pictures(hass: HomeAssistant) -> PluginPictures:
    """Return the pictures that plugins showed."""
    pictures: PluginPictures | None = hass.data.get(PICTURES)
    if pictures is None:
        pictures = hass.data[PICTURES] = PluginPictures(hass)
        hass.http.register_view(PluginPictureView(pictures))
    return pictures


def use_downloaded_pictures(hass: HomeAssistant, html: str) -> str:
    """Return a plugin's HTML with its pictures coming from Home Assistant."""
    pictures = get_pictures(hass)
    return IMAGE.sub(
        lambda match: (
            f"{match[1]}{match[2]}{escape(pictures.add(unescape(match[3])))}{match[2]}"
        ),
        html,
    )
