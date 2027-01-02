"""Understand what players say. Every word comes from the sentence file of the plugin."""

import re
import unicodedata
from dataclasses import dataclass, field
from difflib import SequenceMatcher
from typing import Any

LETTERS = "ABCD"
# How much an answer must look like a choice, and how much less it looks like the others
MIN_LIKENESS = 0.75
MIN_LEAD = 0.15
# More than that between other words, as there is more to look like it
MIN_LIKENESS_INSIDE = 0.85
MIN_INSIDE_LENGTH = 6


def simplify(text: Any) -> str:
    """Return a text in lower case, without accents and punctuation."""
    text = unicodedata.normalize("NFKD", str(text).lower().replace("&", " and "))
    text = "".join(char for char in text if not unicodedata.combining(char))
    text = re.sub(r"['’`]", "", text)
    # 1,000 is one number
    text = re.sub(r"(?<=\d),(?=\d{3})", "", text)
    return " ".join(re.sub(r"[^\w]+", " ", text).split())


def _has(text: str, words: str) -> bool:
    """Return if whole words are in a text."""
    return bool(words) and f" {words} " in f" {text} "


def get_segments(sentence: str) -> list[str]:
    """Return the parts of a sentence, as someone else often talks before or after."""
    parts = re.split(r"[.,;:!?…]+(?=\s|$)|\s[-–—]\s", sentence)
    return [part for part in map(simplify, parts) if part]


def get_windows(words: list[str], size: int) -> list[tuple[int, int]]:
    """Return where every few words in a row start and end."""
    return [(start, start + size) for start in range(len(words) - size + 1)]


class Words:
    """The words of one language that a game listens for."""

    def __init__(self, words: dict[str, Any]) -> None:
        """Initialise."""
        self._words = words
        self._cleaned: dict[str, list[str]] = {}
        self._numbers = {
            simplify(word): str(number)
            for number, word in enumerate(words.get("numbers") or [])
        }

    def get(self, key: str) -> list[str]:
        """Return the words for something, the longest first."""
        if key not in self._cleaned:
            words = (simplify(word) for word in self._words.get(key) or [])
            self._cleaned[key] = sorted(words, key=len, reverse=True)
        return self._cleaned[key]

    def is_any(self, key: str, sentence: str) -> bool:
        """Return if a sentence is one of the phrases."""
        return self._strip(simplify(sentence)) in {
            self._strip(phrase) for phrase in self.get(key)
        }

    def _strip(self, text: str) -> str:
        """Leave out words that say nothing, at the start and the end."""
        before, after = self.get("before"), self.get("after")
        changed = True
        while changed:
            changed = False
            for words in before:
                if text.startswith(f"{words} "):
                    text, changed = text[len(words) + 1 :], True
                    break
            for words in after:
                if text.endswith(f" {words}"):
                    text, changed = text[: -len(words) - 1], True
                    break
        return text

    def _without_articles(self, text: str) -> str:
        """Leave out words such as "the"."""
        articles = set(self.get("articles"))
        return " ".join(word for word in text.split() if word not in articles)

    def with_digits(self, text: str) -> str:
        """Write numbers such as "three" in digits."""
        return " ".join(self._numbers.get(word, word) for word in text.split())

    def _plain(self, text: str) -> str:
        """Return a text in the form that is compared."""
        return self.with_digits(self._without_articles(text))

    def find_choice(self, sentence: str, choices: list[str]) -> int | None:
        """Return which choice was said, or nothing if that is not clear."""
        said = simplify(sentence)
        if not said:
            return None
        short = self._strip(said)
        options = [self._plain(simplify(choice)) for choice in choices]

        # The text of a choice goes first, as "two" can be an answer and not the second one
        for text in (self._plain(said), self._plain(short)):
            if text and options.count(text) == 1:
                return options.index(text)
        if (place := self._find_place(short, len(choices))) is not None:
            return place
        found = self._find_like(self._plain(short), options)
        return self._find_inside(sentence, options) if found is None else found

    def _find_inside(self, sentence: str, options: list[str]) -> int | None:
        """Return the choice that was said between other words, if it is only one."""
        # On its own between two stops, such as "B. And now the news."
        segments = [self._strip(segment) for segment in get_segments(sentence)]
        found = {self._find_place(segment, len(options)) for segment in segments}
        # "the answer is B", or "the second one"
        text = self._without_articles(simplify(sentence))
        letters = self._words.get("letters") or {}
        for index, letter in enumerate(LETTERS[: len(options)]):
            sounds = {letter.lower(), *map(simplify, letters.get(letter) or [])}
            if any(
                _has(text, self._without_articles(f"{marker} ") + f" {sound}")
                for marker in self.get("markers")
                for sound in sounds
            ):
                found.add(index)
        for index, names in enumerate((self._words.get("places") or [])[: len(options)]):
            clean = (self._without_articles(simplify(name)) for name in names)
            if any(" " in name and _has(text, name) for name in clean):
                found.add(index)
        # Not heard exactly, or only a last name
        words = self._plain(simplify(sentence)).split()
        names = [option.split()[-1] for option in options]
        for index, option in enumerate(options):
            size = len(option.split())
            if (
                size == 2
                and len(names[index]) >= MIN_INSIDE_LENGTH
                and sum(_has(other, names[index]) for other in options) == 1
                and names[index] in words
            ):
                found.add(index)
            for start, end in get_windows(words, size):
                part = " ".join(words[start:end])
                if len(option) >= MIN_INSIDE_LENGTH and self._is_near(part, option):
                    found.add(index)
        found.discard(None)
        return found.pop() if len(found) == 1 else None

    @staticmethod
    def _is_near(said: str, option: str) -> bool:
        """Return if a few words are about the same as a choice."""
        # Another number is another answer
        if re.findall(r"\d+", said) != re.findall(r"\d+", option):
            return False
        ratio = SequenceMatcher(None, said, option, False).ratio()
        return ratio >= MIN_LIKENESS_INSIDE

    def _find_place(self, text: str, count: int) -> int | None:
        """Return the choice of a letter or a place, such as "b" or "the second one"."""
        for index, letter in enumerate(LETTERS[:count]):
            sounds = (self._words.get("letters") or {}).get(letter) or []
            if text in {letter.lower(), *(simplify(sound) for sound in sounds)}:
                return index
        bare = self._without_articles(text)
        for index, names in enumerate((self._words.get("places") or [])[:count]):
            if bare in {self._without_articles(simplify(name)) for name in names}:
                return index
        last = {self._without_articles(name) for name in self.get("last")}
        if bare in last:
            return count - 1
        return None

    @staticmethod
    def _find_like(said: str, options: list[str]) -> int | None:
        """Return the choice that was clearly meant, also if it was not heard exactly."""
        if not said:
            return None
        # The longest, as "New York" also has "York" in it
        inside = sorted(
            (index for index, option in enumerate(options) if _has(said, option)),
            key=lambda index: -len(options[index]),
        )
        if inside and all(
            _has(options[inside[0]], options[index]) for index in inside[1:]
        ):
            return inside[0]
        if inside:
            return None
        # A part that only one of them has, such as a last name
        parts = [index for index, option in enumerate(options) if _has(option, said)]
        if parts and len(said) > 2:
            return parts[0] if len(parts) == 1 else None

        scores = sorted(
            (
                (SequenceMatcher(None, said, option, False).ratio(), index)
                for index, option in enumerate(options)
            ),
            reverse=True,
        )
        # Another number is another answer, however much it looks like it
        best, index = scores[0]
        if re.findall(r"\d+", said) != re.findall(r"\d+", options[index]):
            return None
        second = scores[1][0] if len(scores) > 1 else 0
        return index if best >= MIN_LIKENESS and best - second >= MIN_LEAD else None


@dataclass
class SetupRequest:
    """What someone said on the screen where a game is set up."""

    category: str = ""
    players: int = 0
    questions: int = 0
    names: list[str] = field(default_factory=list)
    start: bool = False

    @property
    def has_choice(self) -> bool:
        """Return if something was chosen for the game."""
        return bool(self.category or self.players or self.questions or self.names)

    @property
    def is_understood(self) -> bool:
        """Return if there was anything in it."""
        return self.has_choice or self.start


def read_setup(
    sentence: str,
    words: Words,
    categories: dict[str, list[str]],
    household: list[str],
) -> SetupRequest:
    """Return what was asked for, such as "movies with 3 players"."""
    text = words.with_digits(simplify(sentence))
    request = SetupRequest()
    found = [
        (len(name), category)
        for category, names in categories.items()
        for name in map(simplify, names)
        if _has(text, name)
    ]
    if found:
        request.category = max(found)[1]
    for key in ("players", "questions"):
        for word in words.get(key):
            if match := re.search(rf"\b(\d+) {re.escape(word)}\b", text):
                setattr(request, key, int(match[1]))
                break
    request.names = [name for name in household if _has(text, simplify(name))]
    request.start = any(_has(text, word) for word in words.get("start"))
    return request
