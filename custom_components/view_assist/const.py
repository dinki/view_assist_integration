"""Integration classes and constants."""

from enum import StrEnum

from homeassistant.components.media_player.intent import (
    INTENT_MEDIA_NEXT,
    INTENT_MEDIA_PAUSE,
    INTENT_MEDIA_PREVIOUS,
    INTENT_MEDIA_SEARCH_AND_PLAY,
    INTENT_MEDIA_UNPAUSE,
)
from homeassistant.const import CONF_MODE, Platform
from homeassistant.helpers import intent

from .typed import (
    VABackgroundMode,
    VAIconSizes,
    VAMenuConfig,
    VAScreenMode,
    VATapAction,
    VATimeFormat,
)

PLATFORMS: list[Platform] = [Platform.SENSOR]

DOMAIN = "view_assist"
GITHUB_REPO = "dinki/View-Assist"
GITHUB_BRANCH = "dev-intent"
GITHUB_DEV_BRANCH = "dev"
GITHUB_TOKEN_FILE = "github.token"
DASHBOARD_VIEWS_GITHUB_PATH = "View Assist dashboard and views"
# TEMPORARY: get the views from the new cards until dev-cards is merged
VIEWS_GITHUB_BRANCH = "dev-cards"
VIEWS_GITHUB_PATH = "View_Assist_cards"
# These have an empty file on that branch, which would stop the install
VIEWS_WITHOUT_CARD = ("infopic",)
BLUEPRINT_GITHUB_PATH = "View_Assist_custom_sentences"
PLUGINS_GITHUB_PATH = "View_Assist_plugins"
ALERTS_GITHUB_PATH = "View_Assist_alerts"
VIEWS_DIR = "views"
COMMUNITY_VIEWS_DIR = "community_contributions"
DASHBOARD_DIR = "dashboard"
DASHBOARD_NAME = "View Assist"
WIKI_URL = "https://dinki.github.io/View-Assist"

DEFAULT_VIEW = "clock"
CYCLE_VIEWS = ["music", "info", "weather", "clock"]

BROWSERMOD_DOMAIN = "browser_mod"
REMOTE_ASSIST_DISPLAY_DOMAIN = "remote_assist_display"
CUSTOM_CONVERSATION_DOMAIN = "custom_conversation"
MUSIC_ASSISTANT_DOMAIN = "music_assistant"
ESPHOME_DOMAIN = "esphome"
HASSMIC_DOMAIN = "hassmic"
VACA_DOMAIN = "vaca"
USE_VA_NAVIGATION_FOR_BROWSERMOD = True


IMAGE_PATH = "images"
AUDIO_PATH = "audio"
VA_SUB_DIRS = [AUDIO_PATH, IMAGE_PATH]
URL_BASE = "view_assist"
RANDOM_IMAGE_URL = "https://unsplash.it/1280/800?random"
JSMODULES = [
    {
        "name": "View Assist Helper",
        "filename": "view_assist.js",
        "version": "1.0.32-rc26",
    },
    {
        "name": "View Assist Card",
        "filename": "view_assist_card.js",
        "version": "0.1.12",
    },
]
SETTINGS_PANEL_URL = "view-assist-settings"
SETTINGS_PANEL_FILENAME = "settings_panel.js"
SETTINGS_PANEL_VERSION = "0.47.1"

# mins between checks for updated versions of dashboard and views
VERSION_CHECK_INTERVAL = 120

# Always available to the views; editable in the master config but not removable
PREDEFINED_VIEW_PARAMETERS = [
    {"name": "Sports Teams", "value": ["AFC Halifax Town", "New Orleans Saints"]},
    {
        "name": "News Feeds",
        "value": [
            "http://feeds.bbci.co.uk/news/world/rss.xml",
            "https://moxie.foxnews.com/google-publisher/latest.xml",
        ],
    },
    {"name": "Weather Show Hourly Forecast", "value": False},
]

# The same for the intents, by the key of the intent feature, such as "weather"
PREDEFINED_INTENT_VARIABLES: dict[str, list[dict]] = {}

# Keys in the temporary memory of a device
LAST_READ_LIST = "last_read_list"
LAST_READ_CALENDAR = "last_read_calendar"
LIST_VIEW_FONT_SIZE = "4vw"


class VAMode(StrEnum):
    """View Assist modes."""

    NORMAL = "normal"
    MUSIC = "music"
    CYCLE = "cycle"
    HOLD = "hold"
    NIGHT = "night"
    ROTATE = "rotate"
    GAME = "game"
    CAMERA = "camera"


class VADeviceStyle(StrEnum):
    """What a voice-only satellite looks like in the settings panel."""

    AUTO = "auto"
    VOICE_PE = "voice_pe"
    ECHO_DOT = "echo_dot"


MUSIC_MEDIA_TYPES = (
    "music",
    "podcast",
    "episode",
    "track",
    "album",
    "playlist",
    "artist",
    "composer",
    "contributing_artist",
    "channel",
    "channels",
)

# Config keys
DATA = "data"
MASTER_CONFIG = "master_config"
DEVICES = "devices"
CONF_VA_BROWSER_IDS = "va_browser_ids"
CONF_MIC_DEVICE = "mic_device"
CONF_DEVICE_STYLE = "device_style"
CONF_MEDIAPLAYER_DEVICE = "mediaplayer_device"
CONF_MUSICPLAYER_DEVICE = "musicplayer_device"
CONF_DISPLAY_DEVICE = "display_device"
CONF_INTENT_DEVICE = "intent_device"
CONF_ORIENTATION_SENSOR = "orientation_sensor"

CONF_DASHBOARD = "dashboard"
CONF_HOME = "home"
CONF_TIMERS = "timers"
CONF_INTENT = "intent"
CONF_LIST = "lists"
CONF_INFO = "info"
CONF_MUSIC = "music"
CONF_CLIMATE = "thermostat"
CONF_CAMERA = "camera"
CONF_WEATHER = "weather"
CONF_ALERT = "alert"
CONF_CALENDAR = "calendar"
CONF_INFOPIC = "infopic"
CONF_LOCATE = "locate"
CONF_SPORTS = "sports"
CONF_WEBPAGE = "webpage"
CONF_VIEWS = "views"
DEFAULT_DASHBOARD = "/view-assist"

# View option key -> name of its directory in View_Assist_cards
VIEW_CARDS = {
    CONF_HOME: "clock",
    CONF_ALERT: "alert",
    CONF_CALENDAR: "calendar",
    CONF_CAMERA: "camera",
    CONF_INFO: "info",
    CONF_INFOPIC: "infopic",
    CONF_INTENT: "intent",
    CONF_LIST: "list",
    CONF_LOCATE: "locate",
    CONF_MUSIC: "music",
    CONF_SPORTS: "sports",
    CONF_CLIMATE: "thermostat",
    CONF_TIMERS: "alarm",
    CONF_WEATHER: "weather",
    CONF_WEBPAGE: "webpage",
}
CONF_BACKGROUND_SETTINGS = "background_settings"
CONF_BACKGROUND_MODE = "background_mode"
CONF_BACKGROUND = "background"
CONF_ROTATE_BACKGROUND_PATH = "rotate_background_path"
CONF_ROTATE_BACKGROUND_MEDIA_FOLDER = "rotate_background_media_folder"
CONF_ROTATE_BACKGROUND_LINKED_ENTITY = "rotate_background_linked_entity"
CONF_ROTATE_BACKGROUND_INTERVAL = "rotate_background_interval"
CONF_IMMICH_SERVER_URL = "immich_server_url"
CONF_IMMICH_API_KEY = "immich_api_key"
CONF_IMMICH_ALBUM_NAME = "immich_album_name"

CONF_DISPLAY_SETTINGS = "display_settings"
CONF_MENU_STATUS_SETTINGS = "menu_status_settings"
CONF_LEGACY_MENU = "legacy_menu"
CONF_CARD_MENU = "card_menu"
CONF_VIEW_PARAMETER_SETTINGS = "view_parameter_settings"
CONF_VIEW_PARAMETERS = "view_parameters"
CONF_VIEW_PARAMETERS_INCLUDE_MASTER = "view_parameters_include_master"
CONF_ASSIST_PROMPT = "assist_prompt"
CONF_STATUS_ICON_SIZE = "status_icons_size"
CONF_FONT_STYLE = "font_style"
CONF_STATUS_ICONS = "status_icons"
# The icons that the display knows by name, in view_assist_card.js
BUILT_IN_STATUS_ICONS = {
    "home": "mdi:home",
    "weather": "mdi:weather-sunny",
    "camera": "mdi:cctv",
    "music": "mdi:music",
    "wake": "mdi:button-pointer",
    "mic": "mdi:microphone-off",
    "mediaplayer": "mdi:volume-off",
    "dnd": "mdi:minus-circle",
    "hold": "mdi:hand-back-left",
    "cycle": "mdi:sync",
}
# A tap on an icon that the display can not handle goes to this path and the icon's id
STATUS_ICON_TAP_PATH = "/view_assist_icon/"
CONF_MENU = "menu"
CONF_MENU_CONFIG = "menu_config"
CONF_MENU_INCLUDE_MASTER = "menu_include_master"
CONF_MENU_ITEMS = "menu_items"
CONF_MENU_TIMEOUT = "menu_timeout"
CONF_TIME_FORMAT = "time_format"
CONF_SCREEN_MODE = "screen_mode"
CONF_CYCLE_VIEWS = "cycle_views"
CONF_NAVIGATION_TRANSITION = "navigation_transition"
CONF_KEEP_TIMER_SCREEN_ON = "keep_timer_screen_on"
CONF_CLOCK_STYLE = "clock_style"

CONF_TAP_ACTIONS = "tap_actions"
CONF_SINGLE_TAP_ACTION = "single_tap_action"
CONF_DOUBLE_TAP_ACTION = "double_tap_action"
CONF_TRIPLE_TAP_ACTION = "triple_tap_action"
CONF_LONG_PRESS_ACTION = "long_press_action"
TAP_ACTION_BUILT_IN = "built_in"
TAP_ACTION_CUSTOM = "custom"

CONF_ATTRACT_SETTINGS = "attract_settings"
CONF_ATTRACT_ENABLED = "enabled"
CONF_ATTRACT_IDLE_MINUTES = "idle_minutes"
CONF_ATTRACT_SCREENS = "screens"
CONF_ATTRACT_SCREEN_SECONDS = "screen_seconds"
CONF_ATTRACT_START_TIME = "start_time"
CONF_ATTRACT_END_TIME = "end_time"
CONF_ATTRACT_SPEAK = "speak"
CONF_ATTRACT_INCLUDE_MASTER = "include_master"
CONF_ATTRACT_ITEMS = "items"

CONF_WEATHER_ENTITY = "weather_entity"
CONF_VIEW_TIMEOUT = "view_timeout"
CONF_CAMERA_TIMEOUT = "camera_timeout"
CONF_DO_NOT_DISTURB = "do_not_disturb"
CONF_USE_ANNOUNCE = "use_announce"
CONF_MIC_UNMUTE = "micunmute"
CONF_DUCKING_VOLUME = "ducking_volume"
CONF_MUSIC_MODE_AUTO = "music_mode_auto"
CONF_MUSIC_MODE_TIMEOUT = "music_mode_timeout"

CONF_ENABLE_UPDATES = "enable_updates"
CONF_DEVELOPER_DEVICE = "developer_device"
CONF_DEVELOPER_MIMIC_DEVICE = "developer_mimic_device"

# Experimental features that are not yet ready for general use
CONF_EXPERIMENTAL_OPTIONS = "experimental_options"
CONF_ENABLE_INTENT_OVERRIDES = "enable_intent_overrides"
CONF_INSTALL_CUSTOM_SENTENCES = "install_custom_sentences"
CONF_USE_LLM_FOR_TIMER_ENHANCEMENT = "use_llm_for_timer_enhancement"

# Voice settings of the side panel
CONF_DISABLED_INTENTS = "disabled_intents"
CONF_INTENT_VARIABLES = "intent_variables"

# Legacy
CONF_MIC_TYPE = "mic_type"
CONF_USE_24H_TIME = "use_24_hour_time"
CONF_DEV_MIMIC = "dev_mimic"
CONF_HIDE_HEADER = "hide_header"
CONF_HIDE_SIDEBAR = "hide_sidebar"
CONF_ROTATE_BACKGROUND = "rotate_background"
CONF_ROTATE_BACKGROUND_SOURCE = "rotate_background_source"


# Clock view styles, selectable per satellite (values match clock.yaml)
VA_CLOCK_STYLES = ["standard", "alternate"]

DEFAULT_VALUES = {
    # Dashboard options
    CONF_DASHBOARD: DEFAULT_DASHBOARD,
    **{key: f"{DEFAULT_DASHBOARD}/{card}" for key, card in VIEW_CARDS.items()},
    CONF_BACKGROUND_SETTINGS: {
        CONF_BACKGROUND_MODE: VABackgroundMode.DEFAULT_BACKGROUND,
        CONF_BACKGROUND: "/view_assist/dashboard/background.jpg",
        CONF_ROTATE_BACKGROUND_PATH: f"{IMAGE_PATH}/backgrounds",
        CONF_ROTATE_BACKGROUND_LINKED_ENTITY: "",
        CONF_ROTATE_BACKGROUND_INTERVAL: 60,
    },
    CONF_DISPLAY_SETTINGS: {
        CONF_ASSIST_PROMPT: "blur_pop_up",
        CONF_STATUS_ICON_SIZE: VAIconSizes.LARGE,
        CONF_FONT_STYLE: "Roboto",
        CONF_STATUS_ICONS: [],
        CONF_MENU_CONFIG: VAMenuConfig.DISABLED,
        CONF_MENU_ITEMS: ["home", "weather"],
        CONF_MENU_TIMEOUT: 10,
        CONF_TIME_FORMAT: VATimeFormat.HOUR_12,
        CONF_SCREEN_MODE: VAScreenMode.HIDE_HEADER_SIDEBAR,
        CONF_CYCLE_VIEWS: CYCLE_VIEWS,
        CONF_NAVIGATION_TRANSITION: False,
        CONF_KEEP_TIMER_SCREEN_ON: False,
        CONF_CLOCK_STYLE: "standard",
    },
    CONF_TAP_ACTIONS: {
        CONF_SINGLE_TAP_ACTION: VATapAction.HOLD,
        CONF_DOUBLE_TAP_ACTION: VATapAction.UNHOLD,
        CONF_LONG_PRESS_ACTION: VATapAction.TOGGLE_MUTE,
    },
    CONF_ATTRACT_SETTINGS: {
        CONF_ATTRACT_ENABLED: False,
        CONF_ATTRACT_IDLE_MINUTES: 10,
        CONF_ATTRACT_SCREENS: 3,
        CONF_ATTRACT_SCREEN_SECONDS: 20,
        CONF_ATTRACT_SPEAK: False,
        CONF_ATTRACT_ITEMS: [],
    },
    # Default options
    CONF_WEATHER_ENTITY: "weather.home",
    CONF_MODE: VAMode.NORMAL,
    CONF_VIEW_TIMEOUT: 20,
    CONF_CAMERA_TIMEOUT: 0,
    CONF_DO_NOT_DISTURB: "off",
    CONF_USE_ANNOUNCE: "off",
    CONF_MIC_UNMUTE: "off",
    CONF_DUCKING_VOLUME: 70,
    CONF_MUSIC_MODE_AUTO: "on",
    CONF_MUSIC_MODE_TIMEOUT: 300,
    # Default integration options
    CONF_ENABLE_UPDATES: True,
    # Default developer otions
    CONF_DEVELOPER_DEVICE: "",
    CONF_DEVELOPER_MIMIC_DEVICE: "",
    # Default experimental options
    CONF_ENABLE_INTENT_OVERRIDES: True,
    CONF_INSTALL_CUSTOM_SENTENCES: True,
    CONF_USE_LLM_FOR_TIMER_ENHANCEMENT: True,
}

# Config default values
DEFAULT_NAME = "View Assist"
DEFAULT_TYPE = "vaca"
DEFAULT_VIEW_INFO = "info"


# Service attributes
ATTR_EVENT_NAME = "event_name"
ATTR_EVENT_DATA = "event_data"

ATTR_DEVICE = "device"
ATTR_EXTRA = "extra"
ATTR_TYPE = "type"

ATTR_LANGUAGE = "language"
ATTR_TIMER_ID = "timer_id"
ATTR_REMOVE_ALL = "remove_all"
ATTR_INCLUDE_EXPIRED = "include_expired"
ATTR_MEDIA_FILE = "media_file"
ATTR_RESUME_MEDIA = "resume_media"
ATTR_MAX_REPEATS = "max_repeats"
ATTR_STREAM_URL = "url"
ATTR_ASSET_CLASS = "asset_class"
ATTR_BACKUP_CURRENT_ASSET = "backup_current_asset"
ATTR_DOWNLOAD_FROM_REPO = "download_from_repo"
ATTR_DOWNLOAD_FROM_DEV_BRANCH = "download_from_dev_branch"
ATTR_DISCARD_DASHBOARD_USER_CHANGES = "discard_dashboard_user_changes"

# Alarm streaming events - fired on the event bus so any device/automation
# can react to an alarm starting or being cancelled.  VACA devices play
# their own alarm sound natively rather than being streamed to, so they are
# simply told to start via EVENT_ALARM_SOUND and are expected to fire
# EVENT_ALARM_STOP themselves once that alarm is dismissed.
EVENT_ALARM_SOUND = "va_alarm_sound"
EVENT_ALARM_STOP = "va_alarm_stop"

# Default sound played for an expired timer/alarm on devices that are
# streamed to via the alarm streamer (i.e. non-VACA devices).
DEFAULT_ALARM_SOUND_FILE = "/local/sounds/alarm.mp3"


VA_ATTRIBUTE_UPDATE_EVENT = "va_attr_update_event_{}"
VA_BACKGROUND_UPDATE_EVENT = "va_background_update_{}"
VA_ASSET_UPDATE_PROGRESS = "va_asset_update_progress"
VA_ADD_UPDATE_ENTITY_EVENT = "va_add_update_entity_event"
CC_CONVERSATION_ENDED_EVENT = f"{CUSTOM_CONVERSATION_DOMAIN}_conversation_ended"


# TODO: Remove this when BP/Views updated
OPTION_KEY_MIGRATIONS = {
    "blur pop up": "blur_pop_up",
    "flashing bar": "flashing_bar",
    "Home Assistant Voice Satellite": "home_assistant_voice_satellite",
    "HassMic": "hassmic",
    "Stream Assist": "stream_assist",
    "BrowserMod": "browser_mod",
    "Remote Assist Display": "remote_assist_display",
}

OVERLAY_FILE_NAME = "overlay"
MIN_DASHBOARD_FOR_OVERLAYS = "1.1.0"

# Intent to view mapping used to navigate to the correct view when an intent is invoked.
# The key is the config parameter to get the view name and the value is a list of intents that should navigate to that view.
INTENT_TO_VIEW_MAPPING = {
    CONF_HOME: [intent.INTENT_GET_CURRENT_DATE, intent.INTENT_GET_CURRENT_TIME],
    CONF_TIMERS: [
        intent.INTENT_START_TIMER,
        intent.INTENT_CANCEL_TIMER,
        intent.INTENT_CANCEL_ALL_TIMERS,
        intent.INTENT_TIMER_STATUS,
        intent.INTENT_INCREASE_TIMER,
        intent.INTENT_DECREASE_TIMER,
        intent.INTENT_PAUSE_TIMER,
        intent.INTENT_UNPAUSE_TIMER,
    ],
    CONF_MUSIC: [
        INTENT_MEDIA_NEXT,
        INTENT_MEDIA_PREVIOUS,
        INTENT_MEDIA_PAUSE,
        INTENT_MEDIA_SEARCH_AND_PLAY,
        INTENT_MEDIA_UNPAUSE,
        "ViewAssistMusicPlayRandom",
    ],
    CONF_CLIMATE: [
        intent.INTENT_GET_TEMPERATURE,
        "HassClimateSetTemperature",
        "ViewAssistShowClimate",
    ],
    CONF_WEATHER: [
        "HassGetWeather",
        "ViewAssistWeatherCurrent",
        "ViewAssistWeatherForecast",
        "ViewAssistWeatherRain",
    ],
    CONF_LIST: [
        "get_items",
        "HassShoppingListAddItem",
        "HassShoppingListCompleteItem",
        "HassListAddItem",
        "HassListCompleteItem",
        "HassListRemoveItem",
        "ViewAssistListAdd",
        "ViewAssistShowList",
        "ViewAssistShowAllList",
        "ViewAssistReadRestList",
    ],
    CONF_CALENDAR: ["ViewAssistShowCalendar"],
    CONF_INFO: [
        "info",
        "HassBroadcast",
        "VAWhatDidYouSay",
        "AIResponse",
        "web_search_call",
    ],
    CONF_INTENT: ["HassTurnOn", "HassTurnOff"],
    CONF_CAMERA: ["ViewAssistDisplayCamera"],
    CONF_LOCATE: ["ViewAssistLocatePerson"],
}
