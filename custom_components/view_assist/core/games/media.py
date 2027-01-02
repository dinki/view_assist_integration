"""Sounds and pictures of a game, for satellites and displays, which cannot sign in.

They are kept in memory and served from a random address, so that the address of a song
does not give away what it is.
"""

import secrets

from aiohttp import web
from homeassistant.components.http import HomeAssistantView
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.http import KEY_HASS

from ...const import DOMAIN  # noqa: TID252

MEDIA_PATH = "/api/view_assist/game/"
DATA_MEDIA = "game_media"
DATA_VIEW = "game_media_view"


class GameMediaView(HomeAssistantView):
    """Serves what belongs to a random address."""

    url = MEDIA_PATH + "{key}"
    name = "api:view_assist:game"
    requires_auth = False

    async def get(self, request: web.Request, key: str) -> web.Response:
        """Serve a sound or a picture."""
        media = request.app[KEY_HASS].data[DOMAIN].get(DATA_MEDIA, {})
        if (found := media.get(key)) is None:
            return web.Response(status=404)
        content, content_type = found
        return web.Response(
            body=content,
            content_type=content_type,
            headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
        )


@callback
def async_register_media_view(hass: HomeAssistant) -> None:
    """Register the address, which survives a reload as it cannot be removed."""
    if not hass.data[DOMAIN].get(DATA_VIEW):
        hass.http.register_view(GameMediaView)
        hass.data[DOMAIN][DATA_VIEW] = True


class GameMedia:
    """What one game serves."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialise."""
        self._media: dict[str, tuple[bytes, str]] = hass.data[DOMAIN].setdefault(
            DATA_MEDIA, {}
        )
        self._keys: list[str] = []

    def add(self, content: bytes, content_type: str, extension: str) -> str:
        """Serve something, and return its address."""
        key = f"{secrets.token_urlsafe(24)}.{extension}"
        self._media[key] = (content, content_type)
        self._keys.append(key)
        return f"{MEDIA_PATH}{key}"

    def clear(self) -> None:
        """Stop serving everything of this game."""
        for key in self._keys:
            self._media.pop(key, None)
        self._keys.clear()
