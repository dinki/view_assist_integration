"""Find the rounds of a game.

A game gets its rounds from a source. Another kind of game adds a class such as the one in
songs.py, its name to sources.py and what it needs to the schema in plugin_game.py.
"""

import hashlib
import logging
import random
import re
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Any, override

from aiohttp import ClientTimeout
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.storage import Store

from ...const import DOMAIN  # noqa: TID252
from ...typed import VAConfigEntry  # noqa: TID252
from ..plugin_game import ANY_CATEGORY, CATEGORY_PLACE
from ..plugins import STATE_DIR, ViewAssistPlugin, get_plugins_root

_LOGGER = logging.getLogger(__name__)

TIMEOUT = ClientTimeout(total=30)
MAX_FILE_SIZE = 5 * 1024 * 1024
# What fits on a small screen, and can be read in time
MAX_QUESTION_LENGTH = 220
MAX_CHOICE_LENGTH = 70
MAX_CHOICES = 4
# How many categories a mix is made of, as each is a download the first time
MIXED_CATEGORIES = 4
# How many rounds are remembered, so that they are not used again soon
MAX_USED = 3000
USED_STORE = f"{DOMAIN}.games"


@dataclass(frozen=True)
class Round:
    """Something to answer, with the choices."""

    question: str
    choices: tuple[str, ...]
    right: int
    category: str = ""

    @property
    def key(self) -> str:
        """Return a short code to remember it by."""
        return hashlib.sha256(self.question.lower().encode()).hexdigest()[:12]


class RoundSource(ABC):
    """Gives the rounds of a game."""

    def __init__(
        self, hass: HomeAssistant, plugin: ViewAssistPlugin, entry: VAConfigEntry
    ) -> None:
        """Initialise."""
        self.hass = hass
        self.entry = entry
        self.plugin = plugin
        self.options: dict[str, Any] = plugin.game["rounds"]

    @property
    def categories(self) -> list[str]:
        """Return the categories that can be chosen."""
        return self.options["categories"]

    @property
    def category_names(self) -> dict[str, list[str]]:
        """Return what categories are called that are not in the sentence file."""
        return {}

    @property
    def category_sizes(self) -> dict[str, int]:
        """Return how many rounds there are of a category, if that is known."""
        return {}

    @property
    def known_names(self) -> set[str]:
        """Return what else can be meant, such as the titles of all songs."""
        return set()

    async def async_prepare(self) -> None:
        """Get what is needed before the categories can be shown."""

    def _shuffle(self, rounds: list[Round]) -> list[Round]:
        """Put rounds in a random order."""
        return random.sample(rounds, len(rounds))

    async def async_choose(self, rounds: list[Round], count: int) -> list[Round]:
        """Return rounds that were not used lately, and remember them."""
        store: Store[dict[str, list[str]]] = Store(self.hass, 1, USED_STORE)
        saved = await store.async_load() or {}
        used = saved.get(self.plugin.name, [])
        known = set(used)
        new = self._shuffle([item for item in rounds if item.key not in known])
        # Starts again once nearly all of them had their turn
        chosen = (new if len(new) >= count else self._shuffle(rounds))[:count]
        saved[self.plugin.name] = [*used, *(item.key for item in chosen)][-MAX_USED:]
        await store.async_save(saved)
        return chosen

    @abstractmethod
    async def async_get_rounds(self, category: str, count: int) -> list[Round]:
        """Return new rounds. Raises an error if there are none."""


def read_questions(content: bytes, category: str = "") -> list[Round]:
    r"""Read a file with questions.

    Each has a line "#Q question", one "^ right answer", and one "A choice" per choice.
    """
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        text = content.decode("cp1252", "replace")
    rounds: dict[str, Round] = {}
    for block in re.split(r"(?m)^#Q ", text.replace("\r", ""))[1:]:
        question, _, rest = block.partition("\n^")
        question = " ".join(question.split())
        answer, _, rest = rest.partition("\n")
        answer = " ".join(answer.split())
        choices = tuple(
            " ".join(choice.split()) for choice in re.findall(r"(?m)^[A-Z] (.+)$", rest)
        )
        if (
            not 2 <= len(choices) <= MAX_CHOICES
            or len(set(choices)) != len(choices)
            or answer not in choices
            or not question
            or len(question) > MAX_QUESTION_LENGTH
            or max(map(len, choices)) > MAX_CHOICE_LENGTH
            or "\ufffd" in block
        ):
            continue
        found = Round(question, choices, choices.index(answer), category)
        rounds.setdefault(found.key, found)
    return list(rounds.values())


class QuestionFiles(RoundSource):
    """Questions from text files on a website, one for each category."""

    @override
    async def async_get_rounds(self, category: str, count: int) -> list[Round]:
        """Return questions that were not used lately."""
        if category == ANY_CATEGORY:
            number = min(MIXED_CATEGORIES, len(self.categories))
            chosen = random.sample(self.categories, number)
        elif category in self.categories:
            chosen = [category]
        else:
            raise ValueError(f"There is no category {category}")

        store: Store[dict[str, list[str]]] = Store(self.hass, 1, USED_STORE)
        saved = await store.async_load() or {}
        used = saved.get(self.plugin.name, [])
        pools = []
        for name in chosen:
            rounds = await self._async_get_category(name)
            fresh = set(used)
            new = [item for item in rounds if item.key not in fresh]
            # Starts again once nearly all of them had their turn
            pool = new if len(new) >= count else rounds
            pools.append(random.sample(pool, min(count, len(pool))))
        # In turn, so that a mix has as much of each
        mixed = [item for group in zip(*pools, strict=False) for item in group]
        result = mixed[:count]
        if not result:
            raise ValueError("There are no questions")
        random.shuffle(result)
        saved[self.plugin.name] = [*used, *(item.key for item in result)][-MAX_USED:]
        await store.async_save(saved)
        return result

    async def _async_get_category(self, category: str) -> list[Round]:
        """Return all questions of a category, which is downloaded only once."""
        folder = get_plugins_root(self.hass) / STATE_DIR / self.plugin.name
        file = folder / f"{category}.txt"
        content = await self.hass.async_add_executor_job(_read_file, file)
        if content is None:
            content = await self._async_download(category)
            # Kept only if it can be read
            if not await self.hass.async_add_executor_job(read_questions, content):
                raise ValueError(f"There are no questions about {category}")
            await self.hass.async_add_executor_job(_write_file, file, content)
        return await self.hass.async_add_executor_job(
            read_questions, content, category
        )

    async def _async_download(self, category: str) -> bytes:
        """Download the file of a category."""
        url = self.options["url"].replace(CATEGORY_PLACE, category)
        _LOGGER.debug("Downloading questions from %s", url)
        session = async_get_clientsession(self.hass)
        async with session.get(url, timeout=TIMEOUT) as response:
            response.raise_for_status()
            content = b""
            async for chunk in response.content.iter_chunked(65536):
                content += chunk
                if len(content) > MAX_FILE_SIZE:
                    raise ValueError("The file with questions is too big")
        return content


def _read_file(file: Path) -> bytes | None:
    """Return a file that was downloaded before."""
    try:
        return file.read_bytes()
    except FileNotFoundError:
        return None


def _write_file(file: Path, content: bytes) -> None:
    """Keep a file, replacing it only once it is complete."""
    file.parent.mkdir(parents=True, exist_ok=True)
    temporary = file.with_name(f"{file.name}.tmp")
    temporary.write_bytes(content)
    temporary.replace(file)
