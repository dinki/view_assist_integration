"""Manage VA intents."""

import importlib
import inspect
import logging
import pkgutil
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from homeassistant.core import CALLBACK_TYPE, HomeAssistant
from homeassistant.helpers import dispatcher
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.intent import DATA_KEY as INTENT_DATA_KEY
from homeassistant.helpers.intent import (
    Intent,
    IntentHandler,
    IntentResponse,
    async_register,
    async_remove,
)
from homeassistant.helpers.start import async_at_started
from homeassistant.util.yaml import load_yaml_dict

from ..const import CONF_DISABLED_INTENTS, DOMAIN  # noqa: TID252
from ..typed import VAConfigEntry  # noqa: TID252
from . import intent_handlers
from .plugin_setup import async_install_views, async_load_plugins, async_update_words
from .plugins import (
    INTENT_PREFIX,
    PLUGIN_LOCK,
    PluginIntentHandler,
    ViewAssistPlugin,
    get_plugin_files,
    get_plugins_root,
    sync_sentence_links,
)

_LOGGER = logging.getLogger(__name__)

PLUGIN_CHECK_INTERVAL = timedelta(seconds=5)
SENTENCE_FILE_PREFIX = "view_assist_"


@dataclass(slots=True)
class IntentHandlerInfo:
    """Definition of override handler for intent."""

    intent: str
    handler: Callable[[Any, Any], Awaitable[IntentResponse | None]]
    call_original: bool = False


def discover_intent_handler_classes() -> dict[str, type[IntentHandler]]:
    """Discover IntentHandler subclasses defined in the intent_overrides package."""
    handler_classes: dict[str, type[IntentHandler]] = {}
    for module_info in pkgutil.iter_modules(
        intent_handlers.__path__, f"{intent_handlers.__name__}."
    ):
        module = importlib.import_module(module_info.name)
        for _, obj in inspect.getmembers(module, inspect.isclass):
            if (
                issubclass(obj, IntentHandler)
                and obj is not IntentHandler
                and obj.__module__ == module.__name__
            ):
                handler_classes[obj().intent_type] = obj
    return handler_classes


@dataclass(slots=True)
class IntentFeature:
    """A sentence file and its intent handler file, which are on or off together."""

    key: str
    sentence_file: Path
    intents: set[str]
    name: str
    example: str


def discover_intent_features(path: Path) -> list[IntentFeature]:
    """Pair each sentence file with the handler file that has its intents.

    A sentence file without a handler file is not a feature. It holds words that the
    other files share, so it cannot be turned off.
    """
    modules: dict[str, set[str]] = {}
    for intent_type, handler_cls in discover_intent_handler_classes().items():
        modules.setdefault(handler_cls.__module__, set()).add(intent_type)

    features = []
    for file in sorted(discover_sentence_files(path)):
        content = load_yaml_dict(str(file))
        responses = (content.get("responses") or {}).get("intents") or {}
        used = {*(content.get("intents") or {}), *responses}
        # All intents of the handler file, also those without a sentence of View Assist
        intents = {
            intent_type
            for module_intents in modules.values()
            if module_intents & used
            for intent_type in module_intents
        }
        if not intents:
            continue
        key = file.stem.removeprefix(SENTENCE_FILE_PREFIX)
        text = (content.get("text") or {}).get(key) or {}
        features.append(
            IntentFeature(
                key=key,
                sentence_file=file,
                intents=intents,
                name=text.get("name", key),
                example=text.get("example", ""),
            )
        )
    return features


def discover_sentence_files(path: Path) -> list[Path]:
    """Discover sentence files in the given path."""
    return list(path.glob("*.yaml")) if path.is_dir() else []


def remove_orphaned_sentence_files(path: Path) -> None:
    """Remove orphaned sentence files in the given path."""
    if not path.is_dir():
        return
    for file_path in path.glob("*.yaml"):
        # If it is symlinked to ./custom_sentences but no longer exists in that directory, remove the symlink
        if file_path.is_symlink() and not file_path.exists():
            file_path.unlink()


def intent_to_dict(intent_obj: Intent) -> dict[str, Any]:
    """Convert the intent object to a dictionary."""
    return {
        "platform": intent_obj.platform,
        "intent_type": intent_obj.intent_type,
        "slots": intent_obj.slots,
        "text_input": intent_obj.text_input,
        "context": intent_obj.context.as_dict(),
        "language": intent_obj.language,
        "assistant": intent_obj.assistant,
        "device_id": intent_obj.device_id,
        "satellite_id": intent_obj.satellite_id,
        "conversation_agent_id": intent_obj.conversation_agent_id,
    }


def intent_response_to_dict(response: IntentResponse) -> dict[str, Any]:
    """Convert the intent response object to a dictionary."""
    return {
        "language": response.language,
        "intent": response.intent,
        "speech": response.speech,
        "reprompt": response.reprompt,
        "card": response.card,
        "error_code": response.error_code,
        "success_results": response.success_results,
        "failed_results": response.failed_results,
        "matched_states": response.matched_states,
        "unmatched_states": response.unmatched_states,
        "speech_slots": response.speech_slots,
        "response_type": response.response_type,
    }


class IntentsManager:
    """Manage VA intents."""

    @classmethod
    def get(cls, hass: HomeAssistant) -> IntentsManager | None:
        """Get the intents manager for a config entry."""
        try:
            return hass.data[DOMAIN][cls.__name__]
        except KeyError:
            return None

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialise."""
        self.hass = hass
        self.config = config
        self.overrides: dict[str, IntentHandlerInfo] = {}
        self._disabled: set[str] = set(config.options.get(CONF_DISABLED_INTENTS, []))
        # The plugin files as they were loaded, and as they were at the last check
        self._loaded_files: dict[str, tuple[int, int]] = {}
        self._seen_files: dict[str, tuple[int, int]] = {}
        self._stop_checking: CALLBACK_TYPE | None = None

    async def async_setup(self) -> bool:
        """Set up the Intents Manager."""

        experimental = self.config.runtime_data.experimental

        if experimental.enable_intent_overrides:
            # Discover and register intent handlers, then hook into all
            # registered intents, after Home Assistant has started and
            # hopefully all integrations have registered their intents
            async_at_started(self.hass, self.async_register_intent_hooks_and_handlers)

        # Enable custom sentences for intents
        if experimental.install_custom_sentences:
            await self.register_custom_sentences()
        else:
            _LOGGER.debug(
                "Custom sentences for intents are disabled in the experimental options"
            )
            await self.unregister_custom_sentences()

        # The sentences are already in memory if this is not the start of Home Assistant
        if self.hass.is_running and self.hass.services.has_service(
            "conversation", "reload"
        ):
            await self.hass.services.async_call("conversation", "reload", blocking=True)

        self._stop_checking = async_track_time_interval(
            self.hass,
            self._async_check_plugin_files,
            PLUGIN_CHECK_INTERVAL,
            cancel_on_shutdown=True,
        )
        return True

    async def async_unload(self) -> bool:
        """Unload the Intents Manager."""
        if self._stop_checking:
            self._stop_checking()
            self._stop_checking = None
        self.unregister_intent_hooks_and_handlers()
        await self.unregister_custom_sentences()

        return True

    async def async_get_features(self) -> list[IntentFeature]:
        """Return the features that can be turned on or off."""

        def discover() -> list[IntentFeature]:
            path = self.hass.config.path(
                f"custom_components/{DOMAIN}/core/custom_sentences"
            )
            return discover_intent_features(Path(path, self.sentence_language))

        return await self.hass.async_add_executor_job(discover)

    async def async_register_intent_hooks_and_handlers(self, *args) -> None:
        """Register intent hooks, overriding or adding new from intent_handlers."""
        existing_intents = self.hass.data.get(INTENT_DATA_KEY, {}).copy()
        custom_handlers = await self.hass.async_add_executor_job(
            discover_intent_handler_classes
        )
        # Without its handler, an intent that is off is Home Assistant's own again
        for feature in await self.async_get_features():
            if feature.key in self._disabled:
                for intent_type in feature.intents:
                    custom_handlers.pop(intent_type, None)

        # Register hooks with overrides
        for intent_type, original_handler in existing_intents.items():
            if intent_type in custom_handlers:
                handler = IntentHookHandler(
                    handler=custom_handlers[intent_type](),
                    original_handler=original_handler,
                )
            else:
                handler = IntentHookHandler(
                    handler=original_handler,
                )
            async_remove(self.hass, intent_type)
            async_register(
                self.hass,
                handler,
            )
            _LOGGER.debug(
                "Registered intent hook: %s -> %s", intent_type, handler.handler
            )

        # Register new intents that are not already in existing_intents
        for intent_type, handler_cls in custom_handlers.items():
            if intent_type not in existing_intents:
                new_handler = IntentHookHandler(
                    handler=handler_cls(),
                    is_added=True,
                )
                async_register(
                    self.hass,
                    new_handler,
                )
                _LOGGER.debug(
                    "Registered new intent: %s -> %s", intent_type, new_handler.handler
                )

        language = await self.hass.async_add_executor_job(
            lambda: self.sentence_language
        )
        self._register_plugin_handlers(await self._async_load_plugins(), language)
        self.config.async_create_background_task(
            self.hass, self._async_finish_plugins(), "view_assist_plugins"
        )

    async def _async_finish_plugins(self) -> None:
        """Do what plugins need that can wait until Home Assistant has started."""
        plugins = [
            plugin
            for plugin in await self._async_load_plugins()
            if plugin.enabled and plugin.is_ready
        ]
        before = [plugin.state.get("time") for plugin in plugins]
        await async_update_words(self.hass, plugins, only_old=True)
        if before != [plugin.state.get("time") for plugin in plugins]:
            await self.async_refresh_plugins()
        else:
            await async_install_views(self.hass, plugins)

    async def _async_load_plugins(self) -> list[ViewAssistPlugin]:
        """Load the plugins, logging any with mistakes."""
        # Before loading, so that a change during it is seen at the next check
        self._loaded_files = await self._async_get_plugin_files()
        plugins, errors = await async_load_plugins(self.hass)
        for name, error in errors.items():
            _LOGGER.error("Skipping plugin %s: %s", name, error)
        return plugins

    def _register_plugin_handlers(
        self, plugins: list[ViewAssistPlugin], language: str
    ) -> None:
        """Register the intents of the plugins that are on, replacing earlier ones."""
        for intent_type in list(self.hass.data.get(INTENT_DATA_KEY, {})):
            if intent_type.startswith(INTENT_PREFIX):
                async_remove(self.hass, intent_type)
        for plugin in plugins:
            if plugin.enabled and plugin.is_ready:
                handler = PluginIntentHandler(plugin, language)
                async_register(
                    self.hass, IntentHookHandler(handler=handler, is_added=True)
                )
                _LOGGER.debug("Registered plugin intent: %s", plugin.intent_type)

    @property
    def sentence_language(self) -> str:
        """Return the language of the sentence files in use."""
        return self.get_supported_language_id(
            self.hass.config.path(f"custom_components/{DOMAIN}/core/custom_sentences"),
            self.hass.config.language,
        )

    async def _async_get_plugin_files(self) -> dict[str, tuple[int, int]]:
        """Return the files of all plugins, to see if one has changed."""
        return await self.hass.async_add_executor_job(
            get_plugin_files, get_plugins_root(self.hass)
        )

    async def _async_check_plugin_files(self, _now: datetime) -> None:
        """Load the plugins again if someone changed their files."""
        # The settings panel loads them itself after a save
        if not self.hass.is_running or PLUGIN_LOCK.locked():
            return
        async with PLUGIN_LOCK:
            files = await self._async_get_plugin_files()
            # Until nothing changes anymore, as more files may follow
            is_settled = files == self._seen_files
            self._seen_files = files
            if files == self._loaded_files or not is_settled:
                return
            _LOGGER.info("Plugin files have changed, loading the plugins again")
            await self.async_refresh_plugins()

    async def async_refresh_plugins(self) -> None:
        """Use changed plugins without a restart."""
        experimental = self.config.runtime_data.experimental
        plugins = await self._async_load_plugins()
        ready = [plugin for plugin in plugins if plugin.enabled and plugin.is_ready]
        await async_update_words(self.hass, ready)
        await async_install_views(self.hass, ready)
        language = await self.hass.async_add_executor_job(
            lambda: self.sentence_language
        )
        if experimental.enable_intent_overrides:
            self._register_plugin_handlers(plugins, language)
        if experimental.install_custom_sentences:
            await self.hass.async_add_executor_job(
                sync_sentence_links,
                Path(self.hass.config.path("custom_sentences", language)),
                plugins,
                language,
            )
            await self.hass.services.async_call("conversation", "reload", blocking=True)

    def unregister_intent_hooks_and_handlers(self):
        """Unregister intent hooks and restore original handlers."""
        all_intents = self.hass.data.get(INTENT_DATA_KEY, {}).copy()
        for intent_type, handler in all_intents.items():
            if isinstance(handler, IntentHookHandler):
                if handler.original_handler:
                    _LOGGER.debug(
                        "Restoring original intent handler for: %s", intent_type
                    )
                    async_remove(self.hass, intent_type)
                    async_register(self.hass, handler.original_handler)
                else:
                    _LOGGER.debug("Removing intent handler for: %s", intent_type)
                    async_remove(self.hass, intent_type)
                    # Home Assistant does not have the intents that View Assist added
                    if not handler.is_added:
                        async_register(self.hass, handler.handler)

    def get_supported_language_id(self, path: Path, language: str) -> str:
        """Get the supported language id for a given language."""
        language_dir = Path(path, language)
        if language_dir.exists():
            return language

        # If language is hyphenated, try the first part (e.g., "en-US" -> "en")
        if "-" in language:
            language_dir = Path(path, language.split("-", 1)[0])
            if language_dir.exists():
                return language.split("-", 1)[0]
        return "en"

    async def register_custom_sentences(self) -> None:
        """Register custom sentences for intents."""
        va_custom_sentence_path = self.hass.config.path(
            f"custom_components/{DOMAIN}/core/custom_sentences"
        )
        language = self.get_supported_language_id(
            va_custom_sentence_path, self.hass.config.language
        )

        # Add symlinks for custom sentences to the HA custom sentences directory
        custom_sentences_dir = Path(self.hass.config.path("custom_sentences", language))
        if not custom_sentences_dir.exists():
            custom_sentences_dir.mkdir(parents=True, exist_ok=True)

        # Register every sentence file found for the supported language
        va_custom_sentences_dir = Path(va_custom_sentence_path, language)
        disabled_files = {
            feature.sentence_file.name
            for feature in await self.async_get_features()
            if feature.key in self._disabled
        }
        for src in await self.hass.async_add_executor_job(
            discover_sentence_files, va_custom_sentences_dir
        ):
            dest = custom_sentences_dir / src.name
            if src.name in disabled_files:
                # A file of the user with the same name is not a link, so it stays
                if dest.is_symlink():
                    dest.unlink()
            elif not dest.exists():
                dest.symlink_to(src)

        await self.hass.async_add_executor_job(
            sync_sentence_links,
            custom_sentences_dir,
            await self._async_load_plugins(),
            language,
        )

        # Remove any orphaned sentence files in the HA custom sentences directory
        await self.hass.async_add_executor_job(
            remove_orphaned_sentence_files, custom_sentences_dir
        )

    async def unregister_custom_sentences(self) -> None:
        """Unregister custom sentences for intents."""
        va_custom_sentence_path = self.hass.config.path(
            f"custom_components/{DOMAIN}/core/custom_sentences"
        )
        language = self.get_supported_language_id(
            va_custom_sentence_path, self.hass.config.language
        )

        custom_sentences_dir = Path(self.hass.config.path("custom_sentences", language))
        if not custom_sentences_dir.exists():
            return

        # Remove the symlinks for every sentence file found for the supported language
        va_custom_sentences_dir = Path(va_custom_sentence_path, language)
        for src in await self.hass.async_add_executor_job(
            discover_sentence_files, va_custom_sentences_dir
        ):
            dest = custom_sentences_dir / src.name
            if dest.exists() and dest.is_symlink():
                dest.unlink()

        await self.hass.async_add_executor_job(
            sync_sentence_links, custom_sentences_dir, [], language
        )


class IntentHookHandler(IntentHandler):
    """Base class for intent handlers with custom hooks."""

    def __init__(
        self,
        handler: IntentHandler,
        original_handler: IntentHandler | None = None,
        call_original: bool = False,
        is_added: bool = False,
    ) -> None:
        """Initialize the intent handler."""

        self.handler = handler
        self.original_handler = original_handler
        self.call_original = call_original
        self.is_added = is_added

        self.intent_type = handler.intent_type
        self.platforms = handler.platforms
        self.description = (
            handler.description or f"Hooked handler for {handler.intent_type}"
        )

    async def async_handle(self, intent_obj: Intent) -> IntentResponse:
        """Handle the intent with custom logic."""
        _LOGGER.info(
            "%s invoked with intent: %s",
            self.__class__.__name__,
            intent_to_dict(intent_obj),
        )

        dispatcher.async_dispatcher_send(
            intent_obj.hass,
            f"{intent_obj.device_id}_intent_event",
            intent_obj,
        )

        view_data = {}

        result = await self.handler.async_handle(intent_obj)
        if isinstance(result, intent_handlers.IntentOverrideResponse):
            response = result.response
            view_data = result.view_data

            if (self.call_original or result.call_original) and self.original_handler:
                response = await self.original_handler.async_handle(
                    intent_obj=intent_obj
                )
        else:
            response = result

        _LOGGER.info(
            "%s response: %s",
            self.__class__.__name__,
            intent_response_to_dict(response) | {"view_data": view_data},
        )

        # Notify device of intent handling
        dispatcher.async_dispatcher_send(
            intent_obj.hass,
            f"{intent_obj.device_id}_intent_event",
            intent_obj,
            response,
            view_data,
        )
        return response
