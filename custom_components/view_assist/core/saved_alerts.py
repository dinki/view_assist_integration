"""The alerts that are made in the side panel.

Each has what starts it, what it shows and, if wanted, what stops it. They are shown
and cleared by the alerts manager, the same as those of an automation.
"""

import logging
from collections.abc import Callable
from datetime import datetime
from typing import Any

import voluptuous as vol

from homeassistant.components.websocket_api import (
    ActiveConnection,
    async_register_command,
    async_response,
    require_admin,
    websocket_command,
)
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import (
    CALLBACK_TYPE,
    Context,
    CoreState,
    HomeAssistant,
    callback,
)
from homeassistant.exceptions import TemplateError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.helpers.template import Template
from homeassistant.helpers.trigger import (
    async_initialize_triggers,
    async_validate_trigger_config,
)
from homeassistant.util import dt as dt_util
from homeassistant.util.ulid import ulid_now

from ..const import DOMAIN  # noqa: TID252
from ..helpers import (  # noqa: TID252
    get_integration_entries,
    get_sensor_entity_from_instance,
)
from ..typed import VAConfigEntry  # noqa: TID252
from .alerts import SHOW_SCHEMA, TEST_ALERT, AlertsManager
from .shared_alerts import async_register_commands, create_entry, write_file
from .status_icons import StatusIconsManager

_LOGGER = logging.getLogger(__name__)

ALL_SATELLITES = "all"
KIND_MESSAGE = "message"
KIND_CAMERA = "camera"
KIND_ICON = "icon"
# These have the time of the last press as their state
PRESS_DOMAINS = ("button", "event", "input_button")
# How long a test stays when the alert has no time of its own
TEST_SECONDS = 15
MAX_STOP_SECONDS = 24 * 60 * 60
# What can have a template
MESSAGE_TEXTS = ("header", "line1", "line2", "speech")


class InvalidTemplate(vol.Invalid):
    """A text has a template with a mistake."""


_TEXT = vol.All(cv.string, vol.Strip)


def _check_message_text(value: Any) -> str:
    """Return a text, whose template must be right."""
    text = _TEXT(value)
    try:
        cv.template(text)
    except vol.Invalid as err:
        raise InvalidTemplate(str(err)) from err
    return text


_TIMEOUT = vol.All(vol.Coerce(int), vol.Range(min=5, max=3600))
_TRIGGER_LIST = [
    {
        vol.Required("entity_id"): cv.entity_id,
        # Empty means any state
        vol.Optional("from", default=""): cv.string,
        vol.Optional("to", default=""): cv.string,
        vol.Optional("for", default=0): cv.positive_int,
    }
]
_TRIGGERS = vol.All(_TRIGGER_LIST, vol.Length(min=1))
_MESSAGE = {
    # Any icon next to the text, which is not a status icon
    vol.Optional("icon", default=""): _TEXT,
    **{vol.Optional(key, default=""): _check_message_text for key in MESSAGE_TEXTS},
    vol.Optional("timeout", default=20): _TIMEOUT,
}
LOOK = {
    vol.Required("satellites"): vol.Any(
        ALL_SATELLITES, vol.All([cv.string], vol.Length(min=1))
    ),
    vol.Required("kind"): vol.In((KIND_MESSAGE, KIND_CAMERA, KIND_ICON)),
    **_MESSAGE,
    vol.Optional("cameras", default=list): cv.entities_domain("camera"),
    # The name of an icon of the page Status and Launch Icons
    vol.Optional("status_icon", default=""): _TEXT,
    vol.Optional("wake_screen", default=False): cv.boolean,
    vol.Optional("urgent", default=False): cv.boolean,
}


def _check_stop(stop: dict[str, Any]) -> dict[str, Any]:
    """Return a stop, which needs a time, a trigger or both."""
    if not stop["after"] and not stop["triggers"]:
        raise vol.Invalid("nothing stops the alert")
    return stop


ALERT_SCHEMA = vol.Schema(
    {
        vol.Optional("id"): cv.string,
        vol.Required("name"): vol.All(_TEXT, vol.Length(min=1)),
        vol.Optional("enabled", default=True): cv.boolean,
        vol.Required("triggers"): _TRIGGERS,
        **LOOK,
        vol.Optional("stop", default=None): vol.Any(
            None,
            vol.All(
                {
                    vol.Optional("triggers", default=list): _TRIGGER_LIST,
                    # Seconds after the start, or 0 for no time
                    vol.Optional("after", default=0): vol.All(
                        vol.Coerce(int), vol.Range(min=0, max=MAX_STOP_SECONDS)
                    ),
                    # Show something else after clearing the alert
                    vol.Optional("show", default=False): cv.boolean,
                    # The status icon to turn off, which can be of something else
                    vol.Optional("remove_icon", default=""): _TEXT,
                    **_MESSAGE,
                },
                _check_stop,
            ),
        ),
        # The shared alert that it was made from
        vol.Optional("source"): {
            vol.Required("name"): cv.string,
            vol.Required("version"): cv.string,
            vol.Required("author"): cv.string,
            vol.Optional("is_file", default=False): cv.boolean,
        },
    }
)
LOOK_SCHEMA = vol.Schema(LOOK, extra=vol.REMOVE_EXTRA)


def _is_event_type(trigger: dict[str, Any]) -> bool:
    """Return if a trigger waits for one type of an event, which is not its state."""
    return trigger["entity_id"].startswith("event.") and bool(trigger["to"])


def _get_trigger_config(
    trigger: dict[str, Any], trigger_id: str, starts: bool
) -> dict[str, Any]:
    """Return the trigger of Home Assistant for one of an alert."""
    config: dict[str, Any] = {
        "platform": "state",
        "entity_id": trigger["entity_id"],
        "id": trigger_id,
    }
    if trigger["from"]:
        config["from"] = trigger["from"]
    elif starts:
        # A device that comes back must not start its alert again
        is_press = trigger["entity_id"].split(".")[0] in PRESS_DOMAINS
        config["not_from"] = (
            [STATE_UNAVAILABLE] if is_press else [STATE_UNAVAILABLE, STATE_UNKNOWN]
        )
    if trigger["to"] and not _is_event_type(trigger):
        config["to"] = trigger["to"]
    else:
        config["not_to"] = [STATE_UNAVAILABLE, STATE_UNKNOWN]
    if trigger["for"]:
        config["for"] = {"seconds": trigger["for"]}
    return config


def _upgrade(alert: dict[str, Any]) -> dict[str, Any]:
    """Return a stored alert of an earlier version with the settings of this one."""
    alert = {"icon": "", **alert}
    if alert["stop"]:
        alert["stop"] = {"icon": "", "after": 0, **alert["stop"]}
    if "keep_icon" in alert:
        # The status icon was the same as the icon of the message
        uses_icon = alert.pop("keep_icon") or alert["kind"] == KIND_ICON
        alert["status_icon"] = alert["icon"] if uses_icon else ""
        if alert["stop"]:
            alert["stop"]["remove_icon"] = alert["status_icon"]
    return alert


def _get_show_data(alert: dict[str, Any]) -> dict[str, Any]:
    """Return what the show action needs for the start of an alert."""
    kind = alert["kind"]
    data = {
        "name": alert["name"],
        "speech": alert["speech"],
        "wake_screen": alert["wake_screen"],
        "urgent": alert["urgent"],
        "status_icon": alert["status_icon"],
    }
    if kind != KIND_ICON:
        stop = alert.get("stop")
        # Without a status icon the screen is all that the time of the stop is for
        uses_stop = stop and stop["after"] and not alert["status_icon"]
        data["timeout"] = stop["after"] if uses_stop else alert["timeout"]
    if kind == KIND_CAMERA:
        data["cameras"] = alert["cameras"]
    if kind == KIND_MESSAGE:
        data |= {key: alert[key] for key in ("icon", "header", "line1", "line2")}
    return {key: value for key, value in data.items() if value != ""}


def _get_stop_data(alert: dict[str, Any]) -> dict[str, Any] | None:
    """Return what the show action needs for the stop of an alert, if anything."""
    stop = alert["stop"]
    keys = ["speech"]
    if stop["show"]:
        keys += ["icon", "header", "line1", "line2"]
    data = {key: stop[key] for key in keys if stop[key]}
    if not data:
        return None
    if stop["show"]:
        data["timeout"] = stop["timeout"]
    return {
        "name": alert["name"],
        "wake_screen": alert["wake_screen"],
        "urgent": alert["urgent"],
        **data,
    }


class SavedAlertsManager:
    """Class to keep the alerts of the side panel and to watch what starts them."""

    @classmethod
    def get(cls, hass: HomeAssistant) -> SavedAlertsManager | None:
        """Get the instance, which is not there while View Assist reloads."""
        return hass.data.get(DOMAIN, {}).get(cls.__name__)

    def __init__(self, hass: HomeAssistant, config: VAConfigEntry) -> None:
        """Initialise."""
        self.hass = hass
        self.config = config
        self._store: Store[dict[str, dict[str, Any]]] = Store(
            hass, 1, f"{DOMAIN}.saved_alerts"
        )
        self.alerts: dict[str, dict[str, Any]] = {}
        # Alert id -> when its time is over. Kept over a restart
        self._ends: dict[str, float] = {}
        self._ends_store: Store[dict[str, float]] = Store(
            hass, 1, f"{DOMAIN}.alert_ends"
        )
        self._unsub_ends: dict[str, CALLBACK_TYPE] = {}
        self._unsubs: dict[str, list[CALLBACK_TYPE]] = {}
        self._unsub_started: CALLBACK_TYPE | None = None
        self._unsub_test: CALLBACK_TYPE | None = None
        self._was_starting = hass.state is not CoreState.running

    @property
    def _shown(self) -> AlertsManager:
        """Return the manager that shows and clears alerts."""
        return self.hass.data[DOMAIN][AlertsManager.__name__]

    async def async_setup(self) -> bool:
        """Load the alerts, and watch their triggers once Home Assistant has started."""
        stored = await self._store.async_load() or {}
        self.alerts = {key: _upgrade(alert) for key, alert in stored.items()}
        self._ends = await self._ends_store.async_load() or {}
        for command in (
            handle_get_alerts,
            handle_save_alert,
            handle_switch_alert,
            handle_delete_alert,
            handle_clear_alert,
            handle_test_alert,
            handle_get_automation,
            handle_share_alert,
        ):
            async_register_command(self.hass, command)
        async_register_commands(self.hass)
        self._unsub_started = async_at_started(self.hass, self._async_start)
        return True

    async def async_unload(self) -> bool:
        """Stop watching the triggers."""
        if self._unsub_started:
            self._unsub_started()
        if self._unsub_test:
            self._unsub_test()
        for unsub in self._unsub_ends.values():
            unsub()
        self._unsub_ends.clear()
        for alert_id in list(self._unsubs):
            self._unwatch(alert_id)
        return True

    async def _async_start(self, _hass: HomeAssistant) -> None:
        """Watch the triggers of every alert."""
        for alert in self.alerts.values():
            await self._async_watch(alert)
            if self._was_starting and self._is_stop_state(alert):
                # It stopped while Home Assistant was down
                await self._async_undo(alert)
        for alert_id in list(self._ends):
            self._wait_for_end(alert_id)

    async def _async_set_end(self, alert_id: str, seconds: int) -> None:
        """Remember when the time of an alert is over, or forget it with 0 seconds."""
        if unsub := self._unsub_ends.pop(alert_id, None):
            unsub()
        old_end = self._ends.pop(alert_id, None)
        if seconds:
            self._ends[alert_id] = dt_util.utcnow().timestamp() + seconds
            self._wait_for_end(alert_id)
        elif old_end is None:
            return
        await self._ends_store.async_save(self._ends)

    def _wait_for_end(self, alert_id: str) -> None:
        """Stop an alert when its time is over."""

        async def _end(_now: datetime) -> None:
            alert = self.alerts.get(alert_id)
            await self._async_set_end(alert_id, 0)
            # The user can have cleared it before
            if alert and self._shown.is_active(alert["name"]):
                await self._async_stop(alert)

        seconds = max(0, self._ends[alert_id] - dt_util.utcnow().timestamp())
        self._unsub_ends[alert_id] = async_call_later(self.hass, seconds, _end)

    def _is_stop_state(self, alert: dict[str, Any]) -> bool:
        """Return if something is in the state that stops an alert."""
        return bool(alert["stop"]) and any(
            trigger["to"]
            and self.hass.states.is_state(trigger["entity_id"], trigger["to"])
            for trigger in alert["stop"]["triggers"]
        )

    def _unwatch(self, alert_id: str) -> None:
        """Stop watching the triggers of an alert."""
        for unsub in self._unsubs.pop(alert_id, []):
            unsub()

    async def _async_watch(self, alert: dict[str, Any]) -> None:
        """Watch the triggers of an alert, if it is on."""
        self._unwatch(alert["id"])
        if not alert["enabled"]:
            return
        self._unsubs[alert["id"]] = []
        parts = [(alert["triggers"], True)]
        if alert["stop"] and alert["stop"]["triggers"]:
            parts.append((alert["stop"]["triggers"], False))
        for triggers, starts in parts:
            try:
                unsub = await self._async_attach(alert, triggers, starts)
            except Exception:
                # One alert that can not be used must not stop the others
                _LOGGER.exception("The triggers of alert %s are wrong", alert["name"])
                continue
            if unsub:
                self._unsubs[alert["id"]].append(unsub)

    async def _async_attach(
        self, alert: dict[str, Any], triggers: list[dict[str, Any]], starts: bool
    ) -> CALLBACK_TYPE | None:
        """Watch the triggers that start or stop an alert."""

        async def _handle(
            run_variables: dict[str, Any], _context: Context | None = None
        ) -> None:
            data = run_variables["trigger"]
            trigger = triggers[int(data["idx"])]
            # Something that was only just loaded has not changed
            if starts and data["from_state"] is None:
                return
            if (
                _is_event_type(trigger)
                and data["to_state"].attributes.get("event_type") != trigger["to"]
            ):
                return
            if starts:
                await self._async_show(alert)
            else:
                await self._async_stop(alert)

        @callback
        def _log(level: int, message: str, **kwargs: Any) -> None:
            _LOGGER.log(level, "Alert %s: %s", alert["name"], message, **kwargs)

        config = await async_validate_trigger_config(
            self.hass,
            [
                _get_trigger_config(trigger, str(index), starts)
                for index, trigger in enumerate(triggers)
            ],
        )
        return await async_initialize_triggers(
            self.hass, config, _handle, DOMAIN, alert["name"], _log
        )

    def _get_entity_ids(self, alert: dict[str, Any]) -> list[str]:
        """Return the sensors of the satellites that an alert is for."""
        return [
            entity_id
            for entry in get_integration_entries(self.hass)
            if alert["satellites"] == ALL_SATELLITES
            or entry.entry_id in alert["satellites"]
            if (entity_id := get_sensor_entity_from_instance(self.hass, entry.entry_id))
        ]

    def get_picture(self, alert: dict[str, Any]) -> str:
        """Return the picture of the status icon of an alert."""
        icons = StatusIconsManager.get(self.hass)
        return icons.get_picture(alert["status_icon"]) if icons else ""

    async def _async_show(self, alert: dict[str, Any]) -> None:
        """Show an alert, because one of its triggers fired."""
        if not await self._shown.async_show(
            self._get_entity_ids(alert),
            SHOW_SCHEMA(self._fill_in(_get_show_data(alert))),
        ):
            _LOGGER.warning("Alert %s was not shown on any satellite", alert["name"])
        stop = alert["stop"]
        await self._async_set_end(alert["id"], stop["after"] if stop else 0)

    def _fill_in(self, data: dict[str, Any]) -> dict[str, Any]:
        """Return what is shown and said, with the templates of the texts filled in."""
        data = {**data}
        for key in MESSAGE_TEXTS:
            if key not in data:
                continue
            try:
                data[key] = str(
                    Template(data[key], self.hass).async_render(parse_result=False)
                )
            except TemplateError as err:
                _LOGGER.warning(
                    "The template in the %s of alert %s failed: %s",
                    key,
                    data["name"],
                    err,
                )
        return data

    async def _async_undo(self, alert: dict[str, Any], close: bool = True) -> list[str]:
        """Clear an alert that stops, and return the satellites where it was active."""
        await self._async_set_end(alert["id"], 0)
        icon = alert["stop"]["remove_icon"]
        entity_ids = await self._shown.async_clear(
            alert["name"], close=close, leave_icon=icon != alert["status_icon"]
        )
        if icon:
            self._shown.remove_icon(self._get_entity_ids(alert), icon)
        return entity_ids

    async def _async_stop(self, alert: dict[str, Any]) -> None:
        """Clear an alert. One that did not start only has its icon to turn off."""
        data = _get_stop_data(alert)
        # The screen is not closed when the next message takes its place
        entity_ids = await self._async_undo(
            alert, close=not (data and alert["stop"]["show"])
        )
        if data and entity_ids:
            await self._shown.async_show(
                entity_ids, SHOW_SCHEMA(self._fill_in(data)), keep=False
            )

    def is_showing(self, alert: dict[str, Any]) -> bool:
        """Return if an alert shows on any satellite."""
        return self._shown.is_showing(alert["name"])

    def is_name_taken(self, alert: dict[str, Any]) -> bool:
        """Return if another alert has the same name."""
        return any(
            item["name"].casefold() == alert["name"].casefold()
            for item in self.alerts.values()
            if item["id"] != alert.get("id")
        )

    async def async_save(self, alert: dict[str, Any]) -> None:
        """Add or change an alert."""
        alert.setdefault("id", ulid_now())
        if old := self.alerts.get(alert["id"]):
            await self._shown.async_rename(old["name"], alert["name"])
        self.alerts[alert["id"]] = alert
        await self._store.async_save(self.alerts)
        await self._async_watch(alert)
        if not alert["enabled"] or not alert["stop"] or not alert["stop"]["after"]:
            await self._async_set_end(alert["id"], 0)
        if not alert["enabled"]:
            await self._shown.async_clear(alert["name"])

    async def async_delete(self, alert_id: str) -> None:
        """Delete an alert, and clear it."""
        alert = self.alerts.pop(alert_id)
        self._unwatch(alert_id)
        await self._async_set_end(alert_id, 0)
        await self._store.async_save(self.alerts)
        await self._shown.async_clear(alert["name"])

    async def async_clear(self, alert_id: str) -> None:
        """Clear an alert everywhere."""
        await self._async_set_end(alert_id, 0)
        await self._shown.async_clear(self.alerts[alert_id]["name"])

    async def async_test(self, alert: dict[str, Any]) -> bool:
        """Show an alert that may not be saved, and clear it after its time."""
        if self._unsub_test:
            self._unsub_test()
            self._unsub_test = None
        await self._shown.async_clear(TEST_ALERT, close=False)
        shown = await self._shown.async_show(
            self._get_entity_ids(alert),
            SHOW_SCHEMA(self._fill_in(_get_show_data({**alert, "name": TEST_ALERT}))),
        )

        async def _clear(_now: Any) -> None:
            self._unsub_test = None
            await self._shown.async_clear(TEST_ALERT)

        seconds = TEST_SECONDS if alert["kind"] == KIND_ICON else alert["timeout"]
        self._unsub_test = async_call_later(self.hass, seconds, _clear)
        return shown

    def get_automation(self, alert: dict[str, Any]) -> dict[str, Any]:
        """Return an automation that does the same as an alert."""

        def get_part(triggers: list[dict[str, Any]], part: str) -> dict[str, Any]:
            ids = [f"{part}_{index}" for index in range(1, len(triggers) + 1)]
            conditions: list[dict[str, Any]] = [{"condition": "trigger", "id": ids}]
            types = {
                trigger_id: trigger["to"]
                for trigger_id, trigger in zip(ids, triggers, strict=True)
                if _is_event_type(trigger)
            }
            if types:
                conditions.append(
                    {
                        "condition": "template",
                        "value_template": f"{{% set types = {types!r} %}}"
                        "{{ trigger.id not in types or trigger.to_state.attributes"
                        ".event_type == types[trigger.id] }}",
                    }
                )
            for trigger_id, trigger in zip(ids, triggers, strict=True):
                config = _get_trigger_config(trigger, trigger_id, part == "start")
                config["trigger"] = config.pop("platform")
                all_triggers.append(config)
            return {"conditions": conditions}

        target: dict[str, Any] = (
            {"device_group": ALL_SATELLITES}
            if alert["satellites"] == ALL_SATELLITES
            else {"entity_id": self._get_entity_ids(alert)}
        )
        all_triggers: list[dict[str, Any]] = []
        start = get_part(alert["triggers"], "start")
        start["sequence"] = [
            {
                "action": f"{DOMAIN}.show_alert",
                "data": {**_get_show_data(alert), **target},
            }
        ]
        choices = [start]
        after = alert["stop"]["after"] if alert["stop"] else 0
        if alert["stop"]:
            sequence: list[dict[str, Any]] = [
                {"action": f"{DOMAIN}.clear_alert", "data": {"name": alert["name"]}}
            ]
            # Clearing an alert always removes its own icon
            icon, own_icon = alert["stop"]["remove_icon"], alert["status_icon"]
            if icon != own_icon:
                sequence += [
                    {
                        "action": f"{DOMAIN}.{action}",
                        "data": {"entity_id": entity_id, "status_item": item},
                    }
                    for action, item in (
                        ("add_status_item", own_icon),
                        ("remove_status_item", icon),
                    )
                    if item
                    for entity_id in self._get_entity_ids(alert)
                ]
            if data := _get_stop_data(alert):
                sequence.append(
                    {"action": f"{DOMAIN}.show_alert", "data": {**data, **target}}
                )
            if after:
                start["sequence"] += [{"delay": {"seconds": after}}, *sequence]
            if alert["stop"]["triggers"]:
                stop = get_part(alert["stop"]["triggers"], "stop")
                choices.append({**stop, "sequence": sequence})
        return {
            "alias": alert["name"],
            "triggers": all_triggers,
            "conditions": [],
            "actions": [{"choose": choices}],
            # Another trigger must end the wait for the time
            "mode": "restart" if after else "queued",
        }


def _get_manager(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> SavedAlertsManager | None:
    """Return the manager, after sending an error if a command can not be done."""
    manager = SavedAlertsManager.get(hass)
    if manager is None or AlertsManager.__name__ not in hass.data[DOMAIN]:
        connection.send_error(msg["id"], "not_ready", "View Assist is reloading")
        return None
    if "alert_id" in msg and msg["alert_id"] not in manager.alerts:
        connection.send_error(msg["id"], "not_found", "The alert does not exist")
        return None
    return manager


def _validate(
    schema: Callable[[Any], dict[str, Any]],
    connection: ActiveConnection,
    msg: dict[str, Any],
) -> dict[str, Any] | None:
    """Return an alert that was sent, after sending an error if it is wrong."""
    try:
        return schema(msg["alert"])
    except vol.MultipleInvalid as err:
        is_template = any(isinstance(item, InvalidTemplate) for item in err.errors)
        code = "invalid_template" if is_template else "invalid_alert"
        connection.send_error(msg["id"], code, str(err))
        return None


@websocket_command({vol.Required("type"): f"{DOMAIN}/alerts/get"})
@require_admin
@async_response
async def handle_get_alerts(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send every alert, and if it shows right now."""
    if manager := _get_manager(hass, connection, msg):
        connection.send_result(
            msg["id"],
            {
                "alerts": list(manager.alerts.values()),
                "showing": [
                    alert_id
                    for alert_id, alert in manager.alerts.items()
                    if manager.is_showing(alert)
                ],
            },
        )


@websocket_command(
    {vol.Required("type"): f"{DOMAIN}/alerts/save", vol.Required("alert"): dict}
)
@require_admin
@async_response
async def handle_save_alert(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Save a new alert, or one that was changed."""
    if not (manager := _get_manager(hass, connection, msg)):
        return
    if (alert := _validate(ALERT_SCHEMA, connection, msg)) is None:
        return
    if "id" in alert and alert["id"] not in manager.alerts:
        connection.send_error(msg["id"], "not_found", "The alert does not exist")
        return
    if manager.is_name_taken(alert):
        connection.send_error(msg["id"], "name_taken", "Another alert has this name")
        return
    await manager.async_save(alert)
    connection.send_result(msg["id"])


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/alerts/switch",
        vol.Required("alert_id"): str,
        vol.Required("enabled"): bool,
    }
)
@require_admin
@async_response
async def handle_switch_alert(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Turn an alert on or off."""
    if manager := _get_manager(hass, connection, msg):
        alert = manager.alerts[msg["alert_id"]]
        await manager.async_save({**alert, "enabled": msg["enabled"]})
        connection.send_result(msg["id"])


@websocket_command(
    {vol.Required("type"): f"{DOMAIN}/alerts/delete", vol.Required("alert_id"): str}
)
@require_admin
@async_response
async def handle_delete_alert(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Delete an alert."""
    if manager := _get_manager(hass, connection, msg):
        await manager.async_delete(msg["alert_id"])
        connection.send_result(msg["id"])


@websocket_command(
    {vol.Required("type"): f"{DOMAIN}/alerts/clear", vol.Required("alert_id"): str}
)
@require_admin
@async_response
async def handle_clear_alert(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Clear an alert that shows."""
    if manager := _get_manager(hass, connection, msg):
        await manager.async_clear(msg["alert_id"])
        connection.send_result(msg["id"])


@websocket_command(
    {vol.Required("type"): f"{DOMAIN}/alerts/test", vol.Required("alert"): dict}
)
@require_admin
@async_response
async def handle_test_alert(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Show an alert once, as it is in the editor."""
    if not (manager := _get_manager(hass, connection, msg)):
        return
    if (alert := _validate(LOOK_SCHEMA, connection, msg)) is None:
        return
    if await manager.async_test(alert):
        connection.send_result(msg["id"])
    else:
        connection.send_error(msg["id"], "not_shown", "No satellite is available")


@websocket_command(
    {vol.Required("type"): f"{DOMAIN}/alerts/automation", vol.Required("alert_id"): str}
)
@require_admin
@async_response
async def handle_get_automation(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send an automation that does the same as an alert."""
    if manager := _get_manager(hass, connection, msg):
        alert = manager.alerts[msg["alert_id"]]
        connection.send_result(msg["id"], manager.get_automation(alert))


@websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/alerts/share",
        vol.Required("alert_id"): str,
        vol.Required("language"): str,
        vol.Required("name"): str,
        vol.Required("description"): str,
        vol.Required("author"): str,
        vol.Required("category"): str,
        # What to ask for each device, by its entity
        vol.Required("questions"): {str: str},
    }
)
@require_admin
@async_response
async def handle_share_alert(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send an alert as a file to share."""
    if not (manager := _get_manager(hass, connection, msg)):
        return
    try:
        alert = manager.alerts[msg["alert_id"]]
        content = create_entry(alert, msg, manager.get_picture(alert))
    except vol.Invalid as err:
        connection.send_error(msg["id"], "invalid_alert", str(err))
        return
    connection.send_result(
        msg["id"], {"name": content["name"], "text": write_file(content)}
    )
