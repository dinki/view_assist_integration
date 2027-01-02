"""The numbers to guess: thinks of one for each turn."""

import random
from dataclasses import dataclass, field
from typing import override

from ..plugins import ViewAssistPlugin
from .rounds import RoundSource

HIGHEST_NUMBER = 1000


def get_range(plugin: ViewAssistPlugin) -> tuple[int, int]:
    """Return the lowest and highest number, from the settings of the plugin."""
    low = int(plugin.settings.get("lowest", 1))
    high = int(plugin.settings.get("highest", 100))
    low = max(0, min(low, HIGHEST_NUMBER - 1))
    return low, max(low + 1, min(high, HIGHEST_NUMBER))


@dataclass
class SecretNumber:
    """One round: the number to find, and what was guessed so far."""

    secret: int
    guesses: list[int] = field(default_factory=list)


class SecretNumbers(RoundSource):
    """Thinks of the numbers."""

    @property
    @override
    def categories(self) -> list[str]:
        """Return the categories that can be chosen. This game has none."""
        return []

    @override
    async def async_get_rounds(self, category: str, count: int) -> list[SecretNumber]:
        """Return one secret number for each turn."""
        low, high = get_range(self.plugin)
        return [SecretNumber(random.randint(low, high)) for _ in range(count)]
