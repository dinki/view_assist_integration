"""What a plugin says about its game in plugin.yaml, and an example to preview it."""

from typing import Any
from urllib.parse import urlsplit

import voluptuous as vol
from homeassistant.helpers import config_validation as cv

# The category that mixes all others
ANY_CATEGORY = "any"
CATEGORY_PLACE = "{category}"


def _check_rounds_url(value: Any) -> str:
    """Check the address of the files that rounds come from."""
    url = cv.string(value)
    parts = urlsplit(url)
    if parts.scheme != "https" or not parts.hostname or "{" in parts.netloc:
        raise vol.Invalid("the address must start with https://")
    if CATEGORY_PLACE not in url:
        raise vol.Invalid(f"the address must have {CATEGORY_PLACE} in it")
    return url


CATEGORY = vol.Match(r"^[a-z0-9-]+$")
WORDS = [cv.string]
YEARS = vol.All([vol.All(int, vol.Range(min=1000, max=9999))], vol.Length(min=2, max=2))

# Questions with choices, in a text file for each category
QUESTIONS_SCHEMA = {
    vol.Required("source"): "question_files",
    vol.Required("url"): _check_rounds_url,
    vol.Required("categories"): vol.All([CATEGORY], vol.Length(min=1)),
}
# Songs in the library of Music Assistant, with what is in their genre or when they are from
SONGS_SCHEMA = {
    vol.Required("source"): "music_assistant",
    vol.Required("categories"): {
        CATEGORY: vol.Any(
            {vol.Required("genres"): WORDS},
            {vol.Required("years"): YEARS},
            {vol.Required("favorites"): True},
        )
    },
    vol.Optional("skip_titles"): WORDS,
    vol.Optional("skip_artists"): WORDS,
    vol.Optional("skip_genres"): WORDS,
    vol.Optional("skip_playlists"): WORDS,
}

# Numbers that the game thinks of itself
NUMBERS_SCHEMA = {vol.Required("source"): "secret_numbers"}

# Where the rounds of a game come from. Each kind has a class in core/games/sources.py
GAME_SCHEMA = vol.Schema(
    {
        vol.Required("rounds"): vol.Any(
            QUESTIONS_SCHEMA, SONGS_SCHEMA, NUMBERS_SCHEMA
        )
    }
)


def get_example_state(text: dict[str, Any]) -> dict[str, Any]:
    """Return a game halfway, to show what a plugin looks like in the settings."""
    example = text.get("example") or {}
    choices = [str(choice) for choice in example.get("choices") or ["1", "2", "3", "4"]]
    return {
        "phase": "question",
        "players": [
            {"name": f"{text.get('player', '')} {number}".strip(), "score": score}
            | {"is_turn": number == 1, "is_winner": False}
            for number, score in ((1, 2), (2, 1))
        ],
        "category": str(example.get("category", "")),
        "question": str(example.get("question", "")),
        "choices": [
            {"index": index, "letter": letter, "text": choice}
            | {"is_right": False, "is_chosen": False}
            for index, (letter, choice) in enumerate(
                zip("ABCD", choices, strict=False)
            )
        ],
        "number": 3,
        "total": 5,
        "heard": "",
        "is_muted": False,
        "result": "",
        # Another kind of game has other screens
        **(example.get("state") or {}),
    }
