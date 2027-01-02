"""Understand who sings a song and what it is called, from one spoken sentence."""

import re
from collections.abc import Iterable
from dataclasses import dataclass
from difflib import SequenceMatcher
from typing import Any

from .answers import Words, get_segments, get_windows, simplify

# How much a guess must look like the answer, as names are often heard a bit differently
MIN_LIKENESS = 0.8
# Short names look like many others, so they must be right
MIN_LIKE_LENGTH = 5
# More than that between other words, as there is more to look like it
MIN_LIKENESS_INSIDE = 0.86
MIN_INSIDE_LENGTH = 6
# How much of a long title is enough
MIN_PORTION_WORDS = 3
MIN_PORTION = 0.7
# How long the text between brackets is, to be enough
MIN_PART_WORDS = 2
MAX_KNOWN_WORDS = 8
# Where the first word and the word after the last one are
Span = tuple[int, int]


@dataclass(frozen=True)
class Guess:
    """What was right."""

    title: bool = False
    artist: bool = False

    def __or__(self, other: Guess) -> Guess:
        """Add what was right in another guess."""
        return Guess(self.title or other.title, self.artist or other.artist)


def _is_like(said: str, name: str, likeness: float = MIN_LIKENESS) -> bool:
    """Return if two names sound about the same, however they are split in words."""
    said, name = said.replace(" ", ""), name.replace(" ", "")
    if said == name:
        return bool(name)
    if min(len(said), len(name)) < MIN_LIKE_LENGTH:
        return False
    # Another number is another song
    if re.findall(r"\d+", said) != re.findall(r"\d+", name):
        return False
    matcher = SequenceMatcher(None, said, name, False)
    # The first is much faster, and never less
    return (
        matcher.real_quick_ratio() >= likeness and matcher.ratio() >= likeness
    )


class SongWords(Words):
    """The words of one language that are listened for while a song is guessed."""

    def __init__(self, words: dict[str, Any]) -> None:
        """Initialise."""
        super().__init__(words)
        self._common = set(map(self._clean, self.get("common")))

    def _clean(self, text: str) -> str:
        """Return a text in the form that is compared."""
        return self._plain(simplify(text))

    def _get_titles(self, title: str) -> set[str]:
        """Return the ways to say a title."""
        # Not "(Remastered 2011)" or " - Live"
        bare = re.sub(r"[(\[].*?[)\]]", " ", title)
        names = {title, bare, re.split(r"\s[-–/]\s", bare)[0]}
        # "(I Can't Get No) Satisfaction" and "Sweet Dreams (Are Made of This)"
        names.add(re.sub(r"[()\[\]]", " ", title))
        # Either song of "Foreplay / Long Time", and "Killing Is My Business..."
        names.update(re.split(r"\s*/\s*|\.{3}|…", bare))
        # "Too Old to Rock 'n' Roll, Too Young to Die"
        names.update(
            part
            for part in bare.split(",")
            if len(part.split()) >= MIN_PORTION_WORDS
        )
        # "What's My Name" of "Who Am I (What's My Name)?", and not "(Part One)"
        extras = set(self.get("extras"))
        names.update(
            part
            for part in re.findall(r"[(\[](.*?)[)\]]", title)
            if len(part.split()) >= MIN_PART_WORDS
            and not extras & set(simplify(part).split())
        )
        return {clean for name in names if (clean := self._clean(name))}

    def read_known(self, names: Iterable[str]) -> set[str]:
        """Return other titles and artists in the form that is compared."""
        bare = (re.sub(r"[(\[].*?[)\]]", " ", name) for name in names)
        return {clean for name in bare if (clean := self._clean(name))}

    def _find(self, words: list[str], names: set[str], known: set[str]) -> set[Span]:
        """Return where one of the names is between other words."""
        spans = set()
        for name in names:
            size = len(name.split())
            # A word more or less, as "Def Leppard" can be heard as "deaf leopard" or "defleppard"
            for length in {max(1, size - 1), size, size + 1}:
                for start, end in get_windows(words, length):
                    said = " ".join(words[start:end])
                    # Short words in a row easily look like another one
                    least = MIN_INSIDE_LENGTH + 3 * (length != size)
                    if said == name or (
                        min(len(said), len(name)) >= least
                        and _is_like(said, name, MIN_LIKENESS_INSIDE)
                    ):
                        spans.add((start, end))
        return {span for span in spans if not self._is_other(words, span, names, known)}

    @staticmethod
    def _is_other(
        words: list[str], span: Span, names: set[str], known: set[str]
    ) -> bool:
        """Return if it is a part of something else, as "One" is of "One More Night"."""
        start, end = span
        return any(
            (said := " ".join(words[first:last])) in known and said not in names
            for first in range(max(0, end - MAX_KNOWN_WORDS), start + 1)
            for last in range(end, min(len(words), first + MAX_KNOWN_WORDS) + 1)
            if last - first > end - start
        )

    def _find_inside(
        self, sentence: str, titles: set[str], names: set[str], known: set[str]
    ) -> Guess:
        """Return what was right between words of someone else, or of a television."""
        words = self._join(self._clean(sentence)).split()
        title_spans = self._find(words, titles, known)
        artist_spans = self._find(words, names, known)
        alone = {self._clean(self._strip(part)) for part in get_segments(sentence)}
        by = self.get("by")
        # "One by U2" or "U2 One"
        pairs = [
            (title, artist)
            for title in title_spans
            for artist in artist_spans
            if title[1] == artist[0]
            or artist[1] == title[0]
            or (title[1] + 1 == artist[0] and words[title[1]] in by)
        ]
        def is_clear(span: Span) -> bool:
            """Return if nobody says it by chance, such as "one" or "home"."""
            said = " ".join(words[span[0] : span[1]])
            return said in alone or (said not in self._common and len(said) > 2)

        return Guess(
            bool(pairs)
            or any(map(is_clear, title_spans))
            or self._has_portion(words, titles, known),
            bool(pairs) or any(map(is_clear, artist_spans)),
        )

    @staticmethod
    def _has_portion(words: list[str], titles: set[str], known: set[str]) -> bool:
        """Return if most of a long title was said."""
        said = f" {' '.join(words)} "
        for title in titles:
            parts = title.split()
            for size in range(MIN_PORTION_WORDS, len(parts)):
                for start, end in get_windows(parts, size):
                    part = " ".join(parts[start:end])
                    if (
                        len(part) >= MIN_PORTION * len(title)
                        and f" {part} " in said
                        # That is another song
                        and part not in known
                    ):
                        return True
        return False

    def _get_artists(self, artists: tuple[str, ...]) -> set[str]:
        """Return the ways to say who sings it. One of them is enough."""
        names = set(artists)
        guests = "|".join(map(re.escape, self.get("guests")))
        for artist in artists:
            # Tom Petty & The Heartbreakers
            names.add(re.split(r"(?i)\s+(?:&|and|\+)\s+(?:the|his|her)\s+", artist)[0])
            if guests:
                names.add(re.split(rf"(?i)[\s(]+(?:{guests})\b", artist)[0])
        cleaned = {clean for name in names if (clean := self._clean(name))}
        # Only a last name is fine too, such as Springsteen
        last = {
            words[1]
            for name in cleaned
            if len(words := name.split()) == 2 and len(words[1]) >= MIN_LIKE_LENGTH
        }
        return cleaned | last

    def check(
        self,
        sentence: str,
        title: str,
        artists: tuple[str, ...],
        known: set[str] | None = None,
    ) -> Guess:
        """Return what was right in "title by artist", or in only one of them.

        Other titles and artists are known, so that a part of them is not an answer.
        """
        said = self._join(self._clean(self._strip(simplify(sentence))))
        full = self._join(self._clean(sentence))
        titles, names = self._get_titles(title), self._get_artists(artists)
        by = self.get("by")
        if not full:
            return Guess()

        # Every way to split it, as "Stand by Me by Ben E King" has two
        parts = [(said, said), (full, full)]
        for text in {said, full}:
            words = text.split()
            parts += [
                (" ".join(words[:place]), " ".join(words[place + 1 :]))
                for place, word in enumerate(words)
                if word in by
            ]
            # Without "by", in any order
            parts += [
                pair
                for place in range(1, len(words))
                for pair in (
                    (" ".join(words[:place]), " ".join(words[place:])),
                    (" ".join(words[place:]), " ".join(words[:place])),
                )
                if self._is_one(pair[1], names, exact=True)
                and self._is_one(pair[0], titles, exact=False)
            ]
        guess = Guess()
        for first, second in parts:
            # Also as it was said, for a title such as "That's the Way"
            is_title = any(
                self._is_one(text, titles) for text in {first, self._strip(first)}
            )
            is_artist = any(
                self._is_one(text, names) for text in {second, self._strip(second)}
            )
            if first == second and is_title and is_artist:
                # The song is called like the band, and then it is both
                return Guess(True, True)
            guess |= Guess(is_title, is_artist)
        return guess | self._find_inside(sentence, titles, names, known or set())

    def _join(self, text: str) -> str:
        """Make "and the artist is" the same as "by"."""
        for phrase in self.get("between"):
            text = f" {text} ".replace(f" {self._clean(phrase)} ", " by ").strip()
        return text

    @staticmethod
    def _is_one(said: str, names: set[str], exact: bool = False) -> bool:
        """Return if something is one of the names."""
        if exact:
            return said.replace(" ", "") in {name.replace(" ", "") for name in names}
        return any(_is_like(said, name) for name in names)
