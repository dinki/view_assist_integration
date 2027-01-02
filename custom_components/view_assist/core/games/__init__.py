"""Games on a satellite's screen, which are plugins with a game in their plugin.yaml.

The plugin has the look, the words and the settings. This has what all games share: the
players, turns, time and score, and listening without a wake word.
"""

import logging
from asyncio import Task
from typing import Any

import voluptuous as vol
from homeassistant.components.websocket_api import (
    ActiveConnection,
    async_register_command,
    websocket_command,
)
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from ...const import DOMAIN  # noqa: TID252
from ...helpers import (  # noqa: TID252
    get_config_entry_by_entity_id,
    get_entity_id_by_browser_id,
)
from ...typed import VAConfigEntry, VAEvent, VAEventType  # noqa: TID252
from ..plugins import ViewAssistPlugin
from .media import async_register_media_view
from .number_session import NumberSession
from .session import GameSession
from .song_session import SongSession

_LOGGER = logging.getLogger(__name__)

# How a game is played, if it is not with questions and choices
SESSIONS: dict[str, type[GameSession]] = {
    "music_assistant": SongSession,
    "secret_numbers": NumberSession,
}


class GamesManager:
    """Class to start and end games."""

    @classmethod
    def get(cls, hass: HomeAssistant) -> GamesManager | None:
        """Get the games manager."""
        try:
            return hass.data[DOMAIN][cls.__name__]
        except KeyError:
            return None

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialise."""
        self.hass = hass
        self.config = config
        self._games: dict[str, tuple[GameSession, Task[None]]] = {}

    async def async_setup(self) -> bool:
        """Set up the games manager."""
        async_register_command(self.hass, handle_game_action)
        async_register_media_view(self.hass)
        return True

    async def async_unload(self) -> bool:
        """End all games."""
        for entry_id in list(self._games):
            self.async_end(entry_id)
        return True

    @callback
    def async_start(
        self,
        entry: VAConfigEntry,
        plugin: ViewAssistPlugin,
        category: str = "",
        players: int = 0,
    ) -> None:
        """Start a game on a satellite, in place of one that is going on."""
        self.async_end(entry.entry_id)
        kind = SESSIONS.get(plugin.game["rounds"]["source"], GameSession)
        session = kind(self.hass, entry, plugin, category, players)

        @callback
        def handle_event(event: VAEvent) -> None:
            # A display that has just connected again does not know about the game
            if event.event_name == VAEventType.BROWSER_REGISTERED:
                session.send()

        unsub: CALLBACK_TYPE = async_dispatcher_connect(
            self.hass, f"{DOMAIN}_{entry.entry_id}_event", handle_event
        )
        # Home Assistant cancels it when the satellite is reloaded
        task = entry.async_create_background_task(
            self.hass, session.async_run(), f"view_assist_game_{entry.entry_id}"
        )
        self._games[entry.entry_id] = (session, task)

        @callback
        def handle_done(done: Task[None]) -> None:
            unsub()
            if (game := self._games.get(entry.entry_id)) and game[1] is done:
                del self._games[entry.entry_id]
            if not done.cancelled() and (err := done.exception()):
                _LOGGER.error("The game %s stopped", plugin.name, exc_info=err)

        task.add_done_callback(handle_done)

    @callback
    def async_end(self, entry_id: str) -> bool:
        """End the game on a satellite, and return if there was one."""
        if not (game := self._games.pop(entry_id, None)):
            return False
        game[1].cancel()
        return True

    @callback
    def async_handle_action(self, entry_id: str, action: str, value: str) -> None:
        """Pass on a touch to the game on a satellite."""
        if game := self._games.get(entry_id):
            game[0].handle_action(action, value)


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/game_action",
        vol.Required("browser_id"): str,
        vol.Required("action"): vol.All(str, vol.Length(max=20)),
        vol.Optional("value", default=""): vol.All(str, vol.Length(max=100)),
    }
)
@callback
def handle_game_action(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Handle a touch of a button in a game."""
    entity_id = get_entity_id_by_browser_id(hass, msg["browser_id"])
    entry = get_config_entry_by_entity_id(hass, entity_id) if entity_id else None
    manager = GamesManager.get(hass)
    if entry and manager:
        manager.async_handle_action(entry.entry_id, msg["action"], msg["value"])
    connection.send_result(msg["id"])
