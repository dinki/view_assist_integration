"""A game where players say the title and the artist of a song they hear."""

import asyncio
import logging
from time import monotonic
from typing import Any, override

from .answers import simplify
from .media import GameMedia
from .session import (
    GRACE_SECONDS,
    READ_TIMEOUT,
    GamePaused,
    GameSession,
    Player,
)
from .song_answers import Guess, SongWords
from .songs import COVER_TYPES, OpenSong, Song

_LOGGER = logging.getLogger(__name__)

TITLE_POINTS = 1
ARTIST_POINTS = 1
# Extra, for who knows both
BOTH_POINTS = 1
MAX_POINTS = TITLE_POINTS + ARTIST_POINTS + BOTH_POINTS
SONG_REVEAL_SECONDS = 7
# How often a song can be heard again
MAX_REPEATS = 1


def get_points(guess: Guess) -> int:
    """Return the points for what was right."""
    return (
        guess.title * TITLE_POINTS
        + guess.artist * ARTIST_POINTS
        + (guess.title and guess.artist) * BOTH_POINTS
    )


class SongSession(GameSession):
    """Plays songs, and shows nothing about them until the turn is over."""

    _points_per_round = MAX_POINTS

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        """Initialise."""
        super().__init__(*args, **kwargs)
        self._words = SongWords(self.plugin.text.get("words") or {})
        self._media = GameMedia(self.hass)
        self._known: set[str] | None = None

    @override
    async def async_run(self) -> None:
        """Play until the players stop."""
        try:
            await super().async_run()
        finally:
            self._media.clear()

    @override
    async def _play_round(self, item: Song, number: int, total: int) -> None:
        """Play a song and show what it was."""
        if self._known is None:
            self._known = await self.hass.async_add_executor_job(
                self._words.read_known, self._source.known_names
            )
        player = self._turn
        self._forget_actions()
        await self._show("song", stage="wait", number=number, total=total)
        await self._wait_until_idle()
        opened, _ = await asyncio.gather(
            self._source.async_open(item), self._say_turn(player)
        )
        song = opened.song
        guess, heard = await self._guess(
            song, self._media.add(opened.clip, "audio/mpeg", "mp3")
        )
        points = get_points(guess)
        player.score += points
        await self._reveal(opened, guess, points, heard)

    async def _say_turn(self, player: Player) -> None:
        """Say whose turn it is."""
        if len(self._players) > 1 and self.plugin.settings.get("read_question", True):
            await self._announce(message=self._say_text("say_turn", player=player.name))

    async def _guess(self, song: Song, clip: str) -> tuple[Guess, str]:
        """Return what was right in the first answer, and what was heard."""
        repeats = 0
        artist = song.artists[0]
        await self._show(stage="listen")
        self._listen(media_id=clip)
        play_end = monotonic() + READ_TIMEOUT
        while True:
            self._check_paused()
            # Only the button to end the game
            self._take_action()
            now = monotonic()
            is_heard = self._listening is not None and self._listening.done()
            if self._ends_at is None and (
                is_heard or now > play_end or self._is_microphone_open
            ):
                # The time starts once the clip is over
                self._ends_at = now + self._seconds
                await self._show(stage="answer")
            if is_heard and (heard := self._take_heard((song.title, artist))):
                found = self._words.check(
                    heard, song.title, song.artists, self._known
                )
                # A song can be called "Pass" or "Again"
                if found == Guess() and self._words.is_any("pass", heard):
                    return found, ""
                if (
                    found == Guess()
                    and repeats < MAX_REPEATS
                    and self._words.is_any("repeat", heard)
                ):
                    repeats += 1
                    self._ends_at = None
                    await self._show(stage="listen")
                    self._listen(media_id=clip)
                    play_end = monotonic() + READ_TIMEOUT
                    continue
                # Nobody has to wait for the time once the answer is given
                return found, heard
            if self._ends_at is not None:
                if now > self._ends_at + (GRACE_SECONDS if self._listening else 0):
                    return Guess(), ""
                if not self._listening and now < self._ends_at:
                    self._listen()
            await asyncio.sleep(0.1)

    async def _reveal(
        self, opened: OpenSong, guess: Guess, points: int, heard: str
    ) -> None:
        """Show and say what it was."""
        song = opened.song
        artist = " & ".join(song.artists)
        cover = ""
        if opened.cover:
            content, content_type = opened.cover
            cover = self._media.add(content, content_type, COVER_TYPES[content_type])
        result = (
            "both"
            if guess.title and guess.artist
            else "title"
            if guess.title
            else "artist"
            if guess.artist
            else "none"
        )
        await self._show(
            "reveal",
            title=song.title,
            artist=artist,
            # Not twice the same, for a single
            album="" if simplify(song.album) == simplify(song.title) else song.album,
            year=song.year,
            cover=cover,
            points=points,
            result=result,
            heard=heard,
            has_title=guess.title,
            has_artist=guess.artist,
        )
        text = self._say_text(f"say_{result}", title=song.title, artist=artist)
        try:
            await self._wait(
                self._play(text, "right" if points else "wrong"), SONG_REVEAL_SECONDS
            )
        except GamePaused:
            # This song is done, so the pause is for the next one
            _LOGGER.debug("Paused after a song")
