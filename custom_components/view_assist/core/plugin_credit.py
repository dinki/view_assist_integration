"""Show where a plugin's data comes from, as a logo or a text in a corner.

Most feeds have a name and a logo of their own, which are used unless the plugin has
others.
"""

import asyncio
from base64 import b64encode
from dataclasses import dataclass
from html import escape
from io import BytesIO
from time import monotonic
from typing import Any
from urllib.parse import urlsplit

import voluptuous as vol
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from PIL import Image

from ..const import DOMAIN  # noqa: TID252
from .plugin_data import FEED_ENTRIES
from .plugin_pictures import SVG_TYPE, get_pictures

LOGOS = f"{DOMAIN}_plugin_logos"
KEEP_SECONDS = 24 * 60 * 60
MAX_LOGOS = 50
# The answer waits for it, but only the first time
MAX_WAIT = 5
# Enough for the largest one on a display, as it is sent with the page
LOGO_SIZE = (400, 160)
MAX_SVG_SIZE = 20 * 1024

LOGO = "logo"
TEXT = "text"
NO_BACKDROP = "none"
LIGHT = "light"
DARK = "dark"
BACKDROPS = {
    NO_BACKDROP: "none",
    LIGHT: "rgb(255 255 255 / 90%)",
    DARK: "rgb(0 0 0 / 65%)",
}
# The height of a logo and of text, in percent of the screen's height
SIZES = {"small": (5, 3), "medium": (7, 4), "large": (10, 5.5)}
PADDING = 0.8
GAP = 1.5
EDGE = 2
# Below the clock, if that is shown
HEADER_EDGE = 21

CREDIT_SCHEMA = vol.Schema(
    {
        vol.Optional("enabled", default=False): bool,
        vol.Optional("show", default=LOGO): vol.In([LOGO, TEXT, "both"]),
        # Empty for the website's own
        vol.Optional("logo", default=""): vol.Any(
            "", vol.All(cv.url, vol.Match(r"^https://"))
        ),
        vol.Optional("corner", default="bottom_right"): vol.In(
            ["top_left", "top_right", "bottom_left", "bottom_right"]
        ),
        vol.Optional("size", default="medium"): vol.In(list(SIZES)),
        vol.Optional("color", default="#ffffff"): vol.Match(r"^#[0-9a-fA-F]{6}$"),
        vol.Optional("behind", default=DARK): vol.In(list(BACKDROPS)),
    }
)

# How the panel writes the padding of text on a picture that fills the screen
ARTICLE_PADDING = "padding:{{ 24 if show_header else 5 }}vh 4vw 5vh;"
# A picture with less than this to see has too little to tell its colors from
MIN_VISIBLE = 0.01
MIN_SHARE = 0.15


@dataclass
class Logo:
    """A logo that can be shown."""

    link: str
    # What it needs behind it
    behind: str


def _get_link(value: Any) -> str:
    """Return the address of a picture in a feed."""
    if isinstance(value, list):
        return next((link for item in value if (link := _get_link(item))), "")
    if isinstance(value, dict):
        value = value.get("url") or value.get("href")
    if not isinstance(value, str):
        return ""
    # Displays only get pictures from secure addresses, which old feeds often have too
    if value.startswith("http://"):
        value = f"https://{value.removeprefix('http://')}"
    return value if value.startswith("https://") else ""


def find_source(data: Any, url: str) -> dict[str, str]:
    """Return the name and logo of a feed, or else the name of the website."""
    host = urlsplit(url).hostname or ""
    name = "" if "{" in host else host.removeprefix("www.").removeprefix("api.")
    logo = ""
    if isinstance(data, dict) and any(key in data for key in FEED_ENTRIES):
        channel = data.get("channel")
        feed = channel if isinstance(channel, dict) else data
        if isinstance(title := feed.get("title"), str) and title:
            name = title
        logo = next(
            (
                link
                for place in (data, feed)
                for key in ("image", "logo", "icon")
                if (link := _get_link(place.get(key)))
            ),
            "",
        )
    return {"name": name, "logo": logo}


def _get_height(credit: dict[str, Any], has_logo: bool) -> float:
    """Return the height of a credit, in percent of the screen's height."""
    logo, text = SIZES[credit["size"]]
    return (logo if has_logo else text * 1.2) + 2 * PADDING


def make_room(template: str, credit: dict[str, Any], has_logo: bool) -> str:
    """Return a template with its text moved away from the credit.

    Only for the layout that has its text on a picture, which is known by its padding.
    """
    room = _get_height(credit, has_logo) + GAP
    if credit["corner"].startswith("top"):
        header, top, bottom = HEADER_EDGE + room, EDGE + room, 5
    else:
        header, top, bottom = 24, 5, EDGE + room
    return template.replace(
        ARTICLE_PADDING,
        f"padding:{{{{ {header:g} if show_header else {top:g} }}}}vh 4vw {bottom:g}vh;",
    )


def add_credit(
    html: str,
    credit: dict[str, Any],
    logo: str,
    text: str,
    show_header: bool,
    full_screen: bool,
) -> str:
    """Return a plugin's HTML with its credit in a corner."""
    if not credit["enabled"] or not html.strip():
        return html
    # Without a logo, the text takes its place
    if credit["show"] == LOGO and logo:
        text = ""
    if not logo and not text:
        return html

    logo_size, text_size = SIZES[credit["size"]]
    parts = []
    if logo:
        parts.append(
            f'<img src="{escape(logo)}" alt="" style="display:block; '
            f'height:{logo_size}vh; width:auto; max-width:35vw; object-fit:contain">'
        )
    if text:
        parts.append(f"<span>{escape(text)}</span>")
    badge = (
        '<div style="display:flex; align-items:center; gap:1.2vw; max-width:80vw; '
        f"padding:{PADDING}vh 1.2vw; border-radius:1.2vh; "
        f"background:{BACKDROPS[credit['behind']]}; color:{credit['color']}; "
        f'font-size:{text_size}vh; line-height:1.2; text-align:left">'
        f"{''.join(parts)}</div>"
    )
    edge, side = credit["corner"].split("_")
    if full_screen:
        distance = HEADER_EDGE if edge == "top" and show_header else EDGE
        return (
            f'<div style="position:relative; height:100%">{html}'
            f'<div style="position:absolute; z-index:1; {edge}:{distance}vh; '
            f'{side}:4vw">{badge}</div></div>'
        )
    # Here it gets its own line, and the rest is made smaller if there is no room for it
    used, room = (54, 66) if show_header else (86, 88)
    scale = min(1, (room - _get_height(credit, bool(logo)) - GAP) / used)
    content = f'<div style="zoom:{scale:.3g}">{html}</div>' if scale < 1 else html
    align = "flex-start" if side == "left" else "flex-end"
    margin = "bottom" if edge == "top" else "top"
    line = (
        f'<div style="display:flex; justify-content:{align}; '
        f'margin-{margin}:{GAP}vh">{badge}</div>'
    )
    lines = [line, content] if edge == "top" else [content, line]
    return f'<div style="width:100%">{"".join(lines)}</div>'


def _choose_backdrop(pixels: Image.Image) -> str:
    """Return what a logo needs behind it to be seen."""
    total = pixels.width * pixels.height
    visible = pixels.getchannel("A").point(lambda alpha: 255 if alpha > 127 else 0)
    count = visible.histogram()[255]
    if count > total * 0.98:
        # It brings its own
        return NO_BACKDROP
    if count < total * MIN_VISIBLE:
        return LIGHT
    shades = pixels.convert("L").histogram(visible)
    return LIGHT if sum(shades[:80]) > count * MIN_SHARE else DARK


def _read_logo(body: bytes, content_type: str) -> Logo | None:
    """Return a downloaded logo, or None if it is no picture."""
    if not body:
        return None
    if content_type == SVG_TYPE:
        if len(body) > MAX_SVG_SIZE:
            return None
        # Most are made for a white page. In an img tag it cannot run scripts
        return Logo(_to_link(body, content_type), LIGHT)
    try:
        with Image.open(BytesIO(body)) as picture:
            pixels = picture.convert("RGBA")
        pixels.thumbnail(LOGO_SIZE)
        small = BytesIO()
        pixels.save(small, "WEBP", quality=90)
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
        return None
    return Logo(_to_link(small.getvalue(), "image/webp"), _choose_backdrop(pixels))


def _to_link(body: bytes, content_type: str) -> str:
    """Return a picture as an address that holds the picture itself."""
    return f"data:{content_type};base64,{b64encode(body).decode()}"


async def async_get_logo(hass: HomeAssistant, url: str) -> Logo | None:
    """Return a logo, or None if it cannot be shown.

    It hardly ever changes, so it is kept for long, and a website that fails later does
    not matter.
    """
    logos: dict[str, tuple[float, Logo]] = hass.data.setdefault(LOGOS, {})
    known = logos.get(url)
    if known and monotonic() - known[0] < KEEP_SECONDS:
        return known[1]
    try:
        async with asyncio.timeout(MAX_WAIT):
            picture = await get_pictures(hass).async_download(url)
    except TimeoutError:
        picture = (b"", "")
    logo = await hass.async_add_executor_job(_read_logo, *picture)
    if not logo:
        return known[1] if known else None
    logos.pop(url, None)
    logos[url] = (monotonic(), logo)
    while len(logos) > MAX_LOGOS:
        del logos[next(iter(logos))]
    return logo


async def async_get_credit_logo(
    hass: HomeAssistant, credit: dict[str, Any], data: Any
) -> str:
    """Return the logo that a plugin shows with this data, if any."""
    if not credit["enabled"] or credit["show"] == TEXT:
        return ""
    url = credit["logo"] or find_source(data, "")["logo"]
    logo = await async_get_logo(hass, url) if url else None
    return logo.link if logo else ""
