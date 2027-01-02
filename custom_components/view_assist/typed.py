"""Types for View Assist."""

from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any

from homeassistant.config_entries import ConfigEntry

type VAConfigEntry = ConfigEntry[MasterConfigRuntimeData | DeviceRuntimeData]


class VALoadedState(StrEnum):
    """Loaded state enum."""

    NOT_LOADED = "not_loaded"
    LOADED = "loaded"
    LOAD_FAILED = "load_failed"


class VAType(StrEnum):
    """Sensor type enum."""

    MASTER_CONFIG = "master_config"
    AUDIO_ONLY = "audio_only"
    VIEW_AUDIO = "view_audio"
    VACA = "vaca"


DISPLAY_DEVICE_TYPES = [VAType.VIEW_AUDIO, VAType.VACA]


class VATimeFormat(StrEnum):
    """Time format enum."""

    HOUR_12 = "hour_12"
    HOUR_24 = "hour_24"


class VAScreenMode(StrEnum):
    """Screen mode enum."""

    NO_HIDE = "no_hide"
    HIDE_HEADER = "hide_header"
    HIDE_SIDEBAR = "hide_sidebar"
    HIDE_HEADER_SIDEBAR = "hide_header_sidebar"


class VAAssistPrompt(StrEnum):
    """Assist prompt types enum."""

    BLUR_POPUP = "blur_pop_up"
    FLASHING_BAR = "flashing_bar"


class VAIconSizes(StrEnum):
    """Icon size options enum."""

    SMALL = "6vw"
    MEDIUM = "7vw"
    LARGE = "8vw"


class VADisplayType(StrEnum):
    """Display types."""

    BROWSERMOD = "browser_mod"
    REMOTE_ASSIST_DISPLAY = "remote_assist_display"


class VABackgroundMode(StrEnum):
    """Background mode enum."""

    DEFAULT_BACKGROUND = "default_background"
    LOCAL_SEQUENCE = "local_sequence"
    LOCAL_RANDOM = "local_random"
    DOWNLOAD_RANDOM = "download"
    DOWNLOAD_URL = "custom_url"
    IMMICH_RANDOM = "immich_random"
    MEDIA_SOURCE = "media_source"
    MEDIA_SOURCE_RANDOM = "media_source_random"
    LINKED = "link_to_entity"


class VAMenuConfig(StrEnum):
    """Menu configuration options enum."""

    DISABLED = "menu_disabled"
    ENABLED_VISIBLE = "menu_enabled_button_visible"
    ENABLED_HIDDEN = "menu_enabled_button_hidden"


@dataclass
class IntegrationConfig:
    """Class to hold integration config data."""

    enable_updates: bool = True


@dataclass
class DeviceCoreConfig:
    """Class to hold core config data."""

    type: VAType | None = None
    name: str | None = None
    mic_device: str | None = None
    mediaplayer_device: str | None = None
    musicplayer_device: str | None = None
    intent_device: str | None = None
    display_device: str | None = None
    orientation_sensor: str | None = None
    device_style: str | None = None
    dev_mimic: bool | None = None


@dataclass
class BackgroundConfig:
    """Background settings class."""

    background_mode: str | None = None
    background: str | None = None
    rotate_background_path: str | None = None
    rotate_background_media_folder: dict[str, Any] | None = None
    rotate_background_linked_entity: str | None = None
    rotate_background_interval: int | None = None
    immich_server_url: str | None = None
    immich_api_key: str | None = None
    immich_album_name: str | None = None


@dataclass
class DisplayConfig:
    """Display settings class."""

    assist_prompt: str | None = None
    status_icons_size: VAIconSizes | None = None
    font_style: str | None = None
    status_icons: list[str] = field(default_factory=list)
    menu_config: VAMenuConfig = VAMenuConfig.DISABLED
    menu_items: list[str] = field(default_factory=list)
    menu_timeout: int = 10
    time_format: VATimeFormat | None = None
    screen_mode: VAScreenMode | None = None
    cycle_views: list[str] = field(default_factory=list)
    navigation_transition: bool = False
    keep_timer_screen_on: bool = False
    clock_style: str = "standard"


class VATapAction(StrEnum):
    """Built in screen tap actions."""

    NO_ACTION = "no_action"
    HOLD = "hold"
    UNHOLD = "unhold"
    TOGGLE_HOLD = "toggle_hold"
    MUTE = "mute"
    UNMUTE = "unmute"
    TOGGLE_MUTE = "toggle_mute"
    NAVIGATE_HOME = "navigate_home"


@dataclass
class TapActionsConfig:
    """Screen tap actions settings class.

    Each value is a built in `VATapAction` value or a custom action sequence.
    """

    single_tap_action: str | list[dict[str, Any]] | None = None
    double_tap_action: str | list[dict[str, Any]] | None = None
    triple_tap_action: str | list[dict[str, Any]] | None = None
    long_press_action: str | list[dict[str, Any]] | None = None


@dataclass
class AttractConfig:
    """Attract mode settings class.

    Each item has a name, which is the phrase to run unless it has an action.
    """

    enabled: bool = False
    idle_minutes: float = 10
    screens: float = 3
    screen_seconds: float = 20
    start_time: str | None = None
    end_time: str | None = None
    speak: bool = False
    include_master: bool = False
    items: list[dict[str, Any]] = field(default_factory=list)


@dataclass
class DashboardConfig:
    """Class to hold dashboard config data."""

    dashboard: str | None = None
    home: str | None = None
    timers: str | None = None
    music: str | None = None
    intent: str | None = None
    lists: str | None = None
    info: str | None = None
    camera: str | None = None
    weather: str | None = None
    thermostat: str | None = None
    alert: str | None = None
    calendar: str | None = None
    infopic: str | None = None
    locate: str | None = None
    sports: str | None = None
    webpage: str | None = None
    menu: list[dict[str, Any]] = field(default_factory=list)
    menu_include_master: bool = False
    view_parameters: dict[str, Any] = field(default_factory=dict)
    view_parameters_include_master: bool = False
    background_settings: BackgroundConfig = field(default_factory=BackgroundConfig)
    display_settings: DisplayConfig = field(default_factory=DisplayConfig)
    tap_actions: TapActionsConfig = field(default_factory=TapActionsConfig)
    attract_settings: AttractConfig = field(default_factory=AttractConfig)


@dataclass
class DefaultConfig:
    """Class to hold default config data."""

    weather_entity: str | None = None
    mode: str | None = None
    view_timeout: int | None = None
    camera_timeout: int = 0
    do_not_disturb: bool | None = None
    use_announce: bool | None = None
    mic_unmute: bool | None = None
    ducking_volume: int | None = None
    music_mode_auto: bool | None = None
    music_mode_timeout: int | None = None


@dataclass
class DeveloperConfig:
    """Class to hold developer config data."""

    developer_device: str | None = None
    developer_mimic_device: str | None = None


@dataclass
class ExperimentalConfig:
    """Class to hold experimental config data."""

    enable_intent_overrides: bool = True
    install_custom_sentences: bool = True
    use_llm_for_timer_enhancement: bool = True


@dataclass
class RuntimeConfigOverrides:
    """Class to hold runtime override data."""

    home: str | None = None
    assist_prompt: str | None = None


class MasterConfigRuntimeData:
    """Class to hold master config data."""

    def __init__(self) -> None:
        """Initialize runtime data."""
        self.integration: IntegrationConfig = IntegrationConfig()
        self.dashboard: DashboardConfig = DashboardConfig()
        self.default: DefaultConfig = DefaultConfig()
        self.developer_settings: DeveloperConfig = DeveloperConfig()
        self.experimental: ExperimentalConfig = ExperimentalConfig()
        # Variable values by name, for each intent feature
        self.intent_variables: dict[str, dict[str, Any]] = {}
        # Extra data for holding key/value pairs passed in by set_state service call
        self.extra_data: dict[str, Any] = {}


class DeviceRuntimeData:
    """Class to hold runtime data."""

    def __init__(self) -> None:
        """Initialize runtime data."""
        self.core: DeviceCoreConfig = DeviceCoreConfig()
        self.dashboard: DashboardConfig = DashboardConfig()
        self.default: DefaultConfig = DefaultConfig()
        self.runtime_config_overrides: RuntimeConfigOverrides = RuntimeConfigOverrides()

        # Variable values by name, for each intent feature
        self.intent_variables: dict[str, dict[str, Any]] = {}
        # Extra data for holding key/value pairs passed in by set_state service call
        self.extra_data: dict[str, Any] = {}


class VAEventType(StrEnum):
    """View Assist event types."""

    MODE_CHANGE = "mode_change"
    ASSIST_STATE_CHANGE = "assist_state_change"
    MUSIC_PLAYER_STATE_CHANGE = "music_player_state_change"
    MICROPHONE_STATE_CHANGE = "microphone_state_change"
    NIGHT_MODE_STATE_CHANGE = "night_mode_state_change"
    BACKGROUND_CHANGE = "background_change"
    MENU_UPDATE = "menu_update"
    VIEW_UPDATE = "view_update"
    SCREEN_ACTIVITY = "screen_activity"
    ALARM_SOUNDING = "alarm_sounding"
    STATUS_ITEM_CHANGE = "status_item_change"
    VOLUME_CHANGE = "volume_change"

    INTENT_UPDATE = "intent_update"
    CONVERSATION_UPDATE = "conversation_update"
    NAVIGATION = "navigate"
    ICONS_UPDATE = "icons_update"
    TIMER_EXPIRED = "timer_expired"
    CONFIG_UPDATE = "config_update"
    SENSOR_UPDATE = "sensor_update"
    STATUS_CHANGE = "status_change"
    BROWSER_REGISTERED = "registered"
    BROWSER_UNREGISTERED = "unregistered"
    TIMER_UPDATE = "timer_update"
    RELOAD = "reload"
    SCREEN_TAP = "screen_tap"
    GAME = "game"


@dataclass
class VAEvent:
    """View Assist event."""

    event_name: VAEventType
    payload: dict | None = None
