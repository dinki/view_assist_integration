"""The kinds of games, by where their rounds come from."""

from homeassistant.core import HomeAssistant

from ...typed import VAConfigEntry  # noqa: TID252
from ..plugins import ViewAssistPlugin
from .rounds import QuestionFiles, RoundSource
from .secret_numbers import SecretNumbers
from .songs import MusicLibrary

SOURCES: dict[str, type[RoundSource]] = {
    "question_files": QuestionFiles,
    "music_assistant": MusicLibrary,
    "secret_numbers": SecretNumbers,
}


def get_round_source(
    hass: HomeAssistant, plugin: ViewAssistPlugin, entry: VAConfigEntry
) -> RoundSource:
    """Return the source of the rounds of a plugin's game."""
    return SOURCES[plugin.game["rounds"]["source"]](hass, plugin, entry)
