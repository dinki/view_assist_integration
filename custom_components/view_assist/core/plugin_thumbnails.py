"""Keep what a plugin showed in the panel, as its picture in the list of plugins.

It is the plugin's HTML with its pictures in it, so that the list does not ask any
website for them again.
"""

import asyncio
import json
import re
import shutil
from base64 import b64encode
from html import unescape
from io import BytesIO
from pathlib import Path
from typing import Any

from homeassistant.core import HomeAssistant
from PIL import Image

from .plugin_pictures import IMAGE, SVG_TYPE, get_pictures
from .plugins import PluginEditError, ViewAssistPlugin

# Made by the author, for the list of plugins on GitHub
SCREENSHOT_FILE = "screenshot.png"
# Not .html, as a change to one of those loads the plugins again
PAGE_FILE = "picture.json"
MAX_PAGE_SIZE = 3 * 1024 * 1024
MAX_PICTURES = 60
MAX_SVG_SIZE = 200 * 1024
# The preview is 960 by 480, and is shown smaller than that
PICTURE_SIZE = (960, 960)
QUALITY = 80
BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
# A picture in a style, whose quotes may be escaped in a style attribute
QUOTE = r"(?:[\"']|&quot;|&#3[49];)?"
STYLE_IMAGE = re.compile(
    rf"(url\(\s*{QUOTE})(https://[^\s\"'()]+?)({QUOTE}\s*\))", re.IGNORECASE
)


def find_thumbnail(plugin: ViewAssistPlugin) -> Path | None:
    """Return the file with a plugin's picture, which is the latest one."""
    page = (plugin.path if plugin.is_own else plugin.edits_path) / PAGE_FILE
    files = {}
    for file in (page, plugin.path / SCREENSHOT_FILE):
        try:
            files[file] = file.stat().st_mtime_ns
        except OSError:
            continue
    # The user's own picture of an author's plugin stays when that gets an update
    if page in files and not plugin.is_own:
        return page
    return max(files, key=files.__getitem__, default=None)


def get_thumbnail_time(plugin: ViewAssistPlugin) -> int:
    """Return when a plugin's picture was made, or 0 without one."""
    try:
        file = find_thumbnail(plugin)
        return file.stat().st_mtime_ns // 1_000_000 if file else 0
    except OSError:
        return 0


def _embed(body: bytes, content_type: str) -> str:
    """Return a picture as an address that holds the picture itself."""
    if content_type == SVG_TYPE:
        # In an img tag or a style it cannot run scripts
        if not body or len(body) > MAX_SVG_SIZE:
            return BLANK
    else:
        try:
            with Image.open(BytesIO(body)) as picture:
                picture.thumbnail(PICTURE_SIZE)
                small = BytesIO()
                picture.convert("RGBA").save(small, "WEBP", quality=QUALITY)
        except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
            return BLANK
        body, content_type = small.getvalue(), "image/webp"
    return f"data:{content_type};base64,{b64encode(body).decode()}"


async def async_create_page(
    hass: HomeAssistant, html: str, show_header: bool, full_screen: bool
) -> str:
    """Return a plugin's HTML with its pictures in it, as it is kept."""
    found = [match[3] for match in IMAGE.finditer(html)]
    found += [match[2] for match in STYLE_IMAGE.finditer(html)]
    urls = list(dict.fromkeys(unescape(url) for url in found))[:MAX_PICTURES]
    pictures = get_pictures(hass)
    downloads = await asyncio.gather(*(pictures.async_download(url) for url in urls))

    def create() -> str:
        embedded = {
            url: _embed(*download)
            for url, download in zip(urls, downloads, strict=True)
        }

        def find(url: str) -> str:
            return embedded.get(unescape(url), BLANK)

        page = IMAGE.sub(lambda m: f"{m[1]}{m[2]}{find(m[3])}{m[2]}", html)
        page = STYLE_IMAGE.sub(lambda m: f"{m[1]}{find(m[2])}{m[3]}", page)
        return json.dumps(
            {"html": page, "show_header": show_header, "full_screen": full_screen}
        )

    page = await hass.async_add_executor_job(create)
    if len(page) > MAX_PAGE_SIZE:
        raise PluginEditError("picture", "The picture is too big")
    return page


def save_page(plugin: ViewAssistPlugin, page: str) -> None:
    """Keep a page as the picture of a plugin."""
    folder = plugin.path if plugin.is_own else plugin.edits_path
    folder.mkdir(parents=True, exist_ok=True)
    temporary = folder / f"{PAGE_FILE}.tmp"
    temporary.write_text(page, encoding="utf-8")
    temporary.replace(folder / PAGE_FILE)


def read_page(file: Path) -> dict[str, Any]:
    """Return a page that was kept."""
    if file.stat().st_size > MAX_PAGE_SIZE:
        raise ValueError("The picture is too big")
    return json.loads(file.read_text(encoding="utf-8"))


def copy_thumbnail(plugin: ViewAssistPlugin, folder: Path) -> None:
    """Give a copy of a plugin the same picture."""
    if file := find_thumbnail(plugin):
        shutil.copyfile(file, folder / file.name)
