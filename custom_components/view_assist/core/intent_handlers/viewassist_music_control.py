"""Music player control intents for View Assist.

ViewAssistMusicShuffle, ViewAssistMusicRepeat, ViewAssistMusicClearQueue,
ViewAssistMusicStop, ViewAssistMusicSelectSource and ViewAssistMusicFavorite act on
the music player of the satellite that heard the command.

Each handler checks the player before it acts. The response carries the error
not_found when the satellite has no music player, unavailable when the player is
unavailable and incompatible_device when the player cannot do what was asked.

ViewAssistMusicStop stops playback, where the built-in HassMediaPause intent
pauses it. Its sentences take "stop the music" and "stop playing" over from the
built-in pause sentences.

ViewAssistMusicFavorite presses the favorite button that Music Assistant adds to
the device of each of its players.

Speech is written in core/custom_sentences/en/view_assist_music_control.yaml. These
handlers set speech slots only.
"""

import logging
from typing import Any, override

import voluptuous as vol

from homeassistant.components.button import DOMAIN as BUTTON_DOMAIN, SERVICE_PRESS
from homeassistant.components.media_player import (
    ATTR_INPUT_SOURCE,
    ATTR_INPUT_SOURCE_LIST,
    ATTR_MEDIA_REPEAT,
    ATTR_MEDIA_SHUFFLE,
    DOMAIN as MEDIA_PLAYER_DOMAIN,
    SERVICE_CLEAR_PLAYLIST,
    SERVICE_SELECT_SOURCE,
    MediaPlayerEntityFeature,
    RepeatMode,
)
from homeassistant.const import (
    ATTR_ENTITY_ID,
    ATTR_SUPPORTED_FEATURES,
    SERVICE_MEDIA_STOP,
    SERVICE_REPEAT_SET,
    SERVICE_SHUFFLE_SET,
    STATE_PAUSED,
    STATE_PLAYING,
    STATE_UNAVAILABLE,
    STATE_UNKNOWN,
)
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv, entity_registry as er, intent
from homeassistant.helpers.intent import Intent

from ...const import MUSIC_ASSISTANT_DOMAIN  # noqa: TID252
from . import IntentOverrideHandler, IntentOverrideResponse, VAIntentResponseErrorCode

_LOGGER = logging.getLogger(__name__)

# Values of the shuffle_setting slot
SHUFFLE_ON = "on"
SHUFFLE_OFF = "off"

# Translation key of the button Music Assistant adds to each player's device
_FAVORITE_BUTTON_KEY = "favorite_now_playing"


def _get_player_error(
    hass: HomeAssistant,
    entity_id: str | None,
    feature: MediaPlayerEntityFeature | None = None,
) -> VAIntentResponseErrorCode | None:
    """Return why the music player cannot be used, or None if it can.

    When a feature is given, the player also has to support it.
    """
    state = hass.states.get(entity_id) if entity_id else None
    if state is None:
        return VAIntentResponseErrorCode.NOT_FOUND
    if state.state in (STATE_UNKNOWN, STATE_UNAVAILABLE):
        return VAIntentResponseErrorCode.UNAVAILABLE
    if feature and not state.attributes.get(ATTR_SUPPORTED_FEATURES, 0) & feature:
        return VAIntentResponseErrorCode.INCOMPATIBLE_DEVICE
    return None


async def _async_call_action(
    intent_obj: Intent, domain: str, action: str, data: dict[str, Any]
) -> None:
    """Call an action for an intent, raising an intent error if it fails."""
    try:
        await intent_obj.hass.services.async_call(
            domain, action, data, blocking=True, context=intent_obj.context
        )
    except HomeAssistantError as err:
        _LOGGER.error("Error calling %s.%s: %s", domain, action, err)
        raise intent.IntentHandleError(
            f"Error calling {domain}.{action}: {err}"
        ) from err


def _find_source(spoken: str, sources: list[str]) -> str | None:
    """Return the source of a player that a spoken name refers to.

    Only letters and digits are compared, so that "line in" finds "Line-In".
    """

    def simplify(name: str) -> str:
        return "".join(char for char in name.casefold() if char.isalnum())

    target = simplify(spoken)
    return next((source for source in sources if simplify(source) == target), None)


def _find_favorite_button(hass: HomeAssistant, entity_id: str) -> str | None:
    """Return the Music Assistant favorite button on the device of a player."""
    ent_reg = er.async_get(hass)
    player = ent_reg.async_get(entity_id)
    if not player or not player.device_id:
        return None
    for entry in er.async_entries_for_device(ent_reg, player.device_id):
        if (
            entry.domain == BUTTON_DOMAIN
            and entry.platform == MUSIC_ASSISTANT_DOMAIN
            and entry.translation_key == _FAVORITE_BUTTON_KEY
        ):
            return entry.entity_id
    return None


class VAMusicShuffleIntentHandler(IntentOverrideHandler):
    """Turn shuffle on or off on the music player."""

    intent_type = "ViewAssistMusicShuffle"
    description = """
        Turns shuffle on or off on the music player of the View Assist satellite.
        The shuffle_setting slot is 'on' or 'off'.
        """

    @property
    @override
    def slot_schema(self) -> dict | None:
        """Return a slot schema."""
        return {
            vol.Required("shuffle_setting"): vol.In([SHUFFLE_ON, SHUFFLE_OFF]),
        }

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Turn shuffle on or off."""
        hass = intent_obj.hass
        slots = self.async_validate_slots(intent_obj.slots)
        shuffle = slots["shuffle_setting"]["value"] == SHUFFLE_ON

        response = self.create_override_handler_response(intent_obj)
        player = self.get_device_info(intent_obj).music_player
        if error := _get_player_error(
            hass, player, MediaPlayerEntityFeature.SHUFFLE_SET
        ):
            response.async_set_error(error)
            return response

        await _async_call_action(
            intent_obj,
            MEDIA_PLAYER_DOMAIN,
            SERVICE_SHUFFLE_SET,
            {ATTR_ENTITY_ID: player, ATTR_MEDIA_SHUFFLE: shuffle},
        )
        return response


class VAMusicRepeatIntentHandler(IntentOverrideHandler):
    """Set the repeat mode of the music player."""

    intent_type = "ViewAssistMusicRepeat"
    description = """
        Sets the repeat mode of the music player of the View Assist satellite.
        The repeat_mode slot is 'off', 'one' to repeat the current track or 'all'
        to repeat the whole queue.
        """

    @property
    @override
    def slot_schema(self) -> dict | None:
        """Return a slot schema."""
        return {
            vol.Required("repeat_mode"): vol.In([mode.value for mode in RepeatMode]),
        }

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Set the repeat mode."""
        hass = intent_obj.hass
        slots = self.async_validate_slots(intent_obj.slots)
        repeat_mode = slots["repeat_mode"]["value"]

        response = self.create_override_handler_response(intent_obj)
        player = self.get_device_info(intent_obj).music_player
        if error := _get_player_error(
            hass, player, MediaPlayerEntityFeature.REPEAT_SET
        ):
            response.async_set_error(error)
            return response

        await _async_call_action(
            intent_obj,
            MEDIA_PLAYER_DOMAIN,
            SERVICE_REPEAT_SET,
            {ATTR_ENTITY_ID: player, ATTR_MEDIA_REPEAT: repeat_mode},
        )
        return response


class VAMusicClearQueueIntentHandler(IntentOverrideHandler):
    """Clear the queue of the music player."""

    intent_type = "ViewAssistMusicClearQueue"
    description = """
        Removes every item from the queue of the music player of the View Assist
        satellite.
        """

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Clear the queue."""
        hass = intent_obj.hass

        response = self.create_override_handler_response(intent_obj)
        player = self.get_device_info(intent_obj).music_player
        if error := _get_player_error(
            hass, player, MediaPlayerEntityFeature.CLEAR_PLAYLIST
        ):
            response.async_set_error(error)
            return response

        await _async_call_action(
            intent_obj,
            MEDIA_PLAYER_DOMAIN,
            SERVICE_CLEAR_PLAYLIST,
            {ATTR_ENTITY_ID: player},
        )
        return response


class VAMusicStopIntentHandler(IntentOverrideHandler):
    """Stop playback on the music player."""

    intent_type = "ViewAssistMusicStop"
    description = """
        Stops playback on the music player of the View Assist satellite. Use it
        when the user asks to stop the music, not to pause it.
        """

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Stop playback."""
        hass = intent_obj.hass

        response = self.create_override_handler_response(intent_obj)
        player = self.get_device_info(intent_obj).music_player
        if error := _get_player_error(hass, player, MediaPlayerEntityFeature.STOP):
            response.async_set_error(error)
            return response

        await _async_call_action(
            intent_obj,
            MEDIA_PLAYER_DOMAIN,
            SERVICE_MEDIA_STOP,
            {ATTR_ENTITY_ID: player},
        )
        return response


class VAMusicSelectSourceIntentHandler(IntentOverrideHandler):
    """Select a source on the music player."""

    intent_type = "ViewAssistMusicSelectSource"
    description = """
        Changes the source of the music player of the View Assist satellite. The
        source slot is the name of one of the sources of the player.
        """

    @property
    @override
    def slot_schema(self) -> dict | None:
        """Return a slot schema."""
        return {
            vol.Required("source"): cv.string,
        }

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Select the source."""
        hass = intent_obj.hass
        slots = self.async_validate_slots(intent_obj.slots)
        spoken_source = slots["source"]["value"]

        response = self.create_override_handler_response(intent_obj)
        player = self.get_device_info(intent_obj).music_player
        if error := _get_player_error(
            hass, player, MediaPlayerEntityFeature.SELECT_SOURCE
        ):
            response.async_set_error(error)
            return response

        # The action needs the name of the source exactly as the player gives it
        sources = hass.states.get(player).attributes.get(ATTR_INPUT_SOURCE_LIST) or []
        source = _find_source(spoken_source, sources)
        if source is None:
            response.async_set_error(VAIntentResponseErrorCode.ITEM_NOT_FOUND)
            return response

        await _async_call_action(
            intent_obj,
            MEDIA_PLAYER_DOMAIN,
            SERVICE_SELECT_SOURCE,
            {ATTR_ENTITY_ID: player, ATTR_INPUT_SOURCE: source},
        )
        response.async_set_speech_slots({"source": source})
        return response


class VAMusicFavoriteIntentHandler(IntentOverrideHandler):
    """Add the song that is playing to the Music Assistant favorites."""

    intent_type = "ViewAssistMusicFavorite"
    description = """
        Adds the song that is playing on the music player of the View Assist
        satellite to the Music Assistant favorites.
        """

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Favorite the song that is playing."""
        hass = intent_obj.hass

        response = self.create_override_handler_response(intent_obj)
        player = self.get_device_info(intent_obj).music_player
        if error := _get_player_error(hass, player):
            response.async_set_error(error)
            return response

        # Nothing to favorite unless a song is playing or paused
        if hass.states.get(player).state not in (STATE_PLAYING, STATE_PAUSED):
            response.async_set_error(VAIntentResponseErrorCode.ITEM_NOT_FOUND)
            return response

        favorite_button = _find_favorite_button(hass, player)
        if favorite_button is None:
            response.async_set_error(VAIntentResponseErrorCode.INCOMPATIBLE_DEVICE)
            return response

        await _async_call_action(
            intent_obj,
            BUTTON_DOMAIN,
            SERVICE_PRESS,
            {ATTR_ENTITY_ID: favorite_button},
        )
        return response
