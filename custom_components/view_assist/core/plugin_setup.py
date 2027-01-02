"""Load View Assist plugins, and check that they have what they need."""

import hashlib
import json
import logging
from collections.abc import Iterable
from copy import deepcopy
from pathlib import Path, PurePosixPath
from time import time
from typing import Any
from urllib.parse import urlsplit

from homeassistant.components.lovelace.const import LOVELACE_DATA, ConfigNotFound
from homeassistant.const import EVENT_PANELS_UPDATED
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.loader import IntegrationNotFound, async_get_integration

from ..const import DASHBOARD_NAME  # noqa: TID252
from .plugin_keys import get_plugin_keys, get_setting_needs
from .plugin_words import async_look_up_missing
from .plugins import ViewAssistPlugin, get_plugins_root, load_plugins, write_state

_LOGGER = logging.getLogger(__name__)

READY = "ready"
MISSING = "missing"
RESTART = "restart"
NOT_SET_UP = "not_set_up"
CHOOSE = "choose"
ALLOW = "allow"

LOOKUP_MAX_AGE = 30 * 24 * 60 * 60


async def _async_get_resource_files(hass: HomeAssistant) -> set[str]:
    """Return the file names of the cards that the dashboards can use."""
    urls: set[str] = set()
    if lovelace := hass.data.get(LOVELACE_DATA):
        resources = lovelace.resources
        if not resources.loaded:
            await resources.async_load()
            resources.loaded = True
        urls |= {item.get("url", "") for item in resources.async_items() or []}
    # Cards can also be listed in configuration.yaml
    for key in ("frontend_extra_module_url", "frontend_extra_js_url_es5"):
        if extra := hass.data.get(key):
            found = getattr(extra, "urls", extra)
            urls |= {url for url in found if isinstance(url, str)}
    return {PurePosixPath(urlsplit(url).path).name.lower() for url in urls}


async def _async_get_integration_status(hass: HomeAssistant, domain: str) -> str:
    """Return if an integration can be used."""
    try:
        await async_get_integration(hass, domain)
    except IntegrationNotFound:
        folder = Path(hass.config.path("custom_components", domain, "manifest.json"))
        is_there = await hass.async_add_executor_job(folder.exists)
        return RESTART if is_there else MISSING
    entries = hass.config_entries.async_entries(
        domain, include_ignore=False, include_disabled=False
    )
    return READY if entries or domain in hass.config.components else NOT_SET_UP


async def async_get_required(
    hass: HomeAssistant, requirements: list[dict[str, str]]
) -> list[dict[str, Any]]:
    """Return the integrations and cards that are required, and if they are there."""
    needs = []
    files: set[str] | None = None
    for need in requirements:
        if need["type"] == "integration":
            status = await _async_get_integration_status(hass, need["id"])
        else:
            if files is None:
                files = await _async_get_resource_files(hass)
            status = READY if need["id"].lower() in files else MISSING
        needs.append({**need, "status": status})
    return needs


async def async_get_needs(
    hass: HomeAssistant, plugin: ViewAssistPlugin
) -> list[dict[str, Any]]:
    """Return what a plugin needs, and if that is there."""
    needs = await async_get_required(hass, plugin.requirements)
    needs += get_setting_needs(plugin)
    if not plugin.url and not plugin.game:
        # The one the author used may not exist in this home
        is_there = bool(plugin.entity) and (
            hass.states.get(plugin.entity) is not None
            or er.async_get(hass).async_get(plugin.entity) is not None
        )
        needs.append(
            {
                "type": "entity",
                "id": plugin.entity,
                "name": plugin.entity,
                "url": "",
                "status": READY if is_there else CHOOSE,
            }
        )
    if plugin.permission and not plugin.is_own:
        needs.append(
            {
                "type": "permission",
                "id": plugin.permission,
                "name": plugin.action["name"] if plugin.action else "",
                "view": plugin.own_view["path"] if plugin.own_view else "",
                "url": "",
                "status": READY if plugin.is_allowed else ALLOW,
            }
        )
    return needs


async def async_load_plugins(
    hass: HomeAssistant,
) -> tuple[list[ViewAssistPlugin], dict[str, str]]:
    """Load the plugins, with what they need, and why any were skipped."""
    plugins, errors = await hass.async_add_executor_job(
        load_plugins, get_plugins_root(hass), hass.config.language
    )
    keys = get_plugin_keys(hass)
    for plugin in plugins:
        await keys.async_apply(plugin)
        plugin.needs = await async_get_needs(hass, plugin)
    return plugins, errors


async def async_update_words(
    hass: HomeAssistant,
    plugins: Iterable[ViewAssistPlugin],
    renew: bool = False,
    only_old: bool = False,
) -> dict[str, str]:
    """Look up the words that plugins need, and return why any could not be."""
    errors: dict[str, str] = {}
    for plugin in plugins:
        if not plugin.enabled or not any(
            "lookup" in word for word in plugin.words.values()
        ):
            continue
        is_old = plugin.state.get("time", 0) < time() - LOOKUP_MAX_AGE
        if only_old and not is_old:
            continue
        known = plugin.state.get("words", {})
        words, failed = await async_look_up_missing(
            hass, plugin.words, plugin.word_choices, known, renew or is_old
        )
        for name, error in failed.items():
            _LOGGER.warning("Plugin %s cannot look up %s: %s", plugin.name, name, error)
            errors[name] = error
        if words == known and not renew and not is_old:
            continue
        plugin.state["words"] = words
        if not failed and (renew or is_old or not known):
            plugin.state["time"] = time()
        await hass.async_add_executor_job(write_state, plugin)
    return errors


def _get_hash(value: Any) -> str:
    """Return a short code that changes with the value."""
    text = json.dumps(value, sort_keys=True, default=str)
    return hashlib.sha256(text.encode()).hexdigest()[:16]


def _get_dashboard(hass: HomeAssistant) -> Any:
    """Return the View Assist dashboard, if there is one that can be changed."""
    lovelace = hass.data.get(LOVELACE_DATA)
    key = DASHBOARD_NAME.replace(" ", "-").lower()
    return lovelace.dashboards.get(key) if lovelace else None


async def async_get_dashboard_view(
    hass: HomeAssistant, path: str
) -> dict[str, Any] | None:
    """Return a view of the View Assist dashboard."""
    if not (dashboard := _get_dashboard(hass)):
        return None
    try:
        config = await dashboard.async_load(False)
    except ConfigNotFound:
        return None
    for view in config.get("views") or []:
        if view.get("path") == path:
            return json.loads(json.dumps(view, default=str))
    return None


async def async_remove_view(hass: HomeAssistant, plugin: ViewAssistPlugin) -> None:
    """Remove the view that a plugin brought, unless the user has edited it."""
    view = await async_get_dashboard_view(hass, plugin.view)
    if not view or _get_hash(view) != plugin.state.get("view"):
        return
    dashboard = _get_dashboard(hass)
    config = deepcopy(await dashboard.async_load(False))
    config["views"] = [
        item for item in config["views"] if item.get("path") != plugin.view
    ]
    await dashboard.async_save(config)
    hass.bus.async_fire(EVENT_PANELS_UPDATED)


async def async_install_views(
    hass: HomeAssistant, plugins: Iterable[ViewAssistPlugin]
) -> None:
    """Add the views that plugins bring, without changing one the user has edited."""
    if not (dashboard := _get_dashboard(hass)):
        return
    try:
        config = deepcopy(await dashboard.async_load(False))
    except ConfigNotFound:
        return
    views = config.setdefault("views", [])
    changed = []
    for plugin in plugins:
        view = plugin.own_view
        if not view or view["path"] != plugin.view:
            continue
        new = _get_hash(view)
        index = next(
            (i for i, item in enumerate(views) if item.get("path") == view["path"]),
            None,
        )
        if index is None:
            views.append(view)
        elif new != (old := _get_hash(views[index])) and old == plugin.state.get(
            "view"
        ):
            views[index] = view
        else:
            continue
        plugin.state["view"] = new
        changed.append(plugin)
    if not changed:
        return
    try:
        await dashboard.async_save(config)
    except HomeAssistantError as err:
        # Such as a dashboard that is a YAML file
        _LOGGER.warning("The views of plugins cannot be added: %s", err)
        return
    hass.bus.async_fire(EVENT_PANELS_UPDATED)
    for plugin in changed:
        await hass.async_add_executor_job(write_state, plugin)
        _LOGGER.debug("Added the view %s of plugin %s", plugin.view, plugin.name)
