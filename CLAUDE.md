# View Assist integration: instructions for AI assistants

View Assist is a HACS custom integration for Home Assistant (`custom_components/view_assist`, domain `view_assist`). It is not part of HA Core, but it targets the Core APIs (minimum version in `hacs.json`) and follows Core coding conventions. Read the surrounding code before changing anything, and match it.

## Principles

- Make the smallest change that solves the problem. Don't refactor, rename or reformat code you weren't asked to touch.
- Extend the existing pattern (manager, module, intent handler) instead of introducing a new one.
- Don't add dependencies to `manifest.json` unless the task requires it.
- Don't bump `version` in `manifest.json` or the JS module versions in `const.py` (`JSMODULES`) unless asked.
- Python 3.14 syntax is fine (`except A, B:` without parentheses, unquoted forward references).

## Architecture

| Area | Where | Notes |
| --- | --- | --- |
| Entry setup | `__init__.py` | One **master** entry (`VAType.MASTER_CONFIG`) starts `CoreManager`. Every other entry is a **device** and starts `DeviceManager`. |
| Core modules | `core/` | Master-entry singletons (`IntentsManager`, `Services`, `WebsocketManager`, `TimerManager` and so on). Listed in `LOAD_MODULES` in `core/__init__.py`. |
| Device modules | `devices/` | Per-device classes that extend `DeviceModule` (`devices/base.py`). Listed in `ALL_DEVICE_MODULES` or `VIEW_DEVICE_MODULES` in `devices/__init__.py`. |
| Intent handlers | `core/intent_handlers/` | One `viewassist_<name>.py` per intent. Discovered automatically. |
| Voice sentences | `core/custom_sentences/<lang>/` | One `view_assist_<name>.yaml` per intent. Copied or symlinked into the HA `custom_sentences` directory at runtime. |
| Assets | `assets/` | Dashboard, views, blueprints and plugin download and management. |
| Types | `typed.py` | `StrEnum`s, dataclasses and `VAConfigEntry`. |
| Constants | `const.py` | `DOMAIN`, `CONF_*`, defaults and other shared constants. |
| Shared helpers | `helpers.py` | Registry and config-entry lookups. Check here before writing a new helper. |
| Frontend | `js_modules/` | JS served by the integration. |
| Services | `services.yaml`, `core/services.py` | Every registered service needs a `services.yaml` entry. |
| Translations | `translations/` | `en.json` is the source. Keep other languages' keys in step when you add keys. |

Adding a core module, device module or intent handler: create the file and register it as described above. Don't wire it up some other way.

## Code conventions

- Every module starts with a docstring. Every public class and function has a docstring (imperative, one line).
- Each module has `_LOGGER = logging.getLogger(__name__)`. Use lazy `%s` logging, never f-strings in log calls. Use `debug` for routine flow.
- Use type annotations on new code. Use `@override` from `typing` when overriding a base method.
- Shared types and enums go in `typed.py`. Shared constants go in `const.py`. A constant used by only one module stays in that module. Don't import a constant from one handler or module into a sibling; move it to `const.py`.
- Use `StrEnum` for fixed sets of string values. Don't scatter magic strings.
- Imports from a parent package use relative imports followed by `# noqa: TID252`, as in the existing files (`from ...const import DOMAIN  # noqa: TID252`).
- Use HA helpers (`entity_registry`, `device_registry`, `dispatcher`, `intent`) rather than touching `hass.data` internals or private APIs.
- Use `async` for I/O. Blocking work (file access, `importlib` and so on) goes through `hass.async_add_executor_job`.
- Keep `try` blocks small and catch specific exceptions.
- Use direct key access (`data["key"]`) when the key is guaranteed. Use `.get()` only when the key is genuinely optional.
- Comments explain why, never what. Keep them to one short line, or omit them. Don't add section dividers or comments that describe how the code used to look.
- Don't leave debugging code, commented-out code or `print` calls behind.

## Intent handlers

Use `core/intent_handlers/viewassist_person_locate.py` and `core/custom_sentences/en/view_assist_person_locate.yaml` as the reference pair.

- Subclass `IntentOverrideHandler`. Set `intent_type` (`ViewAssist<Name>`) and a `description`. Define `slot_schema` as a `vol` schema.
- Return the response from `self.create_override_handler_response(intent_obj)`. It copies the intent's slots into the speech slots.
- Fail with `response.async_set_error(VAIntentResponseErrorCode.X)`. Add new codes to `VAIntentResponseErrorCode` in `intent_handlers/__init__.py` and handle them in the sentence YAML.
- Pass data to the display with `async_set_view_data`.
- Use `get_matched_targets` for entity, area or floor matching instead of calling `async_match_targets` yourself.
- To fall back to the built-in HA handler, set `response.call_original`.
- Speech text belongs in the sentence YAML `responses:` section, driven by `async_set_speech_slots`. Don't hardcode spoken text in Python.
- Intent type names must match between the handler, the YAML `intents:` key and the `responses:` key.
- `IntentsManager` registers handlers and overrides built-in intents of the same name. Don't register intents any other way.

## Config, runtime data and events

- Config entry data is `VAConfigEntry`. Runtime state goes in `entry.runtime_data` (`MasterConfigRuntimeData` or `DeviceRuntimeData` in `typed.py`). Don't invent parallel storage in `hass.data` for per-entry state.
- Device options fall back to the master entry's options. When you add an option, update `const.py` (the `CONF_*` key and `DEFAULT_VALUES`), `config_flow.py`, `data.py`, `typed.py` and `translations/en.json`. If existing entries need it, add a step to `migration.py`.
- Cross-module communication uses the dispatcher with `VAEvent` and `VAEventType`. Don't call into sibling modules directly.
- Unload everything you set up: use `entry.async_on_unload`, or `async_unload` and `async_unload_last` on modules.

## Services and security

- Add services in `core/services.py` and document them in `services.yaml` (fields, selectors, descriptions).
- Services that change configuration or have security implications must require an admin user. Register them with `async_register_admin_service`.
- Don't trust or log secrets. GitHub tokens and similar values must never appear in logs or responses.

## Verification

There is no committed test suite (the `testing/` directory is gitignored scratch space). Before finishing:

1. Check that the files compile and the integration imports cleanly: `python3 -m compileall custom_components/view_assist`.
2. Run `ruff check` and `ruff format --check` on the files you changed, if ruff is available.
3. Check that the changed YAML and JSON files parse.
4. If you added a service, a config option or a user-visible string, check that `services.yaml` and `translations/en.json` match.
5. State plainly what you could not verify, such as behaviour that needs a running Home Assistant instance.

## Git

- Use conventional-style commit subjects, as in the history: `added:`, `fix:`, `refactor:`.
- Don't amend, squash or rebase commits that have already been pushed.
- Don't include unrelated changes in a commit. Leave existing uncommitted work alone.
