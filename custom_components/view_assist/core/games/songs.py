"""Songs to guess, from the library of Music Assistant.

A satellite plays a short clip that is cut from the start of a song. It is not played with
a music player, as those show the title.
"""

import asyncio
import contextlib
import logging
import random
import re
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any, override
from urllib.parse import urljoin

from aiohttp import ClientTimeout
from homeassistant.components.ffmpeg import get_ffmpeg_manager
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from ..plugin_game import ANY_CATEGORY
from ..plugins import SOURCE_ERRORS
from .answers import simplify
from .rounds import Round, RoundSource

if TYPE_CHECKING:
    from music_assistant_client import MusicAssistantClient

_LOGGER = logging.getLogger(__name__)

MUSIC_ASSISTANT = "music_assistant"
PAGE_SIZE = 500
MAX_SONGS = 20000
MIN_SECONDS, MAX_SECONDS = 60, 900
# A category with fewer songs is not worth choosing
MIN_CATEGORY_SONGS = 10
# Used in place of songs that cannot be played
SPARE_SONGS = 5
# They are all read when a game starts
MAX_PLAYLISTS = 12
PLAYLIST_PREFIX = "playlist-"
TIMEOUT = ClientTimeout(total=30)
CUT_TIMEOUT = 30
# How much of a song Music Assistant gives
PREVIEW_SECONDS = 30
# Of the clips, in bytes a second
CLIP_RATE = 24000
MAX_PREVIEW_SIZE = 10 * 1024 * 1024
MAX_COVER_SIZE = 8 * 1024 * 1024
MIN_CLIP_SIZE = 8 * 1024
# One of the sizes that Music Assistant makes
COVER_SIZE = 512
COVER_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
# The year of these is not the year of the song
LIVE = "live"
MIXED_ALBUMS = ("compilation", "soundtrack", "live", "unknown")


@dataclass(frozen=True)
class Song(Round):
    """A song to guess."""

    uri: str = ""
    artists: tuple[str, ...] = ()
    album: str = ""
    year: int = 0
    sources: tuple[tuple[str, str], ...] = ()
    image: dict[str, Any] | None = field(default=None, compare=False, hash=False)

    @property
    def title(self) -> str:
        """Return what it is called."""
        return self.question

    @property
    @override
    def key(self) -> str:
        """Return what to remember it by. The same song can be on more albums."""
        return f"{simplify(self.artists[0])}|{simplify(self.title)}"[:120]


@dataclass(frozen=True)
class OpenSong:
    """A song that is ready to be played and shown."""

    song: Song
    clip: bytes
    cover: tuple[bytes, str] | None


def _get_year(value: Any) -> int:
    """Return the year of a date, or 0."""
    match = re.match(r"\d{4}", str(value or ""))
    return int(match[0]) if match else 0


def _has_word(text: str, words: list[str]) -> bool:
    """Return if one of the words, such as "rock", is in a text such as "hard rock"."""
    return any(f" {word} " in f" {text} " for word in words)


def _get_skipped(options: dict[str, Any]) -> dict[str, list[str]]:
    """Return the words of what is left out."""
    return {
        key: [simplify(word) for word in options.get(f"skip_{key}", [])]
        for key in ("titles", "artists", "genres", "playlists")
    }


def _read_song(
    track: dict[str, Any], album: dict[str, Any], skip: dict[str, list[str]]
) -> tuple[Song, list[str], int] | None:
    """Return a song, its genres and its year if that is known, if it can be guessed."""
    meta = track.get("metadata") or {}
    mapping = track.get("album") or {}
    title = str(track.get("name") or "").strip()
    artists = tuple(
        name
        for artist in track.get("artists") or []
        if (name := str(artist.get("name") or "").strip())
    )
    # The tags of the song itself say more than those of its album
    tags = meta.get("genres") or (album.get("metadata") or {}).get("genres") or []
    genres = [simplify(tag) for tag in tags]
    sources = tuple(
        (str(source["provider_instance"]), str(source["item_id"]))
        for source in track.get("provider_mappings") or []
        if source.get("available", True)
    )
    if (
        # A playlist can have a radio station in it
        track.get("media_type", "track") != "track"
        or not simplify(title)
        or not artists
        or not sources
        or not MIN_SECONDS <= (track.get("duration") or 0) <= MAX_SECONDS
        or _has_word(simplify(title), skip["titles"])
        or simplify(artists[0]) in ("", *skip["artists"])
        or any(_has_word(genre, skip["genres"]) for genre in genres)
    ):
        return None
    album_year = album.get("year") or mapping.get("year") or 0
    year = _get_year(meta.get("release_date"))
    if not year and album.get("album_type") not in MIXED_ALBUMS:
        year = album_year
    images = [mapping.get("image"), *(meta.get("images") or [])]
    song = Song(
        question=title,
        choices=(),
        right=0,
        uri=str(track.get("uri") or ""),
        artists=artists,
        album=str(mapping.get("name") or ""),
        year=year or album_year,
        sources=sources,
        image=next(
            (image for image in images if image and image.get("type") == "thumb"), None
        ),
    )
    return song, genres, year


def read_songs(
    tracks: list[dict[str, Any]],
    albums: list[dict[str, Any]],
    options: dict[str, Any],
    lists: dict[str, list[dict[str, Any]]] | None = None,
    skip_live: bool = False,
) -> dict[str, list[Song]]:
    """Return the songs that can be guessed, for each category that has enough.

    The lists are the favorites and the playlists, as they are not found by their tags.
    """
    by_id = {str(album["item_id"]): album for album in albums}
    skip = _get_skipped(options)
    # By name too, as a playlist can have a song without the details of its album
    live_albums = {
        simplify(album["name"]) for album in albums if album.get("album_type") == LIVE
    }

    def is_skipped(track: dict[str, Any], album: dict[str, Any]) -> bool:
        """Return if a song was recorded live, and those are left out."""
        if not skip_live:
            return False
        name = (track.get("album") or {}).get("name")
        return (
            _has_word(simplify(track.get("version") or ""), [LIVE])
            or album.get("album_type") == LIVE
            or (not album and bool(name) and simplify(name) in live_albums)
        )

    wanted = {
        key: [simplify(word) for word in category.get("genres", [])]
        for key, category in options["categories"].items()
    }
    songs: dict[str, Song] = {}
    # When songs are from. Not known for those that are only on a collection
    years: dict[str, int] = {}
    found: dict[str, dict[str, Song]] = {key: {} for key in options["categories"]}
    for track in tracks:
        album = by_id.get(str((track.get("album") or {}).get("item_id"))) or {}
        if is_skipped(track, album) or not (read := _read_song(track, album, skip)):
            continue
        song, genres, year = read
        # The first release is the original
        if song.key not in songs or 0 < year < years.get(song.key, 9999):
            songs[song.key] = song
            years[song.key] = year or 9999
        for key in wanted:
            if any(_has_word(genre, wanted[key]) for genre in genres):
                found[key][song.key] = song
    for key, category in options["categories"].items():
        first, last = category.get("years", (1, 0))
        found[key] |= {
            song_key: songs[song_key]
            for song_key, year in years.items()
            if first <= year <= last
        }
    for key, items in (lists or {}).items():
        for track in items:
            if not is_skipped(track, {}) and (read := _read_song(track, {}, skip)):
                # The one of the library has more details
                song = songs.get(read[0].key, read[0])
                found.setdefault(key, {})[song.key] = song
    return {ANY_CATEGORY: list(songs.values())} | {
        key: [songs.get(song_key, song) for song_key, song in items.items()]
        for key, items in found.items()
        if len(items) >= MIN_CATEGORY_SONGS
    }


class MusicLibrary(RoundSource):
    """Songs from Music Assistant."""

    _songs: dict[str, list[Song]] | None = None
    _spares: list[Song]
    _names: dict[str, list[str]]

    @property
    @override
    def category_names(self) -> dict[str, list[str]]:
        """Return what the playlists are called."""
        return self._names if self._songs else {}

    @property
    @override
    def categories(self) -> list[str]:
        """Return the genres and decades that there are enough songs of."""
        return [key for key in self._songs or {} if key != ANY_CATEGORY]

    @property
    @override
    def category_sizes(self) -> dict[str, int]:
        """Return how many songs there are of each genre, decade and playlist."""
        return {key: len(songs) for key, songs in (self._songs or {}).items()}

    @property
    @override
    def known_names(self) -> set[str]:
        """Return all titles and artists."""
        songs = (self._songs or {}).get(ANY_CATEGORY, [])
        return {name for song in songs for name in (song.title, *song.artists)}

    def _get_client(self) -> MusicAssistantClient:
        """Return the connection of the Music Assistant integration."""
        entries = self.hass.config_entries.async_loaded_entries(MUSIC_ASSISTANT)
        player = self.entry.runtime_data.core.musicplayer_device
        entity = er.async_get(self.hass).async_get(player) if player else None
        # There can be more than one server
        entries.sort(key=lambda e: not entity or e.entry_id != entity.config_entry_id)
        if not entries:
            raise HomeAssistantError("Music Assistant is not connected")
        return entries[0].runtime_data.mass

    @asynccontextmanager
    async def _connect(self) -> AsyncIterator[MusicAssistantClient]:
        """Use Music Assistant, with its errors as those of Home Assistant."""
        client = self._get_client()
        # Only there if the integration is
        from music_assistant_models.errors import (  # noqa: PLC0415
            MusicAssistantError,
        )

        try:
            async with asyncio.timeout(60):
                yield client
        except MusicAssistantError as err:
            raise HomeAssistantError(f"Music Assistant: {err!r}") from err

    async def _async_get_library(
        self, client: MusicAssistantClient, kind: str, **options: Any
    ) -> list[dict[str, Any]]:
        """Return everything of one kind in the library."""
        items: list[dict[str, Any]] = []
        while len(items) < MAX_SONGS:
            # The client's own function leaves out the genres of newer servers
            page = await client.send_command(
                f"music/{kind}/library_items",
                limit=PAGE_SIZE,
                offset=len(items),
                order_by="name",
                summary=False,
                **options,
            )
            items += page
            if len(page) < PAGE_SIZE:
                break
        return items

    @override
    async def async_prepare(self) -> None:
        """Read the library, to know the genres and decades."""
        if self._songs is not None:
            return
        options = (
            {"favorite": True}
            if self.plugin.settings.get("favorites_only", False)
            else {}
        )
        async with self._connect() as client:
            tracks = await self._async_get_library(client, "tracks", **options)
            albums = await self._async_get_library(client, "albums")
            lists = await self._async_get_playlists(client)
            for key, category in self.options["categories"].items():
                if category.get("favorites"):
                    lists[key] = (
                        tracks
                        if options
                        else await self._async_get_library(
                            client, "tracks", favorite=True
                        )
                    )
        self._songs = await self.hass.async_add_executor_job(
            read_songs,
            tracks,
            albums,
            self.options,
            lists,
            self.plugin.settings.get("skip_live", True),
        )
        _LOGGER.debug(
            "Songs to guess: %s", {key: len(songs) for key, songs in self._songs.items()}
        )

    async def _async_get_playlists(
        self, client: MusicAssistantClient
    ) -> dict[str, list[dict[str, Any]]]:
        """Return the songs of the playlists, and remember what they are called."""
        skipped = _get_skipped(self.options)["playlists"]
        playlists = {
            f"{PLAYLIST_PREFIX}{item['item_id']}": item
            for item in await self._async_get_library(client, "playlists")
            if not _has_word(simplify(item["name"]), skipped)
        }
        playlists = dict(list(playlists.items())[:MAX_PLAYLISTS])
        results = await asyncio.gather(
            *(
                client.send_command(
                    "music/playlists/playlist_tracks",
                    item_id=item["item_id"],
                    provider_instance_id_or_domain=item.get("provider") or "library",
                )
                for item in playlists.values()
            ),
            return_exceptions=True,
        )
        # Such as "tracks", which nobody says
        extra = {
            simplify(word)
            for word in (self.plugin.text.get("words") or {}).get("playlist") or []
        }
        self._names = {}
        songs = {}
        for (key, item), result in zip(playlists.items(), results, strict=True):
            if isinstance(result, BaseException):
                _LOGGER.debug("Cannot read playlist %s: %r", item["name"], result)
                continue
            name = str(item["name"])
            words = simplify(name).split()
            short = " ".join(word for word in words if word not in extra)
            self._names[key] = [name, *([short] if short else [])]
            songs[key] = result
        return songs

    @override
    async def async_get_rounds(self, category: str, count: int) -> list[Round]:
        """Return songs that were not used lately."""
        await self.async_prepare()
        songs = (self._songs or {}).get(category)
        if not songs:
            raise ValueError(f"There are no songs for {category}")
        chosen = await self.async_choose(songs, count + SPARE_SONGS)
        if len(chosen) <= count:
            self._spares = []
            return chosen
        self._spares = chosen[count:]
        return chosen[:count]

    @override
    def _shuffle(self, rounds: list[Round]) -> list[Round]:
        """Mix them, with as many artists as there are."""
        seen: dict[str, int] = {}
        order = []
        for song in random.sample(rounds, len(rounds)):
            artist = simplify(song.artists[0])
            seen[artist] = seen.get(artist, 0) + 1
            order.append((seen[artist], song))
        # Keeps the random order of those with the same number
        return [song for _, song in sorted(order, key=lambda item: item[0])]

    async def async_open(self, song: Song) -> OpenSong:
        """Get a song ready, or another one if it cannot be played."""
        while True:
            try:
                clip = await self._async_get_clip(song)
            except SOURCE_ERRORS as err:
                _LOGGER.debug("Cannot play %s: %s", song.uri, err)
                if not self._spares:
                    raise
                song = self._spares.pop()
                continue
            return OpenSong(song, clip, await self._async_get_cover(song))

    async def _async_download(self, url: str, max_size: int) -> tuple[bytes, str]:
        """Return a file and what it is."""
        session = async_get_clientsession(self.hass)
        async with session.get(url, timeout=TIMEOUT) as response:
            response.raise_for_status()
            content = b""
            async for chunk in response.content.iter_chunked(65536):
                content += chunk
                if len(content) > max_size:
                    raise ValueError("The file is too big")
            return content, response.content_type

    async def _async_get_clip(self, song: Song) -> bytes:
        """Return the start of a song."""
        provider, item_id = song.sources[0]
        async with self._connect() as client:
            # Only works for a minute, and is a path on the server if it is not a website
            url = await client.send_command(
                "music/tracks/preview",
                provider_instance_id_or_domain=provider,
                item_id=item_id,
            )
            content, _ = await self._async_download(
                urljoin(client.server_url, url), MAX_PREVIEW_SIZE
            )
        return await self._async_cut(content)

    async def _async_cut(self, content: bytes) -> bytes:
        """Cut a clip from a random place, or the start, of what there is of a song."""
        try:
            seconds = max(3, min(int(self.plugin.settings.get("clip_seconds", 10)), 25))
        except (TypeError, ValueError):
            seconds = 10
        if self.plugin.settings.get("random_start", True):
            start = random.uniform(0, PREVIEW_SECONDS - seconds)
            with contextlib.suppress(ValueError):
                clip = await self._async_cut_from(content, start, seconds)
                # It is shorter if there was not enough left of the song
                if len(clip) >= 0.9 * seconds * CLIP_RATE:
                    return clip
        return await self._async_cut_from(content, 0, seconds)

    async def _async_cut_from(
        self, content: bytes, start: float, seconds: int
    ) -> bytes:
        """Cut a clip without the silence before it, and nothing that names the song."""
        filters = (
            f"atrim=start={start:.2f},asetpts=PTS-STARTPTS,"
            # The silence at the end too, or a clip can be mostly that
            "silenceremove=start_periods=1:start_threshold=-50dB,"
            "areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
            "asetpts=PTS-STARTPTS,"
            f"atrim=0:{seconds},asetpts=PTS-STARTPTS,loudnorm=I=-16:TP=-1.5,"
            f"afade=t=in:d=0.1,afade=t=out:st={seconds - 0.7}:d=0.7"
        )
        arguments = ("-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-vn")
        arguments += ("-map_metadata", "-1", "-af", filters, "-ar", "44100", "-ac", "2")
        arguments += ("-b:a", "192k", "-f", "mp3", "pipe:1")
        process = await asyncio.create_subprocess_exec(
            get_ffmpeg_manager(self.hass).binary,
            *arguments,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        try:
            async with asyncio.timeout(CUT_TIMEOUT):
                clip, error = await process.communicate(content)
        finally:
            if process.returncode is None:
                process.kill()
        if process.returncode or len(clip) < MIN_CLIP_SIZE:
            raise ValueError(f"No clip: {error.decode(errors='replace')[:200]}")
        return clip

    async def _async_get_cover(self, song: Song) -> tuple[bytes, str] | None:
        """Return the picture of the album, if there is one."""
        if not song.image:
            return None
        image = SimpleNamespace(**{"proxy_id": None, **song.image})
        try:
            client = self._get_client()
            size = 0 if image.remotely_accessible else COVER_SIZE
            content, content_type = await self._async_download(
                client.get_image_url(image, size), MAX_COVER_SIZE
            )
        except (*SOURCE_ERRORS, AttributeError) as err:
            _LOGGER.debug("No cover for %s: %s", song.uri, err)
            return None
        return (content, content_type) if content_type in COVER_TYPES else None
