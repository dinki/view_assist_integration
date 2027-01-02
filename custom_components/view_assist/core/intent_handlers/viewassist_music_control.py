"""Music player control intents for View Assist.

ViewAssistMusicShuffle, ViewAssistMusicRepeat, ViewAssistMusicClearQueue,
ViewAssistMusicStop, ViewAssistMusicSelectSource and ViewAssistMusicFavorite act on
the music player of the satellite that heard the command.

Each handler checks the player before it acts. The response carries the error
not_found when the satellite has no music player, unavailable when the player is
unavailable and incompatible_device when the player cannot do what was asked.

ViewAssistMusicStop stops playback, where the built-in HassMediaPause intent
pauses it. Its sentences take "stop the music" and "stop playing" over from the
built-in pause sentences. On a satellite with no music player it acts on the
player that is playing in the area of the satellite, as those sentences did.

ViewAssistMusicFavorite presses the favorite button that Music Assistant adds to
the device of each of its players.

ViewAssistMusicWhatsNext, ViewAssistMusicTransfer, ViewAssistMusicJoin and
ViewAssistMusicUnjoin work with Music Assistant players, because Music Assistant
is what gives out a queue, moves it and lets players play together. Transfer and
join take a player from the name or area slot. Without one they move the music
to, or add, the music player of the satellite. The music is taken from the
satellite's own player when it is playing, and otherwise from another Music
Assistant player that is playing.

ViewAssistMusicPlayRandom replaces the queue of the satellite's music player
with songs picked at random from the Music Assistant library.

Speech is written in core/custom_sentences/en/view_assist_music_control.yaml. These
handlers set speech slots only.
"""

from collections.abc import Iterable
import logging
from typing import Any, override

import voluptuous as vol

from homeassistant.components.button import DOMAIN as BUTTON_DOMAIN, SERVICE_PRESS
from homeassistant.components.media_player import (
    ATTR_GROUP_MEMBERS,
    ATTR_INPUT_SOURCE,
    ATTR_INPUT_SOURCE_LIST,
    ATTR_MEDIA_REPEAT,
    ATTR_MEDIA_SHUFFLE,
    DOMAIN as MEDIA_PLAYER_DOMAIN,
    SERVICE_CLEAR_PLAYLIST,
    SERVICE_JOIN,
    SERVICE_SELECT_SOURCE,
    SERVICE_UNJOIN,
    MediaPlayerEntityFeature,
    RepeatMode,
)
from homeassistant.const import (
    ATTR_ENTITY_ID,
    ATTR_SUPPORTED_FEATURES,
    SERVICE_MEDIA_PAUSE,
    SERVICE_MEDIA_STOP,
    SERVICE_REPEAT_SET,
    SERVICE_SHUFFLE_SET,
    STATE_PAUSED,
    STATE_PLAYING,
    STATE_UNAVAILABLE,
    STATE_UNKNOWN,
)
from homeassistant.core import HomeAssistant, ServiceResponse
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

# Actions of the Music Assistant integration
_MUSIC_ASSISTANT_GET_LIBRARY_SERVICE = "get_library"
_MUSIC_ASSISTANT_GET_QUEUE_SERVICE = "get_queue"
_MUSIC_ASSISTANT_PLAY_MEDIA_SERVICE = "play_media"
_MUSIC_ASSISTANT_TRANSFER_QUEUE_SERVICE = "transfer_queue"

# Number of songs that a request for random music puts in the queue
_RANDOM_TRACK_COUNT = 100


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
    intent_obj: Intent,
    domain: str,
    action: str,
    data: dict[str, Any],
    return_response: bool = False,
) -> ServiceResponse:
    """Call an action for an intent, raising an intent error if it fails."""
    try:
        return await intent_obj.hass.services.async_call(
            domain,
            action,
            data,
            blocking=True,
            context=intent_obj.context,
            return_response=return_response,
        )
    except HomeAssistantError as err:
        _LOGGER.error("Error calling %s.%s: %s", domain, action, err)
        raise intent.IntentHandleError(
            f"Error calling {domain}.{action}: {err}"
        ) from err


def _get_playing_area_player(intent_obj: Intent) -> str | None:
    """Return the media player that is playing in the area of the satellite, or None.

    For a satellite with no music player, as the built-in media intents do.
    """
    area_id = intent_obj.slots.get("preferred_area_id", {}).get("value")
    if not area_id:
        return None
    match_result = intent.async_match_targets(
        intent_obj.hass,
        intent.MatchTargetsConstraints(
            area_name=area_id,
            domains={MEDIA_PLAYER_DOMAIN},
            assistant=intent_obj.assistant,
            states={STATE_PLAYING},
            single_target=True,
        ),
    )
    return match_result.states[0].entity_id if match_result.is_match else None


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


def _is_music_assistant_player(hass: HomeAssistant, entity_id: str) -> bool:
    """Return whether a media player is a Music Assistant player."""
    entry = er.async_get(hass).async_get(entity_id)
    return entry is not None and entry.platform == MUSIC_ASSISTANT_DOMAIN


def _get_music_assistant_entry_id(hass: HomeAssistant, entity_id: str) -> str | None:
    """Return the config entry of the Music Assistant that a player belongs to."""
    if not _is_music_assistant_player(hass, entity_id):
        return None
    return er.async_get(hass).async_get(entity_id).config_entry_id


def _is_playing(hass: HomeAssistant, entity_id: str | None) -> bool:
    """Return whether a media player is playing."""
    state = hass.states.get(entity_id) if entity_id else None
    return state is not None and state.state == STATE_PLAYING


def _plays_own_queue(hass: HomeAssistant, entity_id: str | None) -> bool:
    """Return whether a Music Assistant player is playing a queue of its own.

    A player that plays along with another one does not. Music Assistant lists
    the player that the others follow first in the group.
    """
    if not _is_playing(hass, entity_id) or not _is_music_assistant_player(
        hass, entity_id
    ):
        return False
    members = hass.states.get(entity_id).attributes.get(ATTR_GROUP_MEMBERS) or []
    return not members or members[0] == entity_id


def _find_playing_player(hass: HomeAssistant, skip: Iterable[str] = ()) -> str | None:
    """Return a Music Assistant player that is playing a queue of its own.

    The players to skip are passed over.
    """
    return next(
        (
            entry.entity_id
            for entry in er.async_get(hass).entities.values()
            if entry.domain == MEDIA_PLAYER_DOMAIN
            and entry.entity_id not in skip
            and _plays_own_queue(hass, entry.entity_id)
        ),
        None,
    )


def _get_player_names(hass: HomeAssistant, entity_ids: Iterable[str]) -> str:
    """Return the names of media players as one phrase."""
    return " and ".join(
        state.name if (state := hass.states.get(entity_id)) else entity_id
        for entity_id in entity_ids
    )


def _get_named_players(
    handler: IntentOverrideHandler, intent_obj: Intent
) -> list[str] | None:
    """Return the media players that the name or area slot refers to.

    None is returned when neither slot was given. When one was given and no
    media player matches it, the match error of Home Assistant is raised.
    """
    if "name" not in intent_obj.slots and "area" not in intent_obj.slots:
        return None
    match_result = handler.get_matched_targets(
        intent_obj, domains={MEDIA_PLAYER_DOMAIN}
    )
    return [state.entity_id for state in match_result.states]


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
        when the user asks to stop the music, not to pause it. A player that
        cannot stop is paused. A satellite with no music player stops the
        player that is playing in its area.
        """

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Stop playback."""
        hass = intent_obj.hass

        response = self.create_override_handler_response(intent_obj)
        player = self.get_device_info(intent_obj).music_player
        if not player:
            player = _get_playing_area_player(intent_obj)
        if error := _get_player_error(hass, player):
            response.async_set_error(error)
            return response

        # A player that cannot stop is paused, as the built-in sentences do
        service = SERVICE_MEDIA_STOP
        if _get_player_error(hass, player, MediaPlayerEntityFeature.STOP):
            if error := _get_player_error(hass, player, MediaPlayerEntityFeature.PAUSE):
                response.async_set_error(error)
                return response
            service = SERVICE_MEDIA_PAUSE
            response.async_set_speech_slots({"paused": True})

        await _async_call_action(
            intent_obj,
            MEDIA_PLAYER_DOMAIN,
            service,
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


class VAMusicWhatsNextIntentHandler(IntentOverrideHandler):
    """Tell what plays next."""

    intent_type = "ViewAssistMusicWhatsNext"
    description = """
        Tells which song is next in the queue of the music player of the View
        Assist satellite. When that player is not playing, the queue of another
        Music Assistant player that is playing is used.
        """

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Tell what plays next."""
        hass = intent_obj.hass

        response = self.create_override_handler_response(intent_obj)
        response.async_set_response_type(intent.IntentResponseType.QUERY_ANSWER)

        own_player = self.get_device_info(intent_obj).music_player
        if _is_playing(hass, own_player):
            # Only Music Assistant gives out the queue of a player
            if not _is_music_assistant_player(hass, own_player):
                response.async_set_error(VAIntentResponseErrorCode.INCOMPATIBLE_DEVICE)
                return response
            player = own_player
        else:
            player = _find_playing_player(hass)
        if player is None:
            response.async_set_error(VAIntentResponseErrorCode.ITEM_NOT_FOUND)
            return response

        queues = await _async_call_action(
            intent_obj,
            MUSIC_ASSISTANT_DOMAIN,
            _MUSIC_ASSISTANT_GET_QUEUE_SERVICE,
            {ATTR_ENTITY_ID: player},
            return_response=True,
        )
        next_item = ((queues or {}).get(player) or {}).get("next_item") or {}
        media_item = next_item.get("media_item") or {}
        artists = media_item.get("artists") or []
        if title := media_item.get("name") or next_item.get("name"):
            response.async_set_speech_slots(
                {
                    "title": title,
                    "artist": artists[0].get("name") if artists else None,
                }
            )
        return response


class VAMusicTransferIntentHandler(IntentOverrideHandler):
    """Move the music to another Music Assistant player."""

    intent_type = "ViewAssistMusicTransfer"
    description = """
        Moves the music that is playing to another Music Assistant player. The
        name or area slot names the player to move it to. Without them the music
        moves to the music player of the View Assist satellite.
        """

    @property
    @override
    def slot_schema(self) -> dict | None:
        """Return a slot schema."""
        return {
            vol.Optional("name"): cv.string,
            vol.Optional("area"): cv.string,
        }

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Move the music."""
        hass = intent_obj.hass
        self.async_validate_slots(intent_obj.slots)

        response = self.create_override_handler_response(intent_obj)
        own_player = self.get_device_info(intent_obj).music_player
        named_players = _get_named_players(self, intent_obj)
        # The response names the player only when the user did
        target_slots: dict[str, Any] = {}
        if named_players is None:
            # No player named: the music moves to this device
            if error := _get_player_error(hass, own_player):
                response.async_set_error(error)
                return response
            target = own_player
        else:
            # Prefer a Music Assistant player among the players that match
            target = next(
                (
                    player
                    for player in named_players
                    if _is_music_assistant_player(hass, player)
                ),
                named_players[0],
            )
            target_slots = {"target": _get_player_names(hass, [target])}
            if error := _get_player_error(hass, target):
                response.async_set_error(error, slots=target_slots)
                return response

        # Only Music Assistant moves a queue from one player to another
        if not _is_music_assistant_player(hass, target):
            response.async_set_error(
                VAIntentResponseErrorCode.INCOMPATIBLE_DEVICE, slots=target_slots
            )
            return response

        if own_player != target and _plays_own_queue(hass, own_player):
            source = own_player
        else:
            source = _find_playing_player(hass, skip=(target,))
        if source is None:
            response.async_set_error(
                VAIntentResponseErrorCode.ALREADY_EXISTS
                if _is_playing(hass, target)
                else VAIntentResponseErrorCode.ITEM_NOT_FOUND,
                slots=target_slots,
            )
            return response

        await _async_call_action(
            intent_obj,
            MUSIC_ASSISTANT_DOMAIN,
            _MUSIC_ASSISTANT_TRANSFER_QUEUE_SERVICE,
            {ATTR_ENTITY_ID: target, "source_player": source, "auto_play": True},
        )
        response.async_set_speech_slots(target_slots)
        return response


class VAMusicJoinIntentHandler(IntentOverrideHandler):
    """Add a Music Assistant player to the music that is playing."""

    intent_type = "ViewAssistMusicJoin"
    description = """
        Adds a Music Assistant player to the music that is playing, so that it
        plays the same. The name or area slot names the player to add. Without
        them the music player of the View Assist satellite is added.
        """

    @property
    @override
    def slot_schema(self) -> dict | None:
        """Return a slot schema."""
        return {
            vol.Optional("name"): cv.string,
            vol.Optional("area"): cv.string,
        }

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Add a player to the music."""
        hass = intent_obj.hass
        self.async_validate_slots(intent_obj.slots)

        response = self.create_override_handler_response(intent_obj)
        own_player = self.get_device_info(intent_obj).music_player
        named_players = _get_named_players(self, intent_obj)
        if named_players is None:
            # No player named: this device joins the music
            if error := _get_player_error(hass, own_player):
                response.async_set_error(error)
                return response
            candidates = [own_player]
        else:
            candidates = named_players

        # Only Music Assistant players can play along with each other
        members = [
            player for player in candidates if _is_music_assistant_player(hass, player)
        ]
        # The response names the players only when the user did
        target_slots: dict[str, Any] = {}
        if named_players is not None:
            target_slots = {"target": _get_player_names(hass, members or candidates)}
        if not members:
            response.async_set_error(
                VAIntentResponseErrorCode.INCOMPATIBLE_DEVICE, slots=target_slots
            )
            return response
        for member in members:
            if error := _get_player_error(hass, member):
                response.async_set_error(error, slots=target_slots)
                return response

        if own_player not in members and _plays_own_queue(hass, own_player):
            leader = own_player
        else:
            leader = _find_playing_player(hass, skip=members)
        if leader is None:
            response.async_set_error(
                VAIntentResponseErrorCode.ALREADY_EXISTS
                if any(_is_playing(hass, member) for member in members)
                else VAIntentResponseErrorCode.ITEM_NOT_FOUND,
                slots=target_slots,
            )
            return response
        if error := _get_player_error(hass, leader, MediaPlayerEntityFeature.GROUPING):
            # Here it is the player that is playing that cannot be played along with
            response.async_set_error(
                error, slots={"target": _get_player_names(hass, [leader])}
            )
            return response

        await _async_call_action(
            intent_obj,
            MEDIA_PLAYER_DOMAIN,
            SERVICE_JOIN,
            {ATTR_ENTITY_ID: leader, ATTR_GROUP_MEMBERS: members},
        )
        response.async_set_speech_slots(target_slots)
        return response


class VAMusicUnjoinIntentHandler(IntentOverrideHandler):
    """Take the music player out of the group it plays in."""

    intent_type = "ViewAssistMusicUnjoin"
    description = """
        Takes the music player of the View Assist satellite out of the group of
        players it plays along with.
        """

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Leave the group."""
        hass = intent_obj.hass

        response = self.create_override_handler_response(intent_obj)
        player = self.get_device_info(intent_obj).music_player
        if error := _get_player_error(hass, player, MediaPlayerEntityFeature.GROUPING):
            response.async_set_error(error)
            return response

        await _async_call_action(
            intent_obj,
            MEDIA_PLAYER_DOMAIN,
            SERVICE_UNJOIN,
            {ATTR_ENTITY_ID: player},
        )
        return response


class VAMusicPlayRandomIntentHandler(IntentOverrideHandler):
    """Play songs picked at random from the Music Assistant library."""

    intent_type = "ViewAssistMusicPlayRandom"
    description = """
        Plays songs picked at random from the Music Assistant library on the
        music player of the View Assist satellite. They take the place of what
        is in its queue.
        """

    @override
    async def async_handle(self, intent_obj: Intent) -> IntentOverrideResponse:
        """Play random songs."""
        hass = intent_obj.hass

        response = self.create_override_handler_response(intent_obj)
        player = self.get_device_info(intent_obj).music_player
        if error := _get_player_error(
            hass, player, MediaPlayerEntityFeature.PLAY_MEDIA
        ):
            response.async_set_error(error)
            return response

        # The songs come from the library of the Music Assistant of the player
        config_entry_id = _get_music_assistant_entry_id(hass, player)
        if config_entry_id is None:
            response.async_set_error(VAIntentResponseErrorCode.INCOMPATIBLE_DEVICE)
            return response

        library = await _async_call_action(
            intent_obj,
            MUSIC_ASSISTANT_DOMAIN,
            _MUSIC_ASSISTANT_GET_LIBRARY_SERVICE,
            {
                "config_entry_id": config_entry_id,
                "media_type": "track",
                "limit": _RANDOM_TRACK_COUNT,
                "order_by": "random",
            },
            return_response=True,
        )
        tracks = [
            item["uri"]
            for item in (library or {}).get("items") or []
            if item.get("uri")
        ]
        if not tracks:
            response.async_set_error(VAIntentResponseErrorCode.ITEM_NOT_FOUND)
            return response

        await _async_call_action(
            intent_obj,
            MUSIC_ASSISTANT_DOMAIN,
            _MUSIC_ASSISTANT_PLAY_MEDIA_SERVICE,
            {
                ATTR_ENTITY_ID: player,
                "media_id": tracks,
                "media_type": "track",
                "enqueue": "replace",
            },
        )
        return response
