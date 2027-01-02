import { createMirrorFrame } from "./mirror.js?v=1.0.32-rc22";
import { addAnimations, readCss, styleIcon } from "./status_icon.js?v=0.1.0";

// Used until a display has reported its size
const MIRROR_SIZE = { width: 1280, height: 800 };
const DOMAIN = "view_assist";
const NOT_READY_RETRIES = 30;
const NOT_READY_DELAY = 1000;
const ATTRACT_ITEMS = "attract_settings.items";
const ATTRACT_SPEAK = "attract_settings.speak";
const DASHBOARD_PATH = "/view-assist";
// Phrases to try, by the name of their text. A satellite without a display cannot show things
const VOICE_EXAMPLES = ["weather", "time", "timer", "list"];
const DISPLAY_EXAMPLES = [...VOICE_EXAMPLES, "cameras", "clock"];
// Read by view_assist.js, which then leaves out its notice about registering this browser
const DEVELOPER_KEY = "view_assist_developer";

const STYLES = `
  :host { display: block; min-height: 100vh; background: var(--primary-background-color); color: var(--primary-text-color); }
  header { display: flex; align-items: center; gap: 0.5em; padding: 0.4em 1em; position: sticky; top: 0; z-index: 2;
    background: var(--app-header-background-color, var(--primary-color)); color: var(--app-header-text-color, var(--text-primary-color)); }
  h1 { font-size: 1.25em; font-weight: 400; margin: 0.5em 0; }
  h2 { font-size: 1.25em; font-weight: 500; margin: 0; }
  .body { display: flex; align-items: flex-start; gap: 1em; padding: 1em; max-width: 75em; margin: 0 auto; box-sizing: border-box; }
  .card { background: var(--card-background-color); border: thin solid var(--divider-color); border-radius: var(--ha-card-border-radius, 0.75em); }
  nav { flex: 0 0 25%; padding: 0.5em; box-sizing: border-box; }
  main { flex: 1; min-width: 0; padding: 1em 1em 0; }
  button { font: inherit; color: inherit; background: none; border: 0; border-radius: 0.5em; padding: 0.6em 0.8em; cursor: pointer; }
  button:hover { background: var(--secondary-background-color); }
  button:focus-visible { outline: medium solid var(--primary-color); }
  button[aria-pressed="true"] { background: color-mix(in srgb, var(--primary-color) 18%, transparent); color: var(--primary-color); font-weight: 500; }
  nav button { display: flex; align-items: center; gap: 0.6em; width: 100%; text-align: left; }
  nav .group { padding: 0.8em 0.95em 0.2em; font-size: 0.8em; color: var(--secondary-text-color); }
  :host([narrow]) nav .group { flex-basis: 100%; }
  nav .offline { margin-left: auto; --mdc-icon-size: 1.2em; color: var(--error-color); }
  nav .offline + .dot { margin-left: 0; }
  .device-icon { flex: none; display: inline-flex; width: 1.5em; height: 1.5em; }
  .device-icon svg { width: 100%; height: 100%; }
  .state { display: flex; flex-wrap: wrap; align-items: center; gap: 0.2em 0.4em; font-size: 0.85em; color: var(--secondary-text-color); }
  .state ha-icon { flex: none; --mdc-icon-size: 1.3em; }
  .state.connected ha-icon { color: var(--success-color); }
  .state.disconnected ha-icon { color: var(--error-color); }
  .state button { padding: 0.2em 0.6em; color: var(--primary-color); }
  .state .failed { color: var(--error-color); }
  .preview .state, .speaker .state { justify-content: center; font-size: 1em; }
  .live { width: 100%; min-height: 0.1em; }
  .mockup > .state { margin: 0.6em 0; }
  .blank { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.4em; box-sizing: border-box; width: 100%;
    aspect-ratio: 1.8; border-radius: 0.75em; background: black; color: #9aa5ad; }
  .blank ha-icon { --mdc-icon-size: 2.6em; }
  .live.large .blank { max-width: 40em; margin: 0 auto; }
  .bezel .live { position: absolute; inset: 0.6em; width: auto; }
  .bezel .live .blank { height: 100%; aspect-ratio: auto; border-radius: 0.4em; }
  .bezel .live .mirror-box { inset: 0; }
  .bezel .live .waiting { inset: 0; }
  .figure { position: relative; display: flex; justify-content: center; width: 100%; }
  .bezel .figure { position: absolute; inset: 0; }
  .figure.offline svg { opacity: 0.35; }
  .figure > ha-icon { position: absolute; bottom: 8%; left: 50%; transform: translateX(1.2em); --mdc-icon-size: 1.8em; padding: 0.3em; border-radius: 50%;
    background: var(--card-background-color); color: var(--error-color); }
  .about.mockup h4 { margin: 1.2em 0 0; font-size: 1em; font-weight: 500; color: var(--secondary-text-color); }
  .dot { margin-left: auto; width: 0.5em; height: 0.5em; border-radius: 50%; background: var(--primary-color); }
  .tabs { display: flex; flex-wrap: wrap; gap: 0.2em; margin: 0.6em 0; }
  .row { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr) minmax(0, 3fr); gap: 0.4em 1em; align-items: center;
    padding: 0.8em 0; border-top: thin solid var(--divider-color); }
  .hint { font-size: 0.85em; color: var(--secondary-text-color); }
  .source { display: flex; align-items: center; justify-content: flex-end; gap: 0.2em; }
  .badge { font-size: 0.8em; white-space: nowrap; padding: 0.2em 0.6em; border-radius: 1em; background: var(--secondary-background-color); color: var(--secondary-text-color); }
  .badge.done { background: color-mix(in srgb, var(--success-color) 18%, transparent); color: var(--success-color); }
  .plugin-open .hint { overflow-wrap: anywhere; }
  .requires { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3em 0.6em; margin-top: 0.4em; }
  .badge.key { background: color-mix(in srgb, var(--warning-color) 22%, transparent); color: var(--primary-text-color); }
  .badge ha-icon { --mdc-icon-size: 1.2em; vertical-align: text-bottom; margin-right: 0.3em; }
  .badge.own { background: color-mix(in srgb, var(--primary-color) 18%, transparent); color: var(--primary-color); }
  .error { color: var(--error-color); font-size: 0.85em; }
  .error:empty { display: none; }
  .tests { margin-top: 0.8em; }
  .tests label { display: flex; align-items: center; gap: 0.6em; margin: 0.4em 0; }
  .tests select { flex: 1; min-width: 0; font: inherit; color: inherit; padding: 0.4em; border-radius: 0.5em;
    border: thin solid var(--divider-color); background: var(--secondary-background-color); }
  .tests button { display: flex; align-items: center; gap: 0.6em; width: 100%; padding: 0.3em 0.4em; text-align: left; overflow-wrap: anywhere; }
  .tests button ha-icon { flex: none; color: var(--primary-color); }
  .preview { display: flex; flex-direction: column; align-items: center; gap: 0.6em; padding: 0.6em 0 1em; }
  .preview svg { width: 40%; max-width: 40vh; }
  .preview .mirror-box { width: 100%; }
  footer { display: flex; align-items: center; justify-content: flex-end; gap: 0.6em; padding: 0.8em 0; position: sticky; bottom: 0;
    background: var(--card-background-color); border-top: thin solid var(--divider-color); }
  footer .status { flex: 1; color: var(--secondary-text-color); }
  footer .status.failed { color: var(--error-color); }
  button.primary { background: var(--primary-color); color: var(--text-primary-color); }
  button:disabled { opacity: 0.5; cursor: default; }
  .notice { padding: 2em; text-align: center; }
  .mirror-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6em; margin: 0.8em 0; padding: 0.6em 1em; border-radius: 0.5em;
    background: color-mix(in srgb, var(--primary-color) 14%, transparent); }
  .mirror-bar > span { flex: 1; }
  .command { margin-top: 1.6em; }
  .command .examples { display: flex; flex-wrap: wrap; gap: 0.5em; margin: 0.8em 0; }
  .command .examples button { border-radius: 1.4em; }
  .command .reply { min-height: 1.4em; margin: 0.8em 0 0; font-size: 1.2em; line-height: 1.4; overflow-wrap: anywhere; }
  .command .reply.failed { color: var(--error-color); }
  .speaker { box-sizing: border-box; padding: 1em; text-align: center; }
  .speaker svg { width: 30%; max-width: 30vh; }
  .mirror-screen { position: relative; overflow: hidden; margin: 0 auto; border-radius: 0.75em; background: black; }
  .mirror-screen.lost { visibility: hidden; }
  .mirror-screen iframe { position: absolute; top: 0; left: 0; border: 0; transform-origin: 0 0; pointer-events: none; }
  .separator { border-top: medium solid var(--divider-color); margin: 0.8em 0.4em 0.4em; padding: 0.8em 0.4em 0; font-size: 0.85em; color: var(--secondary-text-color); }
  :host([narrow]) .separator { flex-basis: 100%; }
  main.welcome { padding: 0; overflow: hidden; }
  .hero { padding: 2.4em 1.5em; text-align: center; color: white; background: radial-gradient(ellipse at 50% 40%, #13506f, #0b1319 75%); }
  .hero svg { display: block; width: 11em; max-width: 50%; margin: 0 auto 1.4em; }
  .hero h2 { max-width: 21ch; margin: 0 auto; font-size: 2.2em; font-weight: 500; line-height: 1.1; text-wrap: balance; }
  .hero p { max-width: 38em; margin: 0.8em auto 0; font-size: 1.1em; line-height: 1.5; color: #c3d1db; }
  .about { padding: 1.5em; line-height: 1.5; }
  .about.mockup h3 { margin: 0; font-size: 1.3em; }
  .devices { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 15em), 1fr)); gap: 1.6em 1.4em; margin: 1em 0 2em; }
  .device { min-width: 0; }
  .bezel { position: relative; display: flex; align-items: center; justify-content: center; box-sizing: border-box; aspect-ratio: 1.8; padding: 3.2%; border-radius: 0.9em; background: #22262b;
    box-shadow: inset 0 0.1em 0 #555; }
  .bezel.voice { background: var(--secondary-background-color); box-shadow: none; }
  .bezel svg { position: absolute; inset: 12% 0; width: 100%; height: 76%; }
  .bezel .mirror-box { position: absolute; inset: 0.6em; display: flex; align-items: center; }
  .bezel .mirror-screen { border-radius: 0.4em; }
  .bezel .waiting { position: absolute; inset: 0.6em; border-radius: 0.4em; background: black; }
  .bezel .cover { position: absolute; inset: 0; width: 100%; border-radius: inherit; }
  .bezel .cover:hover { background: none; box-shadow: 0 0 0 0.2em var(--primary-color); }
  .device .line { margin: 0.5em 0 0; }
  .device .name { font-size: 1.1em; font-weight: 500; overflow-wrap: anywhere; }
  .setup-types { display: grid; gap: 0.6em; margin: 0.8em 0; }
  .setup-types button { display: flex; align-items: center; gap: 1em; padding: 1em; text-align: left; border: thin solid var(--divider-color); }
  .setup .setup-types button.recommended { border-color: var(--primary-color); }
  .setup-types ha-icon { flex: none; --mdc-icon-size: 2em; }
  .setup h2:focus, .setup h3:focus { outline: none; }
  .setup .progress { display: flex; gap: 0.4em; margin-bottom: 0.8em; }
  .setup .progress i { flex: 1; height: 0.3em; border-radius: 0.15em; background: var(--divider-color); }
  .setup .progress i.on { background: var(--primary-color); }
  .setup .intro { margin-bottom: 1em; }
  .setup h2 + div, .setup h3 + div { margin-top: 0.8em; }
  .setup .check.done > ha-icon { color: var(--success-color); }
  .setup .check.problem > ha-icon { color: var(--warning-color); }
  .setup .check > a { flex: none; }
  .setup a { color: var(--primary-color); }
  .setup details a { display: inline-block; padding-bottom: 0.8em; }
  .setup details p { margin: 0 0 0.6em; }
  .setup li { margin: 0.6em 0; line-height: 1.5; }
  .setup .address { display: flex; flex-wrap: wrap; align-items: center; gap: 1em; margin: 1em 0; }
  .setup .address .code { flex: 1 1 14em; padding: 0.8em; border-radius: 0.5em; background: var(--secondary-background-color); font-size: 1.2em; }
  .setup .scan { text-align: center; }
  /* Dark on light in every theme, as not every camera reads the reverse */
  .setup .scan ha-selector { display: block; padding: 0.6em; border-radius: 0.5em; background: white;
    --rgb-primary-text-color: 0, 0, 0; --rgb-card-background-color: 255, 255, 255; --primary-text-color: #000000; --card-background-color: #ffffff; }
  .setup .field input { max-width: 26em; }
  .setup .field ha-selector { display: block; max-width: 26em; }
  .remove { max-width: 32em; text-align: center; }
  .remove .primary { margin-left: 0.6em; }
  .remove > div + div { margin-top: 0.6em; }
  .remove .failed { color: var(--error-color); }
  .device .link, .preview .link { padding: 0.3em 0.5em; color: var(--primary-color); }
  .about .columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15em), 1fr)); gap: 1.6em; padding: 1.4em 0; border-top: thin solid var(--divider-color); }
  .about .columns p { margin: 0.4em 0 1em; color: var(--secondary-text-color); }
  .about .links { display: flex; flex-wrap: wrap; gap: 0.6em; }
  .mockup { padding-bottom: 1em; }
  .mockup .title { display: flex; align-items: center; gap: 0.6em; margin-bottom: 0.4em; }
  .mockup .title h2 { flex: 1; }
  .mockup .intro { color: var(--secondary-text-color); margin: 0.4em 0; }
  .mockup .warning { padding: 0.8em 1em; margin: 0.8em 0; border-radius: 0.5em; background: color-mix(in srgb, var(--warning-color, orange) 18%, transparent); }
  .mockup .item { display: flex; align-items: center; gap: 0.6em 1em; padding: 0.8em 0; border-top: thin solid var(--divider-color); }
  .mockup .item > * { flex: 1; min-width: 0; }
  .mockup .item > button, .mockup .item > ha-icon, .mockup .item > .fixed { flex: none; }
  .mockup .item.off > .grow, .mockup .item.off > .plugin-open, .mockup .item.off .hint { color: var(--disabled-text-color, gray); }
  .mockup .handle { cursor: grab; color: var(--secondary-text-color); }
  .mockup button.outlined { border: thin solid var(--divider-color); }
  .mockup button.switch { width: 2.8em; height: 1.6em; padding: 0; border-radius: 1em; background: var(--disabled-text-color, gray); position: relative; }
  .mockup button.switch::after { content: ""; position: absolute; top: 0.2em; left: 0.2em; width: 1.2em; height: 1.2em; border-radius: 50%; background: white; transition: left 0.15s; }
  .mockup button.switch[aria-checked="true"] { background: var(--primary-color); }
  .mockup button.switch[aria-checked="true"]::after { left: 1.4em; }
  .mockup input, .mockup select, .mockup textarea { width: 100%; box-sizing: border-box; font: inherit; color: inherit; padding: 0.6em;
    background: var(--secondary-background-color); border: thin solid var(--divider-color); border-radius: 0.5em; }
  .mockup option { background: var(--card-background-color); }
  .mockup h3 { font-size: 1em; font-weight: 500; margin: 1.2em 0 0.6em; }
  .mockup .item.wide { display: block; }
  .mockup .item.wide textarea { margin-top: 0.6em; }
  .mockup .item.wide textarea, .mockup .code, .mockup pre { font-family: var(--ha-font-family-code, monospace); font-size: 0.85em; line-height: 1.6; }
  .mockup .code { overflow-wrap: anywhere; }
  .mockup details { border-top: thin solid var(--divider-color); }
  .mockup .icon-preview { display: flex; align-items: center; justify-content: flex-end; gap: 0.5em; height: 5.5em; padding: 0 1.2em; margin: 0.6em 0; border-radius: 0.75em;
    background: linear-gradient(120deg, #0b5563, #1b2735); color: white; position: sticky; top: 4em; z-index: 1; }
  .mockup .icon-preview ha-icon, .mockup .item > ha-icon.look { --mdc-icon-size: var(--va-header-icon-size); display: flex; align-items: center; justify-content: center; flex: none; line-height: 0; }
  .mockup .icon-preview ha-icon { --va-header-icon-size: 56px; }
  .mockup .item > ha-icon.look { --va-header-icon-size: 28px; }
  .mockup summary { padding: 0.8em 0; cursor: pointer; }
  .mockup pre { margin: 0 0 0.8em; padding: 0.8em; border-radius: 0.5em; background: var(--secondary-background-color); white-space: pre-wrap; overflow-wrap: anywhere; }
  .mockup .plugin-screen { width: 100%; max-width: 30em; aspect-ratio: 2 / 1; margin: 0 auto 0.6em; overflow: hidden; border-radius: 0.75em; background: #0b5563; }
  /* Keeps a question clear of the footer when it is scrolled into view */
  .mockup .plugin-question { scroll-margin-bottom: 6em; }
  .mockup .plugin-screen.stale { opacity: 0.5; }
  .mockup .plugin-screen iframe { width: 960px; height: 480px; border: 0; transform-origin: 0 0; pointer-events: none; }
  .mockup .line.try { justify-content: center; margin: 0.6em 0 1em; }
  .mockup .try label { display: flex; align-items: center; gap: 0.6em; white-space: nowrap; }
  .mockup footer { flex-wrap: wrap; margin-bottom: -1em; }
  .mockup .editor { padding: 1em; margin: 0.8em 0; border: thin solid var(--divider-color); border-radius: 0.75em; }
  .mockup .editor > label:has(> select) { display: block; margin-bottom: 0.6em; }
  .mockup .types { display: flex; flex-wrap: wrap; align-items: center; gap: 0.2em; margin: 1em 0 0.6em; }
  .mockup .types > span { flex: 1; }
  .mockup .item > .line { margin: 0; }
  .mockup .line > .fixed { flex: none; }
  .mockup .line.end { justify-content: flex-end; margin: 0; }
  .mockup .line > .grow, .mockup .line > .suggest { flex: 1 1 0; min-width: 0; }
  .mockup input[type="color"] { height: 2.8em; padding: 0.3em; cursor: pointer; }
  .mockup .line > input, .mockup .line > select { flex: 1 1 0; width: auto; min-width: 0; }
  .mockup .editor > .item:first-child { border-top: 0; }
  .mockup .editor .item > .grow ~ * { flex: none; }
  .mockup .pairs { margin: 0.6em 0; }
  .mockup .stack { display: grid; gap: 0.6em; padding: 0 0 1em; }
  .mockup .stack > button { justify-self: start; }
  .mockup .item.stacked { display: block; }
  .mockup .item.stacked > * + * { margin-top: 0.6em; }
  .mockup .needs a { color: var(--primary-color); margin-right: 1em; }
  .mockup .needs .hint a { margin: 0; }
  .mockup .plugin-open { display: flex; align-items: center; gap: 1em; padding: 0; text-align: left; }
  .mockup .item > .plugin-open { flex: 1; }
  .mockup .plugin-open .hint { display: block; }
  .mockup .plugin-open .requires .hint { display: inline; }
  .mockup .plugin-thumb, .mockup .plugin-shot { flex: none; display: flex; align-items: center; justify-content: center; aspect-ratio: 2 / 1; overflow: hidden;
    border-radius: 0.5em; background: var(--secondary-background-color); color: var(--secondary-text-color); }
  .mockup .plugin-thumb { width: 8em; }
  .mockup .item.off .plugin-thumb { opacity: 0.5; }
  @media (max-width: 600px) {
    .mockup .item:has(> .plugin-open) { flex-wrap: wrap; justify-content: flex-end; }
    .mockup .item > .plugin-open { flex-basis: 100%; }
    .mockup .plugin-thumb { width: 6em; }
  }
  .mockup .plugin-shot { width: 26em; max-width: 100%; }
  .mockup .plugin-thumb img, .mockup .plugin-shot img { width: 100%; height: 100%; object-fit: cover; }
  .mockup .plugin-thumb.page, .mockup .plugin-shot.page { position: relative; }
  .mockup .plugin-thumb iframe, .mockup .plugin-shot iframe { position: absolute; top: 0; left: 0; width: 960px; height: 480px; border: 0; transform-origin: 0 0; pointer-events: none; }
  .mockup .plugin-about { display: flex; flex-wrap: wrap; gap: 1em 1.2em; margin: 0.6em 0; }
  .mockup .plugin-about > .grow { flex: 1 1 14em; min-width: 0; }
  .mockup .chips { display: flex; flex-wrap: wrap; gap: 0.5em; margin: 0.4em 0 0.8em; }
  .mockup .chips button { border-radius: 1.4em; padding: 0.4em 0.9em; }
  .mockup .chips button[aria-pressed="true"] { border-color: var(--primary-color); }
  .mockup .label { display: block; margin: 0.8em 0 0.3em; font-size: 0.85em; color: var(--secondary-text-color); }
  .mockup .field { display: block; margin: 0.6em 0; }
  .mockup button.link { padding: 0.4em 0; color: var(--primary-color); }
  .mockup .or { margin: 0.6em 0; color: var(--secondary-text-color); }
  .mockup .toggle { margin: 1em 0 0; }
  /* Keeps the title clear of the header when an alert is opened */
  .mockup.alerts { scroll-margin-top: 6em; }
  .mockup .alert-file { max-height: 20em; overflow: auto; margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .mockup .alert-space { container-type: inline-size; margin-bottom: 1em; }
  .mockup .alert-grid { display: grid; gap: 1em; align-items: start; }
  @container (min-width: 30em) {
    .mockup .alert-grid { grid-template: auto 1fr / repeat(2, minmax(0, 1fr)); }
    .mockup .alert-grid .editor:first-child { grid-row: span 2; }
  }
  @container (min-width: 48em) {
    .mockup .alert-grid { grid-template: auto / repeat(3, minmax(0, 1fr)); }
    .mockup .alert-grid .editor:first-child { grid-row: auto; }
  }
  .mockup .alert-grid .editor { margin: 0; min-width: 0; }
  .mockup .alert-grid h3 { margin: 0 0 0.2em; }
  .mockup .alert-setup { display: grid; gap: 1em; margin: 0.8em 0 1em; }
  .mockup .alert-setup .editor { margin: 0; min-width: 0; }
  .mockup .alert-setup h3 { margin: 0 0 0.2em; }
  .mockup .alert-about { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6em 1.4em; }
  .mockup .alert-about > .alert-screen { flex: 1 1 14em; max-width: 24em; }
  .mockup .alert-about > .grow { flex: 1 1 14em; min-width: 0; }
  .mockup .alert-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15em), 1fr)); gap: 0 1.4em; align-items: start; }
  /* The name lines up with the pickers of Home Assistant beside it */
  .mockup .alert-fields label.field > .label { margin: 0 0 0.6em; font-size: 1em; color: inherit; }
  .mockup .alert-fields label.field > :is(input, select) { height: 56px; }
  /* Some pickers have their label inside, so the controls line up at the bottom */
  .mockup .alert-fields.even { align-items: end; }
  .mockup .alert-after { display: flex; align-items: end; gap: 0.5em; }
  .mockup .alert-after > * { flex: 1; min-width: 0; margin: 0; }
  .mockup .alert-after select { height: 56px; }
  .mockup .alert-pick { display: block; position: relative; }
  .mockup .alert-pick select { height: 56px; padding-left: 3.4em; }
  .mockup .alert-pick ha-icon { --va-header-icon-size: 28px; --mdc-icon-size: 28px; position: absolute; left: 0.8em; top: calc(50% - 14px); display: flex;
    align-items: center; justify-content: center; line-height: 0; pointer-events: none; }
  .mockup .alert-screen { container-type: inline-size; aspect-ratio: 2 / 1; margin: 0.6em 0; overflow: hidden; border-radius: 0.75em; color: white; }
  .mockup .plugin-thumb.alert-screen { margin: 0; border-radius: 0.5em; color: white; }
  .alert-screen .scene { position: relative; width: 100%; height: 100%; font-size: 5cqw; line-height: 1.3; text-align: left; background: linear-gradient(#d68a4e, #7c5063 60%, #35304a); }
  .alert-screen .time { position: absolute; top: 3cqw; left: 4cqw; font-size: 1.6em; line-height: 1; }
  .alert-screen .idle .time { top: 0; left: 0; display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; font-size: 4em; }
  .alert-screen .box { position: absolute; inset: 16cqw 5cqw 6cqw; display: flex; align-items: center; gap: 4cqw; padding: 0 5cqw; border-radius: 2cqw; background: rgba(0, 0, 0, 0.7); overflow: hidden; }
  .alert-screen .box ha-icon { flex: none; --mdc-icon-size: 16cqw; }
  .alert-screen .box b { font-size: 1.5em; font-weight: 600; }
  .alert-screen .camera { position: absolute; inset: 11cqw 18cqw 4cqw; display: flex; align-items: center; justify-content: center; border-radius: 2cqw; background: linear-gradient(#7d9db5 45%, #6d7355 45%); }
  .alert-screen .camera ha-icon { --mdc-icon-size: 14cqw; }
  .alert-screen .small { position: absolute; top: 2cqw; right: 3cqw; line-height: 1; }
  .alert-screen .small ha-icon { --va-header-icon-size: 8cqw; --mdc-icon-size: 8cqw; display: flex; align-items: center; justify-content: center; }
  .mockup [hidden] { display: none; }
  .mockup .line { display: flex; align-items: center; gap: 0.4em; margin-bottom: 0.4em; }
  .mockup .actions { display: flex; justify-content: flex-end; gap: 0.6em; margin-top: 1em; }
  :host([narrow]) .body { flex-direction: column; padding: 0.5em; }
  :host([narrow]) nav { display: flex; flex-wrap: wrap; width: 100%; flex: none; }
  :host([narrow]) nav button { width: auto; }
  :host([narrow]) main { width: 100%; box-sizing: border-box; }
  :host([narrow]) .row { grid-template-columns: minmax(0, 1fr) auto; }
  :host([narrow]) .row .control { grid-column: 1 / -1; grid-row: 2; }
`;

// A drawing of the Home Assistant Voice Preview Edition, for satellites without a display
const VOICE_DEVICE = `
  <svg viewBox="0 0 200 200" aria-hidden="true">
    <rect x="20" y="20" width="160" height="160" rx="34" fill="#f4f4f2" stroke="#c9c9c5" stroke-width="2"/>
    <circle cx="100" cy="100" r="58" fill="none" stroke="#18bcf2" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 29.4"/>
    <circle cx="100" cy="100" r="47" fill="#e9e9e6" stroke="#c9c9c5" stroke-width="2"/>
    <circle cx="100" cy="100" r="27" fill="#fbfbfa" stroke="#d4d4d0" stroke-width="2"/>
    <circle cx="86" cy="34" r="2" fill="#8d8d89"/>
    <circle cx="114" cy="34" r="2" fill="#8d8d89"/>
  </svg>`;

// A drawing of an Echo Dot from above
const ECHO_DOT_DEVICE = `
  <svg viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="84" fill="#1d1f22" stroke="#4a4e53" stroke-width="2"/>
    <circle cx="100" cy="100" r="74" fill="none" stroke="#18bcf2" stroke-width="6"/>
    <circle cx="100" cy="100" r="69" fill="#2c2f33"/>
    <g fill="none" stroke="#b9bec3" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M100 47v18M91 56h18M91 144h18"/>
      <circle cx="56" cy="100" r="9"/>
      <path d="M50 106l12-12"/>
    </g>
    <circle cx="144" cy="100" r="6" fill="#b9bec3"/>
    <g fill="#0f1012">
      <circle cx="100" cy="100" r="2.5"/>
      <circle cx="122" cy="78" r="2.5"/><circle cx="78" cy="78" r="2.5"/>
      <circle cx="122" cy="122" r="2.5"/><circle cx="78" cy="122" r="2.5"/>
    </g>
  </svg>`;

// Material Design has no icons that look like these
const VOICE_DEVICE_ICON = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="4.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>
  </svg>`;
const ECHO_DOT_ICON = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <circle cx="12" cy="12" r="9"/>
    <g fill="currentColor" stroke="none"><circle cx="12" cy="7.5" r="1.2"/><circle cx="12" cy="16.5" r="1.2"/><circle cx="7.5" cy="12" r="1.2"/><circle cx="16.5" cy="12" r="1.2"/></g>
  </svg>`;

// What a voice-only satellite looks like, by its device style
const VOICE_STYLES = {
  voice_pe: { drawing: VOICE_DEVICE, icon: VOICE_DEVICE_ICON },
  echo_dot: { drawing: ECHO_DOT_DEVICE, icon: ECHO_DOT_ICON },
};
const DEVICE_STYLE = "core.device_style";

const STATUS_INTERVAL = 5000;
const STATUS_ICONS = {
  connected: "mdi:check-circle-outline",
  screen_off: "mdi:monitor-off",
  no_view: "mdi:application-outline",
  disconnected: "mdi:wifi-off",
};

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const isEmpty = (value) =>
  value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length);

// The choose selector wraps its value with the name of the active choice
const unwrap = (value) =>
  value && typeof value === "object" && "active_choice" in value ? value[value.active_choice] : value;

// The place for a question about leaving: at the top, so it is seen before the page is long
function createLeavePlace(page) {
  page.querySelector(":scope > .leave-question")?.remove();
  const place = create("div", "leave-question");
  page.prepend(place);
  return place;
}

function create(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createIcon(name) {
  const icon = create("ha-icon");
  icon.icon = name;
  return icon;
}

// A text in which web addresses can be opened, such as where to get an API key
function createLinkedText(className, text) {
  const box = create("div", className);
  box.append(...text.split(/(https:\/\/[^\s<>"()]+[^\s<>"().,;:])/).map((part, index) => {
    if (index % 2 === 0) return part;
    const link = create("a", "", part);
    link.href = part;
    link.target = "_blank";
    link.rel = "noreferrer";
    return link;
  }));
  return box;
}

function navigate(path) {
  history.pushState(null, "", path);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
}

// Home Assistant only loads its form controls with the pages that use them
async function loadSelectors() {
  if (customElements.get("ha-selector")) return;
  await customElements.whenDefined("partial-panel-resolver");
  const resolver = document.createElement("partial-panel-resolver");
  const routes = resolver._getRoutes
    ? resolver._getRoutes([{ component_name: "config", url_path: "a" }])
    : (resolver.getRoutes([{ component_name: "config", url_path: "a" }]));
  await routes?.routes?.a?.load?.();
  await customElements.whenDefined("ha-panel-config");
  const config = document.createElement("ha-panel-config");
  await config.routerOptions?.routes?.automation?.load?.();
  await customElements.whenDefined("ha-config-automation");
  const automation = document.createElement("ha-config-automation");
  await automation.routerOptions?.routes?.edit?.load?.();
  await customElements.whenDefined("ha-selector");
}

const LOGO = `<svg viewBox="145 698 1711 656" fill="white" aria-hidden="true">
  <path d="M1806.14,765.82c-37.77-42.13-92.97-66.82-151.81-66.82h-435.81c-61.01,0-115.49,25.42-149.63,69.73-8.72,10.9-15.98,22.52-21.79,35.59-30.51-6.54-62.47-6.54-93.7,0-5.81-13.07-13.07-24.7-21.06-35.59-34.86-44.31-89.34-69.73-149.63-69.73h-435.81c-58.83,0-114.04,24.7-151.81,66.82-37.77,42.13-55.2,100.24-47.21,161.97l36.32,217.18c14.53,116.21,117.67,207.73,235.33,207.73h217.9c113.31,0,222.99-85.71,249.14-191.03l66.82-201.92c27.6-20.34,66.1-20.34,93.7,0l65.37,196.84c27.6,109.68,138.01,196.11,251.31,196.11h217.9c116.94,0,220.81-91.52,234.61-204.83l37.04-222.99c7.26-58.83-10.17-116.94-47.21-159.07ZM823.4,890.03l-76.99,231.7c-10.17,45.03-62.47,85.71-108.95,85.71h-217.9c-43.58,0-85.71-36.32-91.52-83.53l-36.32-217.18c-2.18-17.43,2.18-33.41,12.35-44.31,10.17-11.62,25.42-18.16,42.85-18.16h435.81c15.98,0,28.33,5.08,36.32,13.8,5.08,8.72,7.26,22.52,4.36,31.96ZM1709.54,903.83l-37.04,222.99c-5.08,44.31-47.94,80.62-90.79,80.62l-82.7.56h-10c-48.19,59.38-58.53,71.65-58.53,71.65-5.26,6.04-8.42,9.61-10.96,12.44-3.3,3.67-3.77,4.14-6.83,7.52-13.59,15.01-16.61,19.5-22.68,20.4-1.28.19-4.16.58-7-1-3.08-1.71-4.33-4.74-4.74-5.93,0,0-.18-7.47-.26-9.07l2-96c-46.49,0-114.98-41.24-128.06-91.35l-73.36-221.53c-3.63-14.53-2.18-28.33,3.63-37.04,7.99-8.72,20.34-13.8,36.32-13.8h435.81c17.43,0,32.69,6.54,42.85,18.16,10.17,10.9,14.53,26.87,12.35,41.4Z"/>
  <rect x="1331.75" y="979.41" width="55.9" height="59.26"/><rect x="1443.55" y="979.41" width="55.9" height="59.26"/><rect x="1555.35" y="979.41" width="55.9" height="59.26"/>
</svg>`;

// The types a variable can have. Only the value is stored, so its type is worked out from it
const VARIABLE_TYPES = {
  text: { selector: { text: {} }, empty: "" },
  switch: { selector: { boolean: {} }, empty: false },
  entity: { selector: { entity: {} }, empty: "" },
  list: { selector: { text: { multiple: true } }, empty: [] },
  pairs: { selector: { object: {} }, empty: {} },
};

function getVariableType(value, states) {
  if (typeof value === "boolean") return "switch";
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) return "list";
  if (value && typeof value === "object") return "pairs";
  return states[value] ? "entity" : "text";
}

const toVariableKey = (name) => name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "");

function createSwitch(label, on, onChange) {
  const button = create("button", "switch");
  button.setAttribute("role", "switch");
  button.setAttribute("aria-label", label);
  button.setAttribute("aria-checked", on);
  button.addEventListener("click", () => {
    const checked = button.getAttribute("aria-checked") !== "true";
    button.setAttribute("aria-checked", checked);
    onChange(checked);
  });
  return button;
}

function createIconButton(icon, label, onClick) {
  const button = create("button");
  button.title = label;
  button.setAttribute("aria-label", label);
  button.append(createIcon(icon));
  button.addEventListener("click", onClick);
  return button;
}

// The preview is drawn at the size of a small display, then scaled to fit
const PREVIEW_WIDTH = 960;
const PREVIEW_DELAY = 700;
const createPreviewPage = (html, { show_header: hasHeader, full_screen: isFull }, pictures = "https: data:") => `<!DOCTYPE html>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${pictures}; style-src 'unsafe-inline'">
<style>
  body { margin: 0; height: 100vh; box-sizing: border-box; padding: ${isFull ? 0 : hasHeader ? "110px 40px 20px" : "12px"}; display: flex; flex-direction: column;
    justify-content: center; background: #0b5563; color: white; font-family: Roboto, sans-serif; }
  header { position: absolute; z-index: 1; top: 20px; left: 20px; font-size: 56px; font-weight: 500; }
  main { ${isFull ? "" : "padding: 16px; border-radius: 16px; background: rgb(28 28 28 / 90%); "}overflow: hidden; }
</style>
${hasHeader ? "<header>12:00</header>" : ""}<main>${html}</main>`;

// Draws a preview page in a box of any size. A plugin's HTML cannot run scripts in it
function createPreviewFrame(box) {
  const frame = create("iframe");
  frame.setAttribute("sandbox", "");
  new ResizeObserver(([{ contentRect }], observer) => {
    if (!frame.isConnected) observer.disconnect();
    frame.style.transform = `scale(${contentRect.width / PREVIEW_WIDTH})`;
  }).observe(box);
  return frame;
}

// A saved picture is a new one if one of these changed
const LOOK_KEYS = ["template", "layout", "show_header", "full_screen", "credit"];
const getLook = ({ content }) => [LOOK_KEYS.map((key) => content[key]), Object.values(content.voice).map(({ credit }) => credit)];

// Where the data comes from, as it starts when that is turned on
const NEW_CREDIT = { enabled: false, show: "logo", logo: "", corner: "bottom_right", size: "medium", color: "#ffffff", behind: "dark" };
const CREDIT_CHOICES = {
  show: ["logo", "text", "both"],
  corner: ["top_left", "top_right", "bottom_left", "bottom_right"],
  size: ["small", "medium", "large"],
  behind: ["none", "light", "dark"],
};
// Text that can be read on each of them
const getCreditColor = (behind) => (behind === "light" ? "#1a1a1a" : "#ffffff");

const toProjectName = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

// What the New plugin form finds in a website's data, and the template it writes with it.
// A path is a list of keys, list positions, and { name, value } to find an entry by its name
const LONG_TEXT = 45;
const SPOKEN_NAMES = 5;
const NAME_KEYS = ["name", "title", "displayName", "label"];
const PICTURE_URL = /^https:\/\/\S+$/;
const PICTURE_FILE = /\.(png|jpe?g|gif|svg|webp|avif)([?#]|$)/i;
const PICTURE_KEY = /^((primary|main|featured|lead|cover|hero)_?)?(img|images?|pictures?|photos?|logos?|icons?|thumb(nail)?s?|poster|avatar)(_?url)?$|^url_?to_?image$/i;
// These would give Jinja a function instead of the website's value
const PYTHON_NAMES = ["items", "keys", "values", "get", "pop", "copy", "clear", "update", "setdefault", "popitem", "fromkeys"];
// The fields that most likely belong in each place, best first
const FIELD_GUESSES = {
  picture: [/(^|\.)picture$/, /./],
  caption: [/^(alt|caption)$/, /title$/i, /^(summary|description|text)$/],
  heading: [/(^|\.)(title|headline|name)$/i, /name$/i, /year$/i, /./],
  body: [/(^|\.)(text|extract|summary|description|content|body|alt)$/i],
  text: [/(^|\.)(title|headline|displayName)$/, /(^|\.)nickname$/, /(^|\.)(text|name|summary)$/, /./],
  end: [/record/i, /score/i, /price/i, /(^|\.)(value|year)$/i],
};

const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

function getStep(value, step) {
  if (isObject(step)) return Array.isArray(value) ? value.find((entry) => entry?.[step.name] === step.value) : undefined;
  return value?.[step];
}

const getValue = (value, path) => path.reduce(getStep, value);

function findName(entries, entry) {
  const name = NAME_KEYS.find((key) => typeof entry[key] === "string" && !/[&<>"'\\{}]/.test(entry[key]));
  const isOnly = name && entries.filter((other) => other?.[name] === entry[name]).length === 1;
  return isOnly ? { name, value: entry[name] } : undefined;
}

// Every list with something to show, wherever it is
function findLists(value, path = [], names = []) {
  if (path.length > 6) return [];
  if (Array.isArray(value)) {
    const lists = [];
    if (value.some((entry) => isObject(entry) || typeof entry === "string")) {
      lists.push({ path, label: `${names.join(" › ") || "data"} (${value.length})`, count: value.length });
    }
    // A short list may hold longer ones, such as one for each poll
    if (value.length <= 10) {
      value.forEach((entry, index) => {
        if (!isObject(entry)) return;
        const step = findName(value, entry) ?? index;
        const inner = findLists(entry, [...path, step], [...names.slice(0, -1), isObject(step) ? step.value : `${names.at(-1) ?? "data"} ${index + 1}`]);
        lists.push(...inner);
      });
    }
    return lists;
  }
  if (!isObject(value)) return [];
  return Object.entries(value).flatMap(([key, inner]) => findLists(inner, [...path, key], [...names, key]));
}

// Every text, number and picture in one entry, with an example of each
function findFields(entries, withLists = true) {
  const fields = new Map();
  const add = (value, path) => {
    if (Array.isArray(value)) {
      if (withLists && value.length && path.length < 6) add(value[0], [...path, 0]);
    } else if (isObject(value)) {
      if (path.length < 6) Object.entries(value).forEach(([key, inner]) => !key.includes(".") && add(inner, [...path, key]));
    } else if ((typeof value === "string" && value.trim()) || typeof value === "number") {
      const id = path.join(".");
      if (fields.has(id)) return;
      const isPicture = PICTURE_URL.test(value) && (PICTURE_FILE.test(value) || path.some((key) => PICTURE_KEY.test(key)));
      fields.set(id, { id, path, sample: String(value).trim(), isPicture });
    }
  };
  entries.slice(0, 20).forEach((entry) => add(entry, []));
  fields.forEach((field) => {
    field.isAlways = entries.every((entry) => (getValue(entry, field.path) ?? null) !== null);
  });
  return [...fields.values()];
}

function guessField(place, fields, entries) {
  const choices = fields.filter((field) => field.isPicture === (place === "picture") && !/^https?:/.test(place === "picture" ? "" : field.sample));
  if (place === "number") {
    return choices.find(({ path }) => entries.length > 1 && entries.slice(0, 5).every((entry, index) => Number(getValue(entry, path)) === index + 1))?.id ?? "";
  }
  for (const guess of FIELD_GUESSES[place]) {
    const found = choices.find(({ id }) => guess.test(id));
    if (found) return found.id;
  }
  return "";
}

// The path of a list with only names and numbers, as View Assist looks it up
function toListPath(data, path) {
  return path.map((step, index) => (isObject(step) ? getValue(data, path.slice(0, index)).findIndex((entry) => entry?.[step.name] === step.value) : step)).join(".");
}

// A path as Jinja. A value that is not always there must not stop the rest
function toJinja(base, path, isAlways = true) {
  return path.reduce((result, step, index) => {
    if (isObject(step)) return `(${result} | selectattr("${step.name}", "eq", ${JSON.stringify(step.value)}) | first | default({}))`;
    if (!isAlways && index) result = `(${result} | default(${typeof step === "number" ? "[]" : "{}"}, true))`;
    if (typeof step === "number") return `${result}[${step}]`;
    return /^[A-Za-z_]\w*$/.test(step) && !PYTHON_NAMES.includes(step) ? `${result}.${step}` : `${result}[${JSON.stringify(step)}]`;
  }, base);
}

const fieldToJinja = (base, { path, isAlways }) => toJinja(base, path, isAlways) + (isAlways ? "" : ' | default("", true)');

// The sizes of the Picture layout. All but the first use the whole screen, and a picture that
// is then too big for one side can be scrolled
const PICTURE_SIZES = ["usual", "whole", "width", "height"];

function writePictureTemplate(entry, { picture, caption }, size) {
  const image = `<img src="{{ ${fieldToJinja(entry, picture)} }}"`;
  const words = caption ? `\n  <p style="flex:none; margin:1vh 2vw">{{ ${fieldToJinja(entry, caption)} }}</p>` : "";
  const screen = "width:100%; height:100vh; height:100cqh; display:flex; flex-direction:column; text-align:center; font-size:2.2vw; line-height:1.3";
  if (size === "whole") {
    return `<div style="${screen}; overflow:hidden">
  ${image} style="flex:1; width:100%; min-height:0; object-fit:contain">${words}
</div>
`;
  }
  if (size === "width") {
    return `<div style="${screen}; overflow:hidden auto">
  <div style="flex:none; margin:auto 0">
  ${image} style="display:block; width:100%; height:auto; background:#fff">${words}
  </div>
</div>
`;
  }
  if (size === "height") {
    return `<div style="${screen}; overflow:hidden">
  <div style="flex:1; min-height:0; display:flex; overflow:auto hidden">
    ${image} style="flex:none; height:100%; width:auto; margin:0 auto; background:#fff">
  </div>${words}
</div>
`;
  }
  return `<div style="height:{{ 54 if show_header else 86 }}vh; display:flex; flex-direction:column; align-items:center; text-align:center; font-size:2.2vw; line-height:1.3">
  <img src="{{ ${fieldToJinja(entry, picture)} }}" style="flex:1; min-height:0; max-width:100%; object-fit:contain; background:#fff">${
    caption ? `\n  <p style="margin:1vh 0 0">{{ ${fieldToJinja(entry, caption)} }}</p>` : ""
  }
</div>
`;
}

function writeTextTemplate(entry, { picture, heading, body }) {
  const length = body?.sample.length ?? 0;
  const size = length > 500 ? 2 : length > 250 ? 2.5 : 3.2;
  return `<div style="max-height:{{ 54 if show_header else 86 }}vh; display:flex; align-items:center; gap:3vw; overflow:hidden; font-size:${size}vw; line-height:1.35">${
    picture ? `\n  <img src="{{ ${fieldToJinja(entry, picture)} }}" style="width:35%; max-height:50vh; object-fit:contain">` : ""
  }
  <div style="flex:1">${heading ? `\n    <div style="font-size:1.3em; font-weight:500">{{ ${fieldToJinja(entry, heading)} }}</div>` : ""}${
    body ? `\n    <div>{{ ${fieldToJinja(entry, body)} }}</div>` : ""
  }
  </div>
</div>
`;
}

// The choices of the Picture and text layout, with what each means in the template
const ARTICLE_CHOICES = {
  side: { left: "row", right: "row-reverse", top: "column", bottom: "column-reverse", behind: "" },
  // Faces are mostly in the upper part of a picture
  fit: { fill: "cover; object-position:50% 25%", whole: "contain", actual: "scale-down" },
  room: { 30: 30, 40: 40, 50: 50, 60: 60 },
  // Where the picture goes if it does not fill the screen, which is away from the text
  away: { bottom: "50% 0", middle: "50% 50%", top: "50% 100%", left: "100% 50%", right: "0 50%" },
  spot: { bottom: "flex-end", middle: "center", top: "flex-start", left: "center", right: "center" },
  shade: { box: "; background:rgb(0 0 0 / 65%)", dark: "", none: "" },
  text_size: { small: 4, medium: 5, large: 6.2 },
  align: { left: "left", center: "center" },
};

const ARTICLE_KEYS = ["side", "fit", "room", "spot", "shade", "text_size", "align"];
const getUsualFit = (side) => (side === "left" || side === "right" ? "whole" : "fill");
// What each layout shows
const LAYOUT_PLACES = {
  picture: ["picture", "caption"],
  article: ["picture", "heading", "body"],
  list: ["number", "picture", "text", "end"],
  text: ["heading", "body", "picture"],
};
const PLACES = ["picture", "caption", "heading", "body", "number", "text", "end"];

function writeArticleTemplate(entry, { picture, heading, body }, choices) {
  const { side, fit, room, spot, shade } = choices;
  const size = ARTICLE_CHOICES.text_size[choices.text_size];
  const isBehind = side === "behind";
  const isStacked = side === "top" || side === "bottom";
  const isHalf = isBehind && (spot === "left" || spot === "right");
  // Heights are parts of the screen, so whole lines fit on any display. The text gets
  // the lines that a short heading leaves
  const headingLines = !heading ? 0 : isStacked ? 2 : isHalf ? 4 : 3;
  const countLines = (height) => {
    const free = height * (isStacked ? 1 - room / 100 : 1) - 3.5 - headingLines * size * 1.35 * 1.2;
    return headingLines + Math.max(body ? 1 : 0, Math.min(isBehind && !isHalf ? 3 : 20, Math.floor(free / (size * 1.3))));
  };
  const lines = isBehind ? [countLines(66), countLines(85)] : [countLines(54), countLines(86)];
  const words = `<div style="display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:{{ ${lines[0]} if show_header else ${lines[1]} }}; overflow:hidden"><div>${
    heading ? `\n      <div style="font-size:1.35em; font-weight:500; line-height:1.2">{{ ${fieldToJinja(entry, heading)} }}</div>` : ""
  }${
    body ? `\n      <div style="margin-top:1vh">{{ ${fieldToJinja(entry, body)} }}</div>` : ""
  }
    </div></div>`;
  const font = `font-size:${size}vh; line-height:1.3; text-align:${ARTICLE_CHOICES.align[choices.align]}`;
  // An article without a picture still shows its text
  const image = `{% set image = ${fieldToJinja(entry, { ...picture, isAlways: false })} %}`;
  if (isBehind) {
    const shadow = shade === "box" ? "" : "; text-shadow:0 0 0.4em #000, 0 0 0.15em #000";
    return `${image}
<div style="position:relative; height:100vh; height:100cqh; box-sizing:border-box; padding:{{ 24 if show_header else 5 }}vh 4vw 5vh; display:flex; align-items:${ARTICLE_CHOICES.spot[spot]}; justify-content:${spot === "right" ? "flex-end" : "flex-start"}; overflow:hidden; background:#000; color:#fff; ${font}">
  {% if image %}<img src="{{ image }}" style="position:absolute; inset:0; width:100%; height:100%; object-fit:${ARTICLE_CHOICES.fit[fit]}${fit === "fill" ? "" : `; object-position:${ARTICLE_CHOICES.away[spot]}`}">{% endif %}${
    shade === "dark" ? `\n  <div style="position:absolute; inset:0; background:rgb(0 0 0 / 55%)"></div>` : ""
  }
  <div style="position:relative; box-sizing:border-box; width:${isHalf ? 50 : 100}%; padding:2vh 2.5vw; border-radius:2vh${ARTICLE_CHOICES.shade[shade]}${shadow}">
    ${words}
  </div>
</div>
`;
  }
  // At its actual size, a small picture leaves more room for the text
  const imageStyle = fit === "actual"
    ? `flex:none; align-self:center; max-width:${isStacked ? 100 : room}%; max-height:${isStacked ? room : 100}%; object-fit:contain`
    : `flex:none; width:${isStacked ? 100 : room}%; height:${isStacked ? room : 100}%; object-fit:${ARTICLE_CHOICES.fit[fit]}`;
  return `${image}
<div style="height:{{ 54 if show_header else 86 }}vh; display:flex; flex-direction:${ARTICLE_CHOICES.side[side]}; gap:${isStacked ? "2vh" : "3vw"}; ${font}">
  {% if image %}<img src="{{ image }}" style="${imageStyle}">{% endif %}
  <div style="flex:1; min-width:0; min-height:0; display:flex; flex-direction:column; justify-content:center">
    ${words}
  </div>
</div>
`;
}

function writeListTemplate(list, { number, picture, text, end }, count, hasHeader) {
  const isLong = text.sample.length > LONG_TEXT;
  const columns = isLong || count <= 5 ? 1 : count <= 16 ? 2 : 3;
  const lines = Math.ceil(count / columns);
  // The screen is twice as wide as it is high, and the title needs some room
  const room = ((hasHeader ? 54 : 86) / 2 - 5) / lines;
  const size = Math.max(1.4, Math.min(isLong ? 2.4 : 3.2, columns === 3 ? 2 : 3.2, room / (isLong ? 2.7 : 1.35)));
  const clamp = Math.max(1, Math.floor(room / size / 1.25));
  const textStyle = isLong
    ? `display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:${clamp}`
    : "text-overflow:ellipsis; white-space:nowrap";
  const cells = [
    number && `<span style="width:1.6em; text-align:right">{{ ${fieldToJinja("row", number)} }}</span>`,
    picture && `<img src="{{ ${fieldToJinja("row", picture)} }}" style="width:1.4em; height:1.4em; object-fit:contain">`,
    `<span style="flex:1; min-width:0; overflow:hidden; ${textStyle}">{{ ${fieldToJinja("row", text)} }}</span>`,
    end && `<span>{{ ${fieldToJinja("row", end)} }}</span>`,
  ].filter(Boolean);
  return `<div style="height:{{ 54 if show_header else 86 }}vh; display:flex; flex-direction:column; text-align:left; font-size:${size.toFixed(1)}vw; line-height:1.25">
  <div style="text-align:center; font-size:2.6vw; font-weight:500">{{ text.title }}</div>
  <div style="flex:1; min-height:0; display:grid; grid-auto-flow:column; grid-template:repeat(${lines}, 1fr) / repeat(${columns}, minmax(0, 1fr)); column-gap:3vw; align-items:center">
    {% for row in (${list} | default([], true))[:${count}] %}
    <div style="display:flex; align-items:center; gap:0.6em; min-width:0">
      ${cells.join("\n      ")}
    </div>
    {% endfor %}
  </div>
</div>
`;
}

const endSentence = (jinja, sample) => `{{ ${jinja} }}${/[.!?…]["”’)]?$/.test(sample) ? "" : "."}`;

function writeNamesReply(list, field, opening, and) {
  const names = field.path.length
    ? ` | map(attribute="${field.path.join(".")}", default="") | list`
    : "";
  return `${opening} {% set names = (${list} | default([], true))[:${SPOKEN_NAMES}]${names} %}{{ names[:-1] | join(", ") }}{{ " ${and} " if names | count > 1 }}{{ names | last }}.`;
}

// A list where entries can be added, moved up and removed
function createListEditor(items, { text, add, createItem, createContent, onChange }) {
  const box = create("div");
  const show = (isChanged) => {
    const rows = items.map((item, index) => {
      const row = create("div", "editor");
      const buttons = create("div", "line end");
      const move = createIconButton("mdi:arrow-up", text("move_up"), () => {
        items.splice(index - 1, 0, ...items.splice(index, 1));
        show(true);
      });
      move.disabled = !index;
      buttons.append(move, createIconButton("mdi:delete-outline", text("remove"), () => {
        items.splice(index, 1);
        show(true);
      }));
      row.append(...createContent(item), buttons);
      return row;
    });
    const button = create("button", "outlined", add);
    button.addEventListener("click", () => {
      items.push(createItem());
      show(true);
    });
    box.replaceChildren(...rows, button);
    if (isChanged) onChange();
  };
  show();
  box.show = show;
  return box;
}

// Names with a value each, such as the codes of a team. They are kept in the object
function createPairs(object, { text, onChange, suggestions = [] }) {
  const box = create("div", "pairs");
  const pairs = Object.entries(object);
  const save = () => {
    Object.keys(object).forEach((key) => delete object[key]);
    pairs.forEach(([key, value]) => key.trim() && (object[key.trim()] = value));
    onChange();
  };
  const show = () => {
    const rows = pairs.map((pair, index) => {
      const line = create("div", "line");
      const inputs = ["pair_name", "pair_value"].map((label, position) => {
        const input = createText(pair[position], text(label), (value) => {
          pair[position] = value;
          save();
        }, position ? suggestions : []);
        return input;
      });
      line.append(...inputs, createIconButton("mdi:delete-outline", text("remove"), () => {
        pairs.splice(index, 1);
        show();
        save();
      }));
      return line;
    });
    const add = create("button", "outlined", text("add"));
    add.addEventListener("click", () => {
      pairs.push(["", ""]);
      show();
    });
    box.replaceChildren(...rows, add);
  };
  show();
  return box;
}

let suggestionCount = 0;
// A text field that can suggest what to type. Each suggestion is a value and a description
function createText(value, label, onInput, suggestions = []) {
  const input = create("input");
  input.value = value;
  input.placeholder = label;
  input.setAttribute("aria-label", label);
  input.addEventListener("input", () => onInput(input.value));
  if (!suggestions.length) return input;
  const list = create("datalist");
  list.id = `suggestions-${(suggestionCount += 1)}`;
  list.append(...suggestions.map(([key, description]) => new Option(description, key)));
  input.setAttribute("list", list.id);
  const box = create("div", "suggest");
  box.append(input, list);
  return box;
}

const splitNames = (text) => text.split(",").map((name) => name.trim()).filter(Boolean);
const toField = (path) => path.reduce((result, step) => (typeof step === "number" ? `${result}[${step}]` : result ? `${result}.${step}` : step), "");

// Where the lists are in a website's data, as the paths that View Assist looks them up with
function findListPaths(value, path = []) {
  if (path.length > 7 || !value || typeof value !== "object") return [];
  if (!Array.isArray(value)) return Object.entries(value).flatMap(([key, inner]) => (key.includes(".") ? [] : findListPaths(inner, [...path, key])));
  const own = value.length > 1 && isObject(value[0]) ? [{ path: path.join("."), entries: value }] : [];
  return [...own, ...value.slice(0, 2).flatMap((inner, index) => findListPaths(inner, [...path, index]))];
}

// Leaves out what makes no difference, in the way View Assist saves it
const PICK_KEYS = { first: ["entry"], newest: ["entry", "list"], random: ["entry", "list", "out_of", "count"] };
const cleanPick = (pick) => Object.fromEntries(PICK_KEYS[pick.entry].filter((key) => key !== "count" || pick.out_of !== "all").map((key) => [key, pick[key]]));

// The words that can change in a sentence: what the author makes, and what the user chooses
class PluginWords {
  constructor(page) {
    this._page = page;
    this._samples = {};
    this._found = {};
  }

  _text(key) {
    return this._page._text(`plugin_${key}`);
  }

  get _options() {
    return { text: (key) => this._text(key), onChange: () => this._page._changed() };
  }

  _row(label, hint, control) {
    return this._page._createRow(undefined, this._text(label), hint && this._text(hint), control);
  }

  _input(value, label, onInput, suggestions) {
    return createText(value, this._text(label), (text) => {
      onInput(text);
      this._page._changed();
    }, suggestions);
  }

  // For the author
  createEditor() {
    const { content } = this._page._draft;
    const voice = content.voice[this._page._language];
    const words = Object.entries(content.words).map(([name, word]) => ({ name, word, typed: this._readTyped(voice?.words?.[name] ?? [], word) }));
    const save = () => {
      const before = Object.keys(content.words);
      content.words = Object.fromEntries(words.filter(({ name }) => name).map(({ name, word }) => [name, word]));
      before.forEach((name) => voice && delete voice.words[name]);
      words.forEach(({ name, word, typed }) => name && voice && this._writeTyped(voice, name, word, typed));
      this._page._changed();
    };
    return createListEditor(words, {
      text: (key) => this._text(key),
      add: this._text("word_add"),
      createItem: () => ({ name: "", word: { values: {}, groups: [] }, typed: [] }),
      createContent: (item) => this._createWord(item, save),
      onChange: save,
    });
  }

  _readTyped(entries, word) {
    const ids = [...new Set(entries.map(({ out }) => out))];
    return ids.map((id) => ({ id, names: entries.filter(({ out }) => out === id).map((entry) => entry.in), values: word.values[id] ?? {} }));
  }

  _writeTyped(voice, name, word, typed) {
    voice.words[name] = [];
    word.values = {};
    typed.forEach((entry, index) => {
      if (!entry.names.length) return;
      entry.id ??= `${toProjectName(entry.names[0]) || "word"}_${index + 1}`;
      if (Object.keys(entry.values).length) word.values[entry.id] = entry.values;
      voice.words[name].push(...entry.names.map((text) => ({ in: text, out: entry.id })));
    });
  }

  _createWord(item, save) {
    const { word, typed } = item;
    const options = { text: (key) => this._text(key), onChange: save };
    const name = createText(item.name, this._text("word_name_example"), (value) => {
      item.name = value.trim();
      save();
    });
    const lookup = create("div");
    const showLookup = () => lookup.replaceChildren(...(word.lookup ? this._createLookup(item, save) : []));
    const isLookedUp = createSwitch(this._text("word_lookup"), Boolean(word.lookup), (isOn) => {
      if (isOn) word.lookup = { url: "", entries: "", names: [], values: {}, leave_out: [] };
      else delete word.lookup;
      showLookup();
      save();
    });
    showLookup();
    const entries = createListEditor(typed, {
      ...options,
      add: this._text("word_type"),
      createItem: () => ({ names: [], values: Object.fromEntries(Object.keys(typed[0]?.values ?? {}).map((key) => [key, ""])) }),
      createContent: (entry) => this._createEntry(entry, save),
    });
    return [
      this._row("word_name", "word_name_hint", name),
      this._row("word_typed", "word_typed_hint", entries),
      this._row("word_lookup", "word_lookup_hint", isLookedUp),
      lookup,
    ];
  }

  // The names of one word, and its codes
  _createEntry(entry, onChange) {
    const names = createText(entry.names.join(", "), this._text("word_names"), (value) => {
      entry.names = splitNames(value);
      onChange();
    });
    return [names, createPairs(entry.values, { text: (key) => this._text(key), onChange })];
  }

  _createLookup(item, save) {
    const { word } = item;
    const { lookup } = word;
    const options = { text: (key) => this._text(key), onChange: save };
    const status = create("div", "hint");
    status.setAttribute("aria-live", "polite");
    const fields = create("div");
    const input = (value, label, onInput, suggestions) => createText(value, this._text(label), (text) => {
      onInput(text);
      save();
    }, suggestions);
    const showFields = () => {
      const lists = findListPaths(this._samples[lookup.url]);
      const list = lists.find(({ path }) => path === lookup.entries);
      const paths = list ? findFields(list.entries.slice(0, 5)).map(({ id, sample }) => [id, sample.slice(0, 60)]) : [];
      fields.replaceChildren(
        this._row("lookup_entries", "lookup_entries_hint", input(lookup.entries, "lookup_entries", (value) => {
          lookup.entries = value.trim();
        }, lists.map(({ path, entries }) => [path, `${entries.length}`]))),
        this._row("lookup_names", "lookup_names_hint", input(lookup.names.join(", "), "lookup_names", (value) => (lookup.names = splitNames(value)), paths)),
        this._row("lookup_values", "lookup_values_hint", createPairs(lookup.values, { ...options, suggestions: paths })),
        this._row("lookup_leave_out", "lookup_leave_out_hint", input((lookup.leave_out ?? []).join(", "), "lookup_leave_out", (value) => (lookup.leave_out = splitNames(value))))
      );
    };
    const get = create("button", "outlined fixed", this._text("get_data"));
    get.addEventListener("click", async () => {
      get.disabled = true;
      status.textContent = this._text("getting_data");
      const codes = word.groups[0]?.values ?? {};
      const url = lookup.url.replace(/\{(\w+)\}/g, (match, key) => codes[key] ?? match);
      try {
        const { data } = await this._page._call("website", { url });
        this._samples[lookup.url] = data;
        const [first] = findListPaths(data).sort((a, b) => b.entries.length - a.entries.length);
        if (!lookup.entries && first) lookup.entries = first.path;
        status.textContent = this._text(first ? "lookup_found" : "data_empty");
        showFields();
        save();
      } catch (err) {
        status.textContent = getMessage(err);
      }
      get.disabled = false;
    });
    const line = create("div", "line");
    line.append(input(lookup.url, "url", (value) => (lookup.url = value.trim())), get);
    showFields();

    const details = create("div");
    const showDetails = () => details.replaceChildren(...(lookup.details
      ? [
          this._row("url", "details_url_hint", input(lookup.details.url, "url", (value) => (lookup.details.url = value.trim()))),
          this._row("lookup_values", "lookup_values_hint", createPairs(lookup.details.values, options)),
        ]
      : []));
    const hasDetails = createSwitch(this._text("details"), Boolean(lookup.details), (isOn) => {
      if (isOn) lookup.details = { url: "", values: {} };
      else delete lookup.details;
      showDetails();
      groups.show();
      save();
    });
    showDetails();

    const groups = createListEditor(word.groups, {
      ...options,
      add: this._text("group_add"),
      createItem: () => ({ id: "", name: "", values: Object.fromEntries(Object.keys(word.groups[0]?.values ?? {}).map((key) => [key, ""])), details: false, default: false }),
      createContent: (group) => {
        const name = input(group.name, "group_name", (value) => {
          group.name = value;
          group.id = toProjectName(value);
        });
        const line = (label, key) => {
          const row = create("div", "line");
          row.append(create("span", "grow", this._text(label)), createSwitch(this._text(label), group[key], (isOn) => {
            group[key] = isOn;
            save();
          }));
          return row;
        };
        return [name, createPairs(group.values, options), line("group_default", "default"), ...(lookup.details ? [line("group_details", "details")] : [])];
      },
    });
    return [
      this._row("groups", "groups_hint", groups),
      this._row("url", "lookup_url_hint", line),
      status,
      fields,
      this._row("details", "details_hint", hasDetails),
      details,
    ];
  }

  // For the user: which groups to use, and words of their own
  createChoices() {
    const { content, word_choices: all } = this._page._draft;
    return Object.entries(content.words).flatMap(([name, word]) => {
      const box = create("div");
      const choices = () => (all[name] ??= { own_groups: [], added: [] });
      const show = () => box.replaceChildren(...this._createWordChoices(name, word, choices, show));
      show();
      return [create("h3", "", name), box];
    });
  }

  _createWordChoices(name, word, getChoices, show) {
    const all = this._page._draft.word_choices[name] ?? {};
    const groups = [...word.groups, ...(all.own_groups ?? [])];
    const chosen = all.groups ?? groups.filter((group) => group.default).map(({ id }) => id);
    const change = (groupIds) => {
      if (groupIds) getChoices().groups = groupIds;
      show();
      this._page._changed();
    };
    const order = [...chosen.map((id) => groups.find((group) => group.id === id)).filter(Boolean), ...groups.filter(({ id }) => !chosen.includes(id))];
    const rows = order.map((group) => {
      const row = create("div", "item");
      const text = create("div", "grow", group.name || group.id);
      const count = this._page._plugin.found?.[name]?.[group.id];
      const position = chosen.indexOf(group.id);
      if (count && position >= 0) text.append(create("div", "hint", `${count}`));
      row.append(text);
      if (position > 0) row.append(createIconButton("mdi:arrow-up", this._text("move_up"), () => {
        const ids = [...chosen];
        ids.splice(position - 1, 0, ...ids.splice(position, 1));
        change(ids);
      }));
      if (all.own_groups?.includes(group)) row.append(createIconButton("mdi:delete-outline", this._text("remove"), () => {
        all.own_groups.splice(all.own_groups.indexOf(group), 1);
        change(chosen.filter((id) => id !== group.id));
      }));
      row.append(createSwitch(group.name || group.id, position >= 0, (isOn) => change(isOn ? [...chosen, group.id] : chosen.filter((id) => id !== group.id))));
      return row;
    });
    const added = (all.added ?? []).map((entry) => {
      const row = create("div", "editor");
      const remove = createIconButton("mdi:delete-outline", this._text("remove"), () => {
        all.added.splice(all.added.indexOf(entry), 1);
        change();
      });
      const line = create("div", "line end");
      line.append(remove);
      row.append(...this._createEntry(entry, () => this._page._changed()), line);
      return row;
    });
    const parts = [];
    if (groups.length) parts.push(create("div", "hint", this._text("groups_choose_hint")), ...rows);
    if (word.lookup && word.groups.length) parts.push(this._createAddGroup(word, getChoices, chosen, change));
    parts.push(create("h3", "", this._text("word_added")), create("div", "hint", this._text("word_added_hint")), ...added);
    parts.push(...this._createAddWord(name, word, groups, getChoices, change));
    return parts;
  }

  _createAddGroup(word, getChoices, chosen, change) {
    const details = create("details");
    const values = { name: "" };
    const keys = [...new Set(word.groups.flatMap((group) => Object.keys(group.values)))];
    const codes = Object.fromEntries(keys.map((key) => [key, ""]));
    const add = create("button", "outlined", this._text("add"));
    const check = () => (add.disabled = !toProjectName(values.name) || Object.values(codes).some((code) => !code.trim()));
    const inputs = [
      createText("", this._text("group_name"), (value) => {
        values.name = value.trim();
        check();
      }),
      ...keys.map((key) => createText("", key, (value) => {
        codes[key] = value.trim();
        check();
      })),
    ];
    check();
    add.addEventListener("click", () => {
      const own = getChoices();
      const id = `own_${toProjectName(values.name)}`;
      own.own_groups = [...(own.own_groups ?? []).filter((group) => group.id !== id), { id, name: values.name, values: codes, details: false, default: false }];
      change([...chosen.filter((other) => other !== id), id]);
    });
    const line = create("div", "stack");
    line.append(...inputs, add);
    details.append(create("summary", "", this._text("group_add_own")), line);
    return details;
  }

  _createAddWord(name, word, groups, getChoices, change) {
    const add = (entry) => {
      const own = getChoices();
      own.added = [...(own.added ?? []), entry];
      change();
    };
    const type = create("button", "outlined", this._text("word_type"));
    type.addEventListener("click", () => {
      const keys = [...Object.values(word.values).flatMap(Object.keys), ...word.groups.flatMap((group) => Object.keys(group.values)), ...Object.keys(word.lookup?.values ?? {}), ...Object.keys(word.lookup?.details?.values ?? {})];
      add({ names: [], values: Object.fromEntries([...new Set(keys)].map((key) => [key, ""])) });
    });
    if (!word.lookup) return [type];

    const search = (this._found[name] ??= { group: groups[0]?.id ?? "", text: "" });
    const line = create("div", "line");
    if (groups.length) {
      const select = create("select");
      select.append(...groups.map((group) => new Option(group.name || group.id, group.id, false, group.id === search.group)));
      select.addEventListener("change", () => (search.group = select.value));
      line.append(select);
    }
    const results = create("div");
    results.setAttribute("aria-live", "polite");
    const find = async (text, isExact) => {
      const group = groups.find(({ id }) => id === search.group) ?? null;
      results.replaceChildren(create("div", "hint", this._text("getting_data")));
      try {
        const { words } = await this._page._call("find_word", { word, group, text, is_exact: isExact });
        if (isExact && words.length) {
          add(words[0]);
          return;
        }
        results.replaceChildren(...words.map((entry) => {
          const row = create("div", "item");
          const button = create("button", "outlined", this._text("add"));
          button.setAttribute("aria-label", `${this._text("add")}: ${entry.names[0]}`);
          button.addEventListener("click", () => find(entry.names[0], true));
          const label = create("div", "grow", entry.names[0]);
          label.append(create("div", "hint", entry.names.slice(1).join(", ")));
          row.append(label, button);
          return row;
        }), ...(words.length ? [] : [create("div", "hint", this._text("word_none"))]));
      } catch (err) {
        results.replaceChildren(create("div", "error", getMessage(err)));
      }
    };
    const input = createText(search.text, this._text("word_search"), (value) => (search.text = value));
    input.addEventListener("keydown", (event) => event.key === "Enter" && find(search.text));
    const button = create("button", "outlined fixed", this._text("search"));
    button.addEventListener("click", () => find(search.text));
    line.append(input, button);
    return [line, results, type];
  }
}

const getMessage = (err) => (err.code === "invalid_plugin" ? JSON.parse(err.message).message : err.message);

// Creates a plugin without code. It fills in the same draft as the editor, whose preview it shares
class PluginForm {
  constructor(page) {
    this._page = page;
    this._values = { layout: "list", count: 10, picture: "", caption: "", heading: "", body: "", number: "", text: "", end: "", answer: "",
      side: "left", fit: "whole", room: "40", spot: "bottom", shade: "box", text_size: "medium", align: "left", size: "usual" };
    this._typed = new Set();
    this.isWebsite = true;
    this.name = "";
    this.address = "";
  }

  get _voice() {
    return this._page._draft.content.voice[this._page._language];
  }

  _text(key) {
    return this._page._text(`plugin_${key}`);
  }

  render() {
    this._layouts = create("div", "tabs");
    this._sources = create("div");
    this._picks = create("div");
    this._fields = create("div");
    this._answer = create("div");
    this._noDisplay = create("div");
    this._showNoDisplay();
    this._found = create("div", "hint");
    this._found.setAttribute("aria-live", "polite");
    this._what = create("div");
    this._what.hidden = !this._data;
    this._what.append(
      this._page._createRow(undefined, this._text("layout"), "", this._layouts),
      this._sources,
      this._picks,
      this._fields,
      this._createTitle(),
      this._createHeaderSwitch(),
      this._page._createCredit(),
      this._page._createPreview()
    );
    this._showLayouts();
    this._showSources();
    this._showFields();
    return [
      create("h3", "", `1. ${this._text("new_data")}`),
      this._createWords(),
      this._createSourceTabs(),
      this._found,
      create("h3", "", `2. ${this._text("new_show")}`),
      this._what,
      create("h3", "", `3. ${this._text("new_voice")}`),
      this._page._createVoiceRow("sentences", "plugin_sentences", { rows: 2 }, "plugin_sentences_hint"),
      ...this._page._createAnswers(),
      this._answer,
      this._page._createVoiceRow("error", "plugin_error"),
      this._noDisplay,
      create("h3", "", `4. ${this._text("new_name")}`),
      ...this._createNames(),
      ...this._page._createRequirements(),
    ];
  }

  // Most plugins always say the same, so this starts closed
  _createWords() {
    const details = create("details");
    const { words } = this._page._draft.content;
    details.open = Object.keys(words).length > 0;
    const error = (this._page._errors.words = create("div", "error"));
    details.append(create("summary", "", this._text("words_ask")), create("div", "hint", this._text("words_hint")), error, this._page._words.createEditor());
    return details;
  }

  _createSourceTabs() {
    const box = create("div");
    const show = () => {
      const tabs = create("div", "tabs");
      tabs.append(...[true, false].map((isWebsite) => {
        const button = create("button", "", this._text(isWebsite ? "from_website" : "from_home"));
        button.setAttribute("aria-pressed", isWebsite === this.isWebsite);
        button.addEventListener("click", () => {
          if (isWebsite === this.isWebsite) return;
          const { content } = this._page._draft;
          this.isWebsite = isWebsite;
          this._data = undefined;
          this._what.hidden = true;
          this._found.textContent = "";
          Object.assign(content, { url: "", entity: "", integration: "", action: null });
          show();
          this._changed();
        });
        return button;
      }));
      box.replaceChildren(tabs, ...(this.isWebsite ? [this._createAddress()] : this._createEntity()));
    };
    show();
    return box;
  }

  _createEntity() {
    const button = create("button", "outlined", this._text("get_data"));
    button.addEventListener("click", async () => {
      button.disabled = true;
      await this._loadData();
      button.disabled = false;
    });
    return [...this._page._createEntityRows(), button];
  }

  _createAddress() {
    const line = create("div", "line");
    const input = create("input");
    input.type = "url";
    input.placeholder = "https://";
    input.value = this.address;
    input.setAttribute("aria-label", this._text("url"));
    input.addEventListener("input", () => (this.address = input.value.trim()));
    const button = create("button", "outlined fixed", this._text("get_data"));
    const load = async () => {
      button.disabled = true;
      await this._loadData();
      button.disabled = false;
    };
    button.addEventListener("click", load);
    input.addEventListener("keydown", (event) => event.key === "Enter" && load());
    line.append(input, button);
    return this._page._createRow("url", this._text("url"), this._text("url_hint"), line);
  }

  async _loadData() {
    const { address } = this;
    const { content } = this._page._draft;
    const field = this.isWebsite ? "url" : "entity";
    const error = this._page._errors[field];
    error.textContent = "";
    if (this.isWebsite && !/^https:\/\/[^/]/.test(address)) {
      error.textContent = this._text("url_invalid");
      return;
    }
    if (!this.isWebsite && !content.entity) {
      error.textContent = this._text("entity_choose");
      return;
    }
    if (this.isWebsite) content.url = address;
    this._found.textContent = this._text("getting_data");
    let data;
    let lists;
    try {
      if (this.isWebsite && !address.includes("{")) {
        ({ data, lists } = await this._page._call("website", { url: address }));
      } else {
        // The words in the address or the action have to be filled in first
        const preview = this.getPreview();
        Object.assign(preview.content, { template: "", own_view: "" });
        const result = await this._page._call("preview", { ...preview, said: this._page._said });
        if (result.error && !result.data) {
          this._found.textContent = "";
          this._page._showError(result.error, true);
          return;
        }
        ({ data, lists } = result);
      }
    } catch (err) {
      this._found.textContent = "";
      error.textContent = getMessage(err);
      return;
    }
    if (this._page._form !== this) return;
    this._data = data;
    this._page._lists = lists ?? [];
    this._page._turn = 0;
    this._findSources();
    if (this._values.layout !== "view") {
      this._guessLayout();
      this._chooseSource();
    }
    this._what.hidden = false;
    this._showNoDisplay();
    this._found.textContent = this._mains.concat(this._lists).some(({ fields }) => fields.length) ? this._text("data_found") : this._text("data_empty");
    this._showLayouts();
    this._showSources();
    this._showFields();
    this._changed();
  }

  _findSources() {
    const all = findLists(this._data);
    const big = all.filter(({ count }) => count >= 3);
    this._lists = (big.length ? big : all).map((list) => {
      const entries = getValue(this._data, list.path);
      return { ...list, entries, fields: findFields(entries) };
    });
    const main = { label: this._text("main_values"), path: [], entries: [this._data], fields: findFields([this._data], false) };
    // One entry of a list, such as the newest comic of a feed. Its fields are those of the
    // whole list, as another entry can be the first one the next time
    const firsts = this._lists.map((list) => ({
      ...list,
      label: `${this._text("first_of")} ${list.label}`,
      path: [...list.path, 0],
      list: toListPath(this._data, list.path),
      entries: list.entries.slice(0, 1),
    }));
    this._mains = main.fields.length ? [main, ...firsts] : firsts;
  }

  get _sourceChoices() {
    return (this._values.layout === "list" ? this._lists : this._mains) ?? [];
  }

  // A picture is no use without a screen, while a list or a text can be read aloud
  _showNoDisplay() {
    if (this._data && !this._typed.has("needs_screen")) this._page._setNeedsScreen(this._values.layout === "picture");
    this._noDisplay.replaceChildren(...this._page._createNoDisplay(() => this._typed.add("needs_screen")));
  }

  _guessLayout() {
    const main = this._mains[0];
    const hasPicture = (source) => source?.fields.some(({ isPicture }) => isPicture);
    // Our feed reader calls the picture in an entry's HTML "picture"
    const comic = this._lists.find(({ fields }) => fields.some(({ id }) => id === "picture"));
    // News sends its picture apart from the text, unlike a comic
    const isNews = comic?.fields.some(({ id }) => /^(content|thumbnail|group|enclosure)\b.*\burl$/.test(id));
    if (isNews) this._values.layout = "article";
    else if (comic || (main?.path.length === 0 && hasPicture(main))) this._values.layout = "picture";
    else this._values.layout = this._lists.length ? "list" : "text";
  }

  // The source that fits the layout best, with a guess for each of its places
  _chooseSource(source) {
    const { layout } = this._values;
    const choices = this._sourceChoices;
    const isFit = {
      picture: ({ fields }) => fields.some(({ isPicture }) => isPicture),
      article: ({ fields }) => fields.some(({ isPicture }) => isPicture),
      list: ({ entries }) => entries.length >= 5,
    }[layout];
    // The picture of a feed itself is only a logo, while its entries have a "picture"
    const isEntry = ({ fields }) => fields.some(({ id }) => id === "picture");
    this._source = source ?? ((layout !== "text" && layout !== "list" && choices.find(isEntry)) || (isFit && choices.find(isFit)) || choices[0]);
    if (!this._source) return;
    const { fields, entries } = this._source;
    PLACES.forEach((place) => {
      this._values[place] = guessField(place, fields, entries);
    });
    // A picture beside plain text is rarely what is wanted
    if (layout === "text") this._values.picture = "";
    if (this._values.heading === this._values.body) this._values.heading = "";
    if (this._values.end === this._values.text) this._values.end = "";
    if (layout === "list") {
      this._values.count = Math.min((this._field("text")?.sample.length ?? 0) > LONG_TEXT ? 3 : 10, entries.length);
    }
    this._values.answer = "";
  }

  _field(place) {
    return this._source?.fields.find(({ id }) => id === this._values[place]);
  }

  get _layoutChoices() {
    return [...Object.keys(LAYOUT_PLACES), "html", "view"];
  }

  _showLayouts() {
    this._layouts.replaceChildren(...this._layoutChoices.map((layout) => {
      const button = create("button", "", this._text(`layout_${layout}`));
      button.setAttribute("aria-pressed", layout === this._values.layout);
      button.addEventListener("click", () => {
        if (layout === this._values.layout) return;
        this._values.layout = layout;
        // Own HTML starts from what the form wrote so far
        if (layout !== "html" && layout !== "view") this._chooseSource();
        this._showNoDisplay();
        [...this._layouts.children].forEach((other) => other.setAttribute("aria-pressed", other === button));
        this._showSources();
        this._showFields();
        this._changed();
      });
      return button;
    }));
  }

  _createSelect(options, value, onChange) {
    const select = create("select");
    select.append(...options.map(([key, label]) => new Option(label, key, false, key === value)));
    select.addEventListener("change", () => {
      onChange(select.value);
      this._changed();
    });
    return select;
  }

  // The list that an entry is picked from, if this layout shows one entry. Own HTML can use any
  get _pickList() {
    const { layout } = this._values;
    return layout === "html" || layout === "list" || layout === "view" ? undefined : this._source?.list;
  }

  get _canPick() {
    return this._values.layout === "html" ? this._page._lists.length > 0 : this._pickList !== undefined;
  }

  _showPick() {
    this._picks.replaceChildren(...(this._data && this._canPick ? [this._page._createPick(this._page._lists, this._pickList)] : []));
  }

  _showSources() {
    this._showSourceChoice();
    this._showPick();
  }

  _showSourceChoice() {
    const choices = this._sourceChoices;
    if (["html", "view"].includes(this._values.layout) || !choices.length) {
      this._sources.replaceChildren();
      return;
    }
    const select = this._createSelect(
      choices.map(({ label }, index) => [String(index), label]),
      String(choices.indexOf(this._source)),
      (index) => {
        this._chooseSource(choices[index]);
        this._showPick();
        this._showFields();
      }
    );
    const label = this._text(this._values.layout === "list" ? "list" : "source");
    this._sources.replaceChildren(this._page._createRow(undefined, label, "", select));
  }

  _createFieldRow(place, isRequired) {
    const fields = this._source.fields.filter(({ isPicture }) => isPicture === (place === "picture"));
    const options = fields.map(({ id, sample }) => [id, `${id || this._text("whole_entry")}: ${sample.length > 60 ? `${sample.slice(0, 60)}…` : sample}`]);
    if (!isRequired || !options.length) options.unshift(["", this._text("nothing")]);
    const select = this._createSelect(options, this._values[place], (value) => (this._values[place] = value));
    return this._page._createRow(undefined, this._text(`place_${place}`), "", select);
  }

  _showFields() {
    this._showAnswer();
    const { layout } = this._values;
    if (!this._data) return;
    if (layout === "view") {
      this._fields.replaceChildren(...this._createOwnView());
      return;
    }
    if (layout === "html") {
      const template = this._page._createContentRow("template", "plugin_template", { rows: 10 });
      template.classList.add("wide");
      template.lastChild.spellcheck = false;
      const names = create("pre", "", JSON.stringify(this._data, null, 2).slice(0, 20000));
      const details = create("details");
      details.append(create("summary", "", this._text("show_data")), names);
      this._fields.replaceChildren(template, details, this._page._createFullScreen());
      return;
    }
    if (!this._source) {
      this._fields.replaceChildren(create("div", "notice", this._text("layout_no_fit")));
      return;
    }
    const rows = LAYOUT_PLACES[layout].map((place) => this._createFieldRow(place, place === "text" || (["picture", "article"].includes(layout) && place === "picture")));
    if (layout === "article") rows.unshift(...this._createArticleChoices());
    if (layout === "picture") {
      const sizes = PICTURE_SIZES.map((key) => [key, this._text(`size_${key}`)]);
      const select = this._createSelect(sizes, this._values.size, (value) => (this._values.size = value));
      rows.push(this._page._createRow(undefined, this._text("fit"), this._text("size_hint"), select));
    }
    if (layout === "list") {
      const input = this._page._createInput(this._values.count, (value) => {
        this._values.count = Math.min(30, Math.max(1, Math.round(Number(value)) || 1));
        this.update();
      }, { type: "number" });
      input.min = 1;
      input.max = 30;
      rows.push(this._page._createRow(undefined, this._text("count"), "", input));
    }
    this._fields.replaceChildren(...rows);
  }

  // Only the choices that matter for where the picture is
  _createArticleChoices() {
    const { side } = this._values;
    const sides = create("div", "tabs");
    sides.append(...Object.keys(ARTICLE_CHOICES.side).map((key) => {
      const button = create("button", "", this._text(`side_${key}`));
      button.setAttribute("aria-pressed", key === side);
      button.addEventListener("click", () => {
        if (key === side) return;
        this._values.side = key;
        // Beside the text there is room for all of a picture. Elsewhere that would be small
        if (!this._typed.has("fit")) this._values.fit = getUsualFit(key);
        this._showFields();
        this._changed();
      });
      return button;
    }));
    const choices = ["fit", ...(side === "behind" ? ["spot", "shade"] : ["room"]), "text_size", "align"];
    return [
      this._page._createRow(undefined, this._text("side"), "", sides),
      ...choices.map((choice) => {
        const options = Object.keys(ARTICLE_CHOICES[choice]).map((key) => [key, this._text(`${choice}_${key}`)]);
        const select = this._createSelect(options, this._values[choice], (value) => {
          this._typed.add(choice);
          this._values[choice] = value;
        });
        return this._page._createRow(undefined, this._text(choice), choice === "fit" ? this._text("fit_hint") : "", select);
      }),
    ];
  }

  // A copy of a view on the dashboard, which can then be changed
  _createOwnView() {
    const { content } = this._page._draft;
    const views = this._page._views;
    let path = views.includes("info") ? "info" : views[0];
    const select = create("select");
    select.append(...views.map((view) => new Option(view, view, false, view === path)));
    select.addEventListener("change", () => (path = select.value));
    const code = this._page._createContentRow("own_view", "plugin_own_view", { rows: 14 }, this._text("own_view_hint"));
    code.classList.add("wide");
    code.lastChild.spellcheck = false;
    const start = create("button", "outlined fixed", this._text("own_view_copy"));
    start.addEventListener("click", async () => {
      try {
        const result = await this._page._call("view", { path });
        content.own_view = code.lastChild.value = result.code;
      } catch (err) {
        this._page._errors.own_view.textContent = getMessage(err);
      }
      this._changed();
    });
    const line = create("div", "line");
    line.append(select, start);
    return [this._page._createRow(undefined, this._text("own_view_start"), "", line), code];
  }

  // Follows the display name until something is typed here, and the other way around
  _createTitle() {
    const row = this._page._createVoiceRow("title", "plugin_title");
    this._title = row.lastChild;
    this._title.addEventListener("input", () => this._follow("title", this._title.value));
    return row;
  }

  _follow(typed, value) {
    this._typed.add(typed);
    const other = typed === "title" ? "name" : "title";
    if (!this._typed.has(other)) this[`_${other}`].value = this._voice[other] = value;
    if (!this._typed.has("project")) this._project.value = this.name = toProjectName(this._voice.name);
    if (!this._typed.has("opening") && this._opening) this._opening.value = this._values.opening = this._defaultOpening;
    this._changed();
  }

  _createHeaderSwitch() {
    const { content } = this._page._draft;
    const header = createSwitch(this._text("header"), content.show_header, (isShown) => {
      content.show_header = isShown;
      this._changed();
    });
    return this._page._createRow("show_header", this._text("header"), this._text("header_hint"), header);
  }

  _createNames() {
    const name = this._page._createVoiceRow("name", "plugin_display_name");
    this._name = name.lastChild;
    this._name.addEventListener("input", () => this._follow("name", this._name.value));
    const project = create("input");
    project.value = this.name;
    project.addEventListener("input", () => {
      this._typed.add("project");
      this.name = project.value.trim();
    });
    this._project = project;
    return [
      name,
      this._page._createVoiceRow("description", "plugin_description"),
      this._page._createCategory(),
      this._page._createRow("new_name", this._text("project"), this._text("project_new_hint"), project),
      this._page._createContentRow("author", "plugin_author"),
    ];
  }

  get _defaultOpening() {
    return this._voice.title ? `${this._voice.title}:` : "";
  }

  get _answers() {
    const { layout } = this._values;
    if (layout === "html" || layout === "view" || !this._source) return ["title", "own"];
    if (layout === "list") return ["names", "first", "title", "own"];
    return ["words", "title", "own"];
  }

  _showAnswer() {
    const answers = this._answers;
    if (!answers.includes(this._values.answer)) {
      const isLong = (this._field("text")?.sample.length ?? 0) > LONG_TEXT;
      this._values.answer = answers[0] === "names" && isLong ? "first" : answers[0];
    }
    const { answer } = this._values;
    const rows = [
      this._page._createRow(undefined, this._text("reply"), "", this._createSelect(
        answers.map((key) => [key, this._text(`answer_${key}`)]),
        answer,
        (value) => {
          this._values.answer = value;
          this._showAnswer();
        }
      )),
    ];
    this._opening = undefined;
    if (answer === "names" || answer === "first") {
      if (!this._typed.has("opening")) this._values.opening = this._defaultOpening;
      this._opening = this._page._createInput(this._values.opening, (value) => {
        this._typed.add("opening");
        this._values.opening = value;
        this.update();
      });
      rows.push(this._page._createRow(undefined, this._text("opening"), this._text("opening_hint"), this._opening));
    }
    if (answer === "own") rows.push(this._page._createVoiceRow("reply", "plugin_own_reply", { rows: 3 }, "plugin_reply_hint"));
    // Any mistake in an answer that the form wrote is shown here
    rows.push(...this._page._createOnScreen(), this._page._createReplyView(answer === "own" ? undefined : "reply"));
    this._answer.replaceChildren(...rows);
  }

  _changed() {
    this.update();
    this._page._changed();
  }

  update() {
    this._writeTemplate();
    this._writeAnswer();
  }

  get _places() {
    return Object.fromEntries(PLACES.map((place) => [place, this._field(place)]));
  }

  _writeTemplate() {
    const { content } = this._page._draft;
    const { layout, count } = this._values;
    const places = this._places;
    const source = this._source;
    if (layout === "view") content.template = "";
    else content.own_view = "";
    content.pick = this._canPick ? cleanPick(this._page._pick) : { entry: "first" };
    if (layout !== "html") {
      content.full_screen = layout === "picture" ? this._values.size !== "usual" : layout === "article" && this._values.side === "behind";
    }
    if (layout !== "html" && layout !== "view" && source) {
      const base = toJinja("data", source.path);
      if (layout === "picture") content.template = places.picture ? writePictureTemplate(base, places, this._values.size) : "";
      else if (layout === "article") content.template = places.picture ? writeArticleTemplate(base, places, this._values) : "";
      else if (layout === "text") content.template = places.heading || places.body || places.picture ? writeTextTemplate(base, places) : "";
      else content.template = places.text ? writeListTemplate(base, places, count, content.show_header) : "";
    }
    content.layout = this._getChoices();
  }

  // What to keep, so that the layout can be changed later
  _getChoices() {
    const { layout } = this._values;
    if (!LAYOUT_PLACES[layout] || !this._source) return null;
    const keys = [...LAYOUT_PLACES[layout], ...(layout === "article" ? ARTICLE_KEYS : layout === "list" ? ["count"] : layout === "picture" ? ["size"] : [])];
    return { layout, source: this._source.path, ...Object.fromEntries(keys.map((key) => [key, this._values[key]])) };
  }

  _writeAnswer() {
    const { layout, answer, opening } = this._values;
    if (answer === "own") return;
    const source = this._source;
    const places = this._places;
    const title = "{{ slots.text.title }}.";
    const base = source && toJinja("slots.data", source.path);
    const say = (from, field) => endSentence(fieldToJinja(from, field), field.sample);
    let reply = title;
    if (source && answer === "words") {
      const words = (layout === "picture" ? [places.caption] : [places.heading, places.body]).filter(Boolean);
      if (words.length) reply = words.map((field) => say(base, field)).join(" ");
    } else if (source && places.text && answer === "names") {
      reply = writeNamesReply(base, places.text, opening, this._text("and"));
    } else if (source && places.text && answer === "first") {
      reply = `${opening} ${say(toJinja("slots.data", [...source.path, 0]), places.text)}`;
    }
    this._voice.reply = reply.trim();
  }

  // Returns the draft with stand-ins for what is not filled in yet, so it can be shown
  getPreview() {
    const draft = structuredClone(this._page._draft);
    const voice = draft.content.voice[this._page._language];
    ["name", "error", "reply"].forEach((key) => (voice[key] = voice[key].trim() || "-"));
    if (draft.content.needs_screen) voice.no_display = voice.no_display.trim() || "-";
    if (!voice.sentences.some((line) => line.trim())) voice.sentences = ["-"];
    draft.content.author = draft.content.author.trim() || "-";
    return { name: "", ...draft };
  }

  // Returns the field and message of what is missing, if anything
  findMistake() {
    const { url, template, own_view: ownView } = this._page._draft.content;
    const field = this.isWebsite ? "url" : "entity";
    if ((this.isWebsite && this.address !== url) || !this._data) return { field, message: this._text("get_data_first") };
    if (this._values.layout === "view" && !ownView.trim()) return { field: "own_view", message: this._text("choose_first") };
    if (this._values.layout !== "view" && !template.trim()) return { field, message: this._text("choose_first") };
    return undefined;
  }
}

// The layout choices of the form for a plugin that exists. What it says stays the same
class PluginLayout extends PluginForm {
  get _layoutChoices() {
    return Object.keys(LAYOUT_PLACES);
  }

  _showAnswer() {}

  _showNoDisplay() {}

  _writeAnswer() {}

  // Returns if there is data to choose from, after showing any mistake
  async load() {
    const { _page: page } = this;
    const draft = structuredClone(page._getDraft());
    Object.assign(draft.content, { template: "", layout: null, pick: { entry: "first" } });
    const result = await page._call("preview", { ...draft, said: page._said });
    if (!result.data) {
      page._showError(result.error, true);
      return false;
    }
    this._data = result.data;
    page._lists = result.lists ?? [];
    this._findSources();
    const { layout } = page._draft.content;
    if (layout) {
      this._restore(layout);
    } else {
      this._guessLayout();
      this._chooseSource();
    }
    return true;
  }

  // The website may have changed since, so only what still fits is used
  _restore(choices) {
    const values = this._values;
    if (LAYOUT_PLACES[choices.layout]) values.layout = choices.layout;
    ARTICLE_KEYS.forEach((key) => {
      if (Object.hasOwn(ARTICLE_CHOICES[key], choices[key])) values[key] = String(choices[key]);
    });
    if (PICTURE_SIZES.includes(choices.size)) values.size = choices.size;
    if (values.fit !== getUsualFit(values.side)) this._typed.add("fit");
    const source = this._sourceChoices.find(({ path }) => same(path, choices.source));
    this._chooseSource(source);
    if (!source) return;
    LAYOUT_PLACES[values.layout].forEach((place) => {
      if (choices[place] === "" || source.fields.some(({ id }) => id === choices[place])) values[place] = choices[place];
    });
    if (Number.isInteger(choices.count)) values.count = Math.min(30, Math.max(1, choices.count));
  }

  render() {
    this._layouts = create("div", "tabs");
    this._sources = create("div");
    this._picks = create("div");
    this._fields = create("div");
    this._showLayouts();
    this._showSources();
    this._showFields();
    return [
      this._page._createRow(undefined, this._text("layout"), "", this._layouts),
      this._sources,
      this._picks,
      this._fields,
      this._createHeaderSwitch(),
      this._page._createCredit(),
    ];
  }
}

const CATEGORY_ICONS = {
  fun: "mdi:emoticon-happy-outline",
  sports: "mdi:football",
  news: "mdi:newspaper-variant-outline",
  knowledge: "mdi:lightbulb-outline",
  weather: "mdi:weather-partly-cloudy",
  finance: "mdi:finance",
  home: "mdi:home-outline",
  other: "mdi:puzzle-outline",
};

// The official plugins that can be installed, and the page about one of them
class PluginBrowser {
  constructor(page) {
    this._page = page;
    this._search = "";
    this._screenshots = {};
  }

  _text(key, values) {
    return this._page._text(key, values);
  }

  // Back to the start, for the next time it is opened
  reset() {
    this._search = "";
    this._shown = undefined;
  }

  // Fills the part of the page under the tabs
  async render(body, status = "") {
    this._body = body;
    if (!this._store) body.replaceChildren(create("div", "notice", "…"));
    try {
      this._store = await this._page._call("browse");
    } catch (err) {
      console.error("View Assist plugins:", err);
      if (body === this._body) body.replaceChildren(create("div", "notice", this._text("plugins_browse_failed")));
      return;
    }
    if (body !== this._body || !body.isConnected) return;
    const plugin = this._store.plugins.find(({ name }) => name === this._shown);
    if (plugin) this._showPlugin(plugin, status);
    else this._showAll(status);
  }

  _createMessage(status) {
    const message = create("div", "hint", status);
    message.setAttribute("aria-live", "polite");
    return message;
  }

  _showAll(status) {
    this._shown = undefined;
    const message = this._createMessage(status);
    const search = create("input");
    search.type = "search";
    search.value = this._search;
    search.placeholder = this._text("plugins_search");
    search.setAttribute("aria-label", this._text("plugins_search"));
    const list = create("div");
    const update = () => {
      const words = this._search.toLowerCase().split(/\s+/).filter(Boolean);
      const found = this._store.plugins.filter((plugin) => {
        const text = [plugin.display_name, plugin.description, plugin.author, this._text(`plugin_category_${plugin.category}`)].join(" ").toLowerCase();
        return words.every((word) => text.includes(word));
      });
      const rows = this._page._createCategoryRows(found, ({ category }) => category, (plugin) => this._createRow(plugin, message));
      list.replaceChildren(...(rows.length ? rows : [create("div", "notice", this._text("plugins_browse_none"))]));
    };
    search.addEventListener("input", () => {
      this._search = search.value;
      update();
    });
    update();
    this._body.replaceChildren(...this._createLocalHint(), search, message, list);
    if (status) message.scrollIntoView({ block: "center" });
  }

  // So that a test copy is not mistaken for what everyone gets
  _createLocalHint() {
    return this._store.is_local ? [create("div", "warning", this._text("plugins_browse_local"))] : [];
  }

  _createRow(plugin, message) {
    const row = create("div", "item");
    row.append(this._createSummary(plugin, () => this._showPlugin(plugin)), ...this._createState(plugin), ...this._createInstall(plugin, message, "outlined"));
    return row;
  }

  // The picture and what the plugin is, which open the page about it
  _createSummary(plugin, onClick) {
    const open = create("button", "plugin-open");
    const text = create("span", "grow", plugin.display_name);
    const setup = this._page._createSetupBadge(plugin);
    if (setup.length) {
      const line = create("div", "requires");
      line.append(...setup);
      text.append(line);
    }
    text.append(create("span", "hint", plugin.description));
    if (plugin.examples.length) text.append(create("span", "hint", `\u201c${plugin.examples[0]}\u201d`));
    text.append(...this._page._createRequiredLine(plugin));
    open.append(this._createPicture(plugin, "plugin-thumb"), text);
    open.addEventListener("click", onClick);
    return open;
  }

  // An installed plugin's row in the other list
  createInstalledSummary(plugin, body) {
    const { author, version, category, integration } = plugin.content;
    const details = {
      ...plugin,
      author,
      version,
      category,
      integration,
      needs: plugin.needs.filter(({ type }) => type === "integration" || type === "card"),
      has_screenshot: Boolean(plugin.screenshot),
      is_local: true,
    };
    return this._createSummary(details, () => {
      this._body = body;
      this._showPlugin(details);
    });
  }

  // A screenshot is only asked for once, and there is an icon until it is there
  _createPicture(plugin, className) {
    const box = create("span", className);
    box.append(createIcon(CATEGORY_ICONS[plugin.category] ?? CATEGORY_ICONS.other));
    if (!plugin.has_screenshot) return box;
    const key = `${plugin.name} ${plugin.version} ${plugin.screenshot ?? ""}`;
    this._screenshots[key] ??= this._page._call("screenshot", { name: plugin.name, installed: Boolean(plugin.is_local) });
    this._screenshots[key].then(({ image, page }) => {
      if (page) {
        // What the preview showed, with its pictures in it
        const frame = createPreviewFrame(box);
        frame.tabIndex = -1;
        frame.setAttribute("aria-hidden", "true");
        frame.srcdoc = createPreviewPage(page.html, page, "data:");
        box.classList.add("page");
        box.replaceChildren(frame);
        return;
      }
      const picture = create("img");
      picture.alt = "";
      picture.src = `data:image/png;base64,${image}`;
      box.replaceChildren(picture);
    }).catch((err) => {
      console.error("View Assist plugins:", err);
      delete this._screenshots[key];
    });
    return box;
  }

  _createState(plugin) {
    if (plugin.is_local) return this._page._createBadges(plugin);
    if (plugin.is_taken) return [create("span", "badge fixed", this._text("plugin_own"))];
    if (!plugin.installed_version) return [create("span", "badge fixed", this._text("plugin_official"))];
    const badges = [create("span", "badge done fixed", this._text("plugin_installed"))];
    if (plugin.has_update) badges.push(create("span", "badge own fixed", this._text("plugin_update_available", { version: plugin.version })));
    return badges;
  }

  _createInstall(plugin, message, className) {
    if (plugin.is_local || plugin.is_taken || (plugin.installed_version && !plugin.has_update)) return [];
    const label = this._text(plugin.has_update ? "plugin_update" : "plugin_install");
    const button = create("button", className, label);
    button.setAttribute("aria-label", `${label}: ${plugin.display_name}`);
    button.addEventListener("click", () => this._change("install", { name: plugin.name, version: plugin.version }, button, message,
      this._text(plugin.has_update ? "plugin_updated" : "plugin_install_done", { name: plugin.display_name })));
    return [button];
  }

  // Installs or removes a plugin, and shows how it is then
  async _change(command, data, button, message, done) {
    const body = this._body;
    button.disabled = true;
    message.classList.remove("error");
    message.textContent = this._text(command === "install" ? "plugin_installing" : "saving");
    try {
      await this._page._call(command, data);
      await this._page._load();
    } catch (err) {
      console.error("View Assist plugins:", err);
      message.classList.add("error");
      message.textContent = `${this._text("plugin_install_failed")}: ${err.code === "invalid_plugin" ? JSON.parse(err.message).message : getMessage(err)}`;
      message.scrollIntoView({ block: "center" });
      button.disabled = false;
      return;
    }
    if (body !== this._body || !body.isConnected) return;
    this._page._showCount?.();
    const installed = command === "install" && this._page._info.plugins.find(({ name }) => name === data.name);
    const isUnfinished = installed && installed.enabled && !installed.is_ready;
    await this.render(body, isUnfinished ? `${done}. ${this._text("plugin_finish_setup")}` : done);
  }

  // What the user has to get and fill in, before it is installed
  _createFillIn({ fill_in: items, needs_key: needsKey, is_filled_in: isFilledIn }) {
    if (!items.length) return [];
    const box = create("div", isFilledIn ? "needs" : "warning needs");
    const title = isFilledIn ? "plugin_fill_in_done" : needsKey ? "plugin_fill_in_key" : "plugin_fill_in_details";
    box.append(create("div", "", this._text(title)), ...items.map((item) => {
      const row = create("div", "item");
      const text = create("div", "grow", item.name);
      if (item.description) text.append(createLinkedText("hint", item.description));
      row.append(createIcon(item.is_key ? "mdi:key-variant" : "mdi:form-textbox"), text);
      return row;
    }));
    return [box];
  }

  // The page about a plugin, either one to install or one that is there
  _showPlugin(plugin, status) {
    if (!plugin.is_local) this._shown = plugin.name;
    const isThere = plugin.is_local || plugin.installed_version;
    const message = this._createMessage(status);
    const title = create("div", "title");
    const back = createIconButton("mdi:arrow-left", this._text("plugins_browse_back"), () => {
      if (plugin.is_local) this._page._showList();
      else this._showAll();
    });
    title.append(back, create("h2", "", plugin.display_name), ...this._page._createSetupBadge(plugin), ...this._createState(plugin), ...this._createInstall(plugin, message, "primary"));
    if (isThere || plugin.is_taken) {
      const open = create("button", "outlined", this._text("plugin_open"));
      open.addEventListener("click", () => this._page._openNamed(plugin.name));
      title.append(open);
    }

    const about = create("div", "plugin-about");
    const text = create("div", "grow", plugin.description);
    text.append(create("div", "hint", this._text("plugin_by", { version: plugin.installed_version ?? plugin.version, author: plugin.author })));
    if (plugin.examples.length) text.append(create("h3", "", this._text("plugin_say")), ...plugin.examples.map((example) => create("div", "hint", example)));
    about.append(this._createPicture(plugin, "plugin-shot"), text);

    const parts = [title, message, ...this._createFillIn(plugin), about];
    if (plugin.is_taken) parts.push(create("div", "warning", this._text("plugin_taken")));
    if (plugin.needs.length) {
      const rows = plugin.needs.map((need) => {
        const row = create("div", "item");
        const label = create("div", "grow", need.name);
        label.append(create("div", "hint", this._text(`plugin_type_${need.type}`)));
        const isReady = need.status === "ready";
        row.append(label, create("span", isReady ? "badge done fixed" : "badge fixed", this._text(isReady ? "plugin_installed" : `plugin_need_${need.status}`)));
        if (!isReady) row.append(this._page._createNeedLinks(need));
        return row;
      });
      const box = create("div", "needs");
      box.append(create("h3", "", this._text("plugin_requires_title")), ...rows);
      parts.push(box);
    }
    const addList = (label, values) => {
      if (values.length) parts.push(create("h3", "", this._text(label)), ...values.map((value) => create("div", "hint", value)));
    };
    const integration = plugin.integration && (plugin.needs.find(({ id }) => id === plugin.integration)?.name ?? plugin.integration);
    addList("plugin_gets_data", [integration, ...plugin.websites].filter(Boolean));
    if (!isThere && !plugin.is_taken) addList("plugin_will_ask", [
      plugin.action && `${this._text("plugin_permission_action")} ${plugin.action}`,
      plugin.has_view && this._text("plugin_will_add_view"),
    ].filter(Boolean));
    if (plugin.installed_version && !plugin.is_local) {
      const question = create("div");
      const remove = create("button", "outlined", this._text("plugin_uninstall"));
      remove.addEventListener("click", () => {
        this._page._question = question;
        this._page._ask("plugin_uninstall_ask", "plugin_uninstall", () => this._change("uninstall", { name: plugin.name }, remove, message,
          this._text("plugin_uninstalled", { name: plugin.display_name })));
      });
      const actions = create("div", "actions");
      actions.append(remove);
      parts.push(question, actions);
    }
    this._body.replaceChildren(...(plugin.is_local ? [] : this._createLocalHint()), ...parts);
    title.scrollIntoView({ block: "nearest" });
  }
}

// Shows a satellite display, live and for viewing only. The height is a part of the window
// Without a maximum height, part of the window, the screen is fitted inside its box
function createMirrorScreen(panel, device, maxHeight, onUpdate) {
  const status = create("div", "warning");
  status.setAttribute("role", "status");

  const box = create("div", "mirror-box");
  const screen = create("div", "mirror-screen");
  const frame = createMirrorFrame(device);
  frame.title = panel._text("mirroring", { name: device.title });
  frame.inert = true;
  frame.allow = "autoplay 'none'; camera 'none'; microphone 'none'";
  frame.src = device.path || DASHBOARD_PATH;
  screen.append(frame);
  box.append(screen);

  let size;
  const fit = () => {
    const { width, height } = size;
    const scale = Math.min(box.clientWidth / width, (maxHeight ? window.innerHeight * maxHeight : box.clientHeight) / height);
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    frame.style.transform = `scale(${scale})`;
    screen.style.width = `${width * scale}px`;
    screen.style.height = `${height * scale}px`;
  };
  const update = ({ connected, screen: known }) => {
    size = known ?? MIRROR_SIZE;
    status.hidden = connected;
    status.textContent = connected ? "" : panel._text("mirror_lost", { name: device.title });
    screen.classList.toggle("lost", !connected);
    fit();
    onUpdate?.(connected);
  };
  const listener = ({ source, origin, data }) => {
    if (source === frame.contentWindow && origin === window.location.origin && data?.type === "view-assist-mirror") update(data);
  };
  window.addEventListener("message", listener);
  const observer = new ResizeObserver(fit);
  update(device);
  observer.observe(box);
  return {
    box,
    elements: [status, box, create("div", "hint", panel._text("mirror_hint"))],
    stop: () => {
      window.removeEventListener("message", listener);
      observer.disconnect();
      frame.remove();
    },
  };
}

// Shows what is on a satellite display. The frame follows the satellite by itself, and
// cannot be used to change anything
class MirrorPage {
  constructor(panel) {
    this._panel = panel;
  }

  _text(key, values) {
    return this._panel._text(key, values);
  }

  render(main) {
    this._page = create("div", "mockup");
    main.append(this._page);
    const entry = this._panel._entries.find((item) => item.entry_id === this._chosen);
    if (!entry) this._page.append(create("div", "notice", this._text("load_failed")));
    else if (entry.preview === "voice") this._startVoice(entry);
    else this._start(entry);
  }

  // Sets the satellite that is shown when the page is opened
  choose(entryId) {
    this._chosen = entryId;
  }

  _start(entry) {
    const stop = this._createBar("mirroring", "mirror_stop", entry);
    this._page.append(
      this._panel._createState(entry), this._panel._createLiveScreen(entry, 0.7), this._createCommand(entry, DISPLAY_EXAMPLES)
    );
    stop.focus();
  }

  _startVoice(entry) {
    const done = this._createBar("command_trying", "command_done", entry);
    const speaker = create("div", "speaker");
    speaker.append(this._panel._createFigure(entry), this._panel._createState(entry));
    this._page.append(speaker, this._createCommand(entry, VOICE_EXAMPLES));
    done.focus();
  }

  _createBar(title, label, entry) {
    const bar = create("div", "mirror-bar");
    const button = create("button", "outlined", this._text(label));
    button.addEventListener("click", () => this._panel._openPage("welcome"));
    bar.append(create("span", "", this._text(title, { name: entry.title })), button);
    this._page.append(bar);
    return button;
  }

  // Runs commands on the satellite as if they were said to it
  _createCommand({ entry_id: entryId, title }, examples) {
    const section = create("section", "command");
    const reply = create("p", "reply");
    reply.setAttribute("aria-live", "polite");
    const input = create("input");
    input.setAttribute("aria-label", this._text("command_type"));
    input.placeholder = this._text("command_type");
    const send = create("button", "primary fixed", this._text("command_send"));
    const chips = examples.map((example) => {
      const phrase = this._text(`command_${example}`);
      const button = create("button", "outlined", phrase);
      button.type = "button";
      button.addEventListener("click", () => run(phrase));
      return button;
    });

    const show = (text, failed = false) => {
      reply.textContent = text;
      reply.classList.toggle("failed", failed);
    };
    const run = async (command) => {
      const buttons = [send, ...chips];
      buttons.forEach((button) => (button.disabled = true));
      show(this._text("command_running", { command }));
      try {
        const result = await this._panel._call({ type: `${DOMAIN}/settings/run_command`, entry_id: entryId, command });
        const fallback = this._text(result.worked ? "command_worked" : "command_failed");
        show(`“${command}”: ${result.reply || fallback}`, !result.worked);
      } catch (err) {
        console.error("View Assist command:", err);
        show(err.code === "not_connected" ? this._text("test_not_connected", { satellite: title }) : this._text("command_failed"), true);
      }
      buttons.forEach((button) => (button.disabled = false));
    };

    const form = create("form", "line");
    form.append(input, send);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const command = input.value.trim();
      if (command && !send.disabled) run(command);
    });
    const list = create("div", "examples");
    list.append(...chips);
    section.append(create("h3", "", this._text("command_title")), create("div", "hint", this._text("command_intro", { name: title })), list, form, reply);
    return section;
  }
}

// Turns the intents of View Assist on or off. Unsaved changes are kept while another
// page of the panel is shown
const SATELLITE_TYPES = {
  group_displays: [
    ["vaca", "mdi:tablet"],
    ["view_audio", "mdi:monitor"],
  ],
  group_voice: [["audio_only", "mdi:microphone"]],
};
const SETUP_INTERVAL = 3000;
const APP_PATH = "/va-app";
const APP_GUIDE = "https://github.com/msp1974/ViewAssist_Companion_App/wiki/Getting-Started";
const APP_DEVICES = "https://github.com/msp1974/ViewAssist_Companion_App#-device-compatibility";
const DISPLAY_GUIDES = "https://dinki.github.io/View-Assist/docs/viewassist-setup/display-devices";
const CHECK_ICONS = { done: "mdi:check-circle", waiting: "mdi:timer-sand", problem: "mdi:alert-circle" };

// Leads through the setup of a satellite, step by step for each type of device
class AddSatellitePage {
  constructor(panel) {
    this._panel = panel;
  }

  _text(key, values) {
    return this._panel._text(key, values);
  }

  render(main, isFirst = false) {
    this._isFirst = isFirst;
    this._page = create("div", isFirst ? "setup" : "mockup setup");
    main.append(this._page);
    this._showTypes();
    this._refresh();
    const timer = setInterval(() => {
      if (!document.hidden) this._refresh();
    }, SETUP_INTERVAL);
    this._panel._stops.push(() => {
      clearInterval(timer);
      this._cancel();
      this._page = this._update = undefined;
    });
  }

  // What is ready in Home Assistant, and the devices it can reach
  async _refresh() {
    if (this._isRefreshing) return;
    this._isRefreshing = true;
    try {
      this._info = await this._panel._hass.callWS({ type: `${DOMAIN}/onboarding/get` });
      this._update?.();
    } catch (err) {
      // Home Assistant may be restarting. The next try is soon
      console.debug("View Assist setup:", err);
    }
    this._isRefreshing = false;
  }

  // Home Assistant keeps a setup that was started until it is finished or cancelled
  _cancel() {
    this._choice = undefined;
    if (this._flowId) this._drop(this._flowId);
    this._flowId = undefined;
  }

  _drop(flowId) {
    this._panel._hass.callApi("DELETE", `config/config_entries/flow/${flowId}`).catch((err) => console.debug("View Assist setup:", err));
  }

  _send(data) {
    return this._panel._hass.callApi("POST", `config/config_entries/flow/${this._flowId}`, data);
  }

  // Starts the setup of a type. The result is its form, or nothing if the page was left
  async _open(type) {
    this._cancel();
    const choice = (this._choice = {});
    const { flow_id: flowId } = await this._panel._hass.callApi("POST", "config/config_entries/flow", { handler: DOMAIN });
    if (choice !== this._choice) {
      this._drop(flowId);
      return undefined;
    }
    this._flowId = flowId;
    const step = await this._send({ type });
    if (choice !== this._choice) return undefined;
    if (step.type !== "form") throw new Error(step.reason || step.type);
    return step;
  }

  async _finish(values) {
    const choice = this._choice;
    const step = await this._send(values);
    if (step.type !== "create_entry") throw new Error(step.reason || step.type);
    const isOpen = choice === this._choice;
    if (isOpen) this._flowId = undefined;
    const entry = await this._panel._loadAdded(step.result.entry_id, isOpen);
    if (isOpen && entry) this._showDone(entry);
  }

  // Shows a page of the setup. A step has a number, and buttons to go back and on
  _show({ title, intro, step, back, next, nextText }, ...content) {
    this._cancel();
    this._update = undefined;
    this._panel._selectors = [];
    const heading = create(this._isFirst ? "h3" : "h2", "", title);
    heading.tabIndex = -1;
    const parts = [heading];
    if (step) {
      const bar = create("div", "progress");
      for (let i = 1; i <= step[1]; i++) bar.append(create("i", i <= step[0] ? "on" : ""));
      parts.unshift(bar, create("div", "hint", this._text("setup_step", { step: step[0], total: step[1] })));
    }
    if (intro) parts.push(create("p", "intro", intro));
    parts.push(...content);
    this._status = create("span", "status");
    this._status.setAttribute("aria-live", "polite");
    if (back || next) {
      const footer = create("footer");
      footer.append(this._status);
      if (back) footer.append(this._createButton(this._text("setup_back"), back));
      if (next) {
        this._next = this._createButton(nextText ?? this._text("setup_next"), next, "primary");
        footer.append(this._next);
      }
      parts.push(footer);
    }
    this._page.replaceChildren(...parts);
    if (step) heading.focus();
  }

  _setStatus(text = "", failed = false) {
    this._status.className = failed ? "status failed" : "status";
    this._status.textContent = text;
  }

  _createButton(text, onClick, className = "outlined") {
    const button = create("button", className, text);
    button.addEventListener("click", onClick);
    return button;
  }

  _createLink(text, href) {
    const link = create("a", "", text);
    link.href = href;
    link.target = "_blank";
    link.rel = "noreferrer";
    return link;
  }

  _createDetails(title, ...content) {
    const details = create("details");
    details.append(create("summary", "", title), ...content);
    return details;
  }

  _createCheck(state, text, ...actions) {
    const row = create("div", `item check ${state}`);
    row.append(createIcon(CHECK_ICONS[state]), create("div", "", text), ...actions);
    return row;
  }

  // A part of the page that is made again when what it shows has changed
  _createLive(getData, createRows) {
    const box = create("div");
    box.setAttribute("aria-live", "polite");
    let shown;
    const update = () => {
      const data = this._info && getData(this._info);
      if (box.childNodes.length && same(data, shown)) return;
      shown = data;
      box.replaceChildren(...(data === undefined ? [create("div", "hint", "…")] : createRows(data)));
    };
    // The caller runs it when the page is shown
    this._update = update;
    return box;
  }

  // The address that a device at home can open. The one in use here may be the one for outside
  _getAddress(path) {
    const { hostname, origin } = location;
    const isLocal = /^(10|127|192\.168|172\.(1[6-9]|2\d|3[01]))\.|\.(local|lan|home|internal)$|^[^.]+$/.test(hostname) && hostname !== "localhost";
    return `${isLocal ? origin : (this._info?.local_url ?? origin)}${path}`;
  }

  _createAddress(url) {
    const row = create("div", "address");
    const text = create("div", "code", url.replace(/^http:\/\//, ""));
    const code = create("ha-selector");
    code.hass = this._panel._hass;
    code.selector = { qr_code: { data: url, scale: 4, error_correction_level: "medium" } };
    this._panel._selectors.push(code);
    const scan = create("div", "scan");
    scan.append(code, create("div", "hint", this._text("setup_scan")));
    row.append(text, scan);
    return row;
  }

  _createList(...keys) {
    const list = create("ol");
    list.append(...keys.map((key) => create("li", "", this._text(key))));
    return list;
  }

  _showTypes() {
    const start = { vaca: () => this._startApp(), view_audio: () => this._showScreen(), audio_only: () => this._showVoice() };
    const createType = ([type, icon]) => {
      const isRecommended = type === "vaca";
      const button = this._createButton("", start[type], isRecommended ? "outlined recommended" : "outlined");
      const text = create("div");
      const title = create("div", "", this._text(`setup_type_${type}`));
      if (isRecommended) title.append(" ", create("span", "badge own", this._text("setup_recommended")));
      text.append(title, create("div", "hint", this._text(`setup_type_${type}_hint`)));
      button.append(createIcon(icon), text);
      return button;
    };
    const groups = Object.entries(SATELLITE_TYPES).flatMap(([group, types]) => {
      const choices = create("div", "setup-types");
      choices.append(...types.map(createType));
      return [create(this._isFirst ? "h4" : "h3", "", this._text(group)), choices];
    });
    this._show({ title: this._text(this._isFirst ? "setup_first" : "add_satellite"), intro: this._text(this._isFirst ? "setup_first_intro" : "satellite_type") }, ...groups);
  }

  // A device with the companion app

  async _startApp() {
    if (!this._info) await this._refresh();
    if (!this._page) return;
    const { vaca, found = [], devices = [] } = this._info ?? {};
    // The app is already running on a device
    if (vaca === "ready" && (found.length || devices.length)) this._showConnect();
    else this._showReady();
  }

  _showReady() {
    let isAsking = false;
    let work;
    let failed = "";
    const live = this._createLive(
      ({ has_voice, vaca, can_install }) => ({ has_voice, vaca, can_install, isAsking, work, failed }),
      ({ has_voice: hasVoice, vaca, can_install: canInstall }) => {
        const voice = hasVoice
          ? this._createCheck("done", this._text("setup_voice_ready"))
          : this._createCheck("problem", this._text("setup_voice_missing"), this._createButton(this._text("setup_voice_open"), () => navigate("/config/voice-assistants/assistants")));
        return [voice, ...createApp(vaca, canInstall)];
      }
    );
    const update = this._update;
    const set = (values) => {
      ({ isAsking = false, work, failed = "" } = values);
      update();
    };
    const install = async () => {
      set({ work: "installing" });
      try {
        await this._panel._hass.callWS({ type: `${DOMAIN}/onboarding/install_vaca` });
        await this._refresh();
        set({});
      } catch (err) {
        console.error("View Assist setup:", err);
        set({ failed: "setup_app_install_failed" });
      }
    };
    const restart = async () => {
      set({ work: "restarting" });
      try {
        await this._panel._hass.callService("homeassistant", "restart");
      } catch (err) {
        // The connection can end before the answer comes. A refused restart has its own code
        if (err?.code === undefined || typeof err.code === "number") return;
        console.error("View Assist setup:", err);
        set({ failed: "setup_restart_failed" });
      }
    };
    const createApp = (vaca, canInstall) => {
      this._setStatus("");
      const error = create("div", "error", failed && this._text(failed));
      if (vaca === "ready") return [this._createCheck("done", this._text("setup_app_ready"))];
      if (work) return [this._createCheck("waiting", this._text(`setup_app_${work}`))];
      if (vaca === "missing") {
        if (canInstall) return [this._createCheck("problem", this._text("setup_app_missing"), this._createButton(this._text("setup_install"), install, "primary")), error];
        const row = this._createCheck("problem", this._text("setup_app_missing_manual"));
        row.append(this._createLink(this._text("setup_guide"), APP_GUIDE));
        return [row];
      }
      if (!isAsking) return [this._createCheck("problem", this._text("setup_app_restart"), this._createButton(this._text("setup_restart"), () => set({ isAsking: true }), "primary")), error];
      return [
        this._createCheck("problem", this._text("setup_restart_ask"),
          this._createButton(this._text("setup_cancel"), () => set({})),
          this._createButton(this._text("setup_restart"), restart, "primary")),
      ];
    };
    this._show({
      title: this._text("setup_ready"),
      intro: this._text("setup_ready_intro"),
      step: [1, 4],
      back: () => this._showTypes(),
      next: () => {
        if (this._info?.vaca === "ready") this._showApp();
        else this._setStatus(this._text("setup_app_needed"), true);
      },
    }, live);
    this._update = update;
    update();
  }

  _showApp() {
    const show = this._createDetails(this._text("setup_echo"), create("p", "hint", this._text("setup_echo_hint")), this._createLink(this._text("setup_devices"), APP_DEVICES));
    const other = this._createDetails(this._text("setup_no_browser"), create("p", "hint", this._text("setup_no_browser_hint")), this._createLink(this._text("setup_guide"), APP_GUIDE));
    this._show(
      {
        title: this._text("setup_app"),
        intro: this._text("setup_app_intro"),
        step: [2, 4],
        back: () => this._showReady(),
        next: () => this._showConnect(),
        nextText: this._text("setup_app_open"),
      },
      this._createAddress(this._getAddress(APP_PATH)),
      this._createList("setup_app_1", "setup_app_2", "setup_app_3"),
      show,
      other
    );
  }

  _showConnect() {
    let isBusy = false;
    const connect = async (start) => {
      if (isBusy) return;
      isBusy = true;
      const page = this._page.firstChild;
      this._setStatus(this._text("setup_connecting"));
      try {
        const step = await start();
        if (step.type !== "create_entry") throw new Error(step.reason || Object.values(step.errors ?? {})[0] || step.type);
        if (page === this._page?.firstChild) this._showName(step.result.entry_id);
      } catch (err) {
        console.error("View Assist setup:", err);
        if (page === this._page?.firstChild) this._setStatus(this._text("setup_connect_failed"), true);
      }
      isBusy = false;
    };
    const createRow = (name, hint, text, onClick) => {
      const row = create("div", "item");
      const label = create("div", "", name);
      label.append(create("div", "hint", hint));
      const button = this._createButton(text, onClick, "primary");
      button.setAttribute("aria-label", `${text}: ${name}`);
      row.append(createIcon("mdi:tablet"), label, button);
      return row;
    };
    const live = this._createLive(
      ({ found, devices }) => ({ found, devices: devices.map(({ entry_id, name }) => ({ entry_id, name })) }),
      ({ found, devices }) => {
        if (!found.length && !devices.length) return [this._createCheck("waiting", this._text("setup_looking"))];
        return [
          ...found.map(({ flow_id: flowId, name }) =>
            createRow(name, this._text("setup_found"), this._text("setup_connect"), () =>
              connect(() => this._panel._hass.callApi("POST", `config/config_entries/flow/${flowId}`, {})))),
          ...devices.map(({ entry_id: entryId, name }) =>
            createRow(name, this._text("setup_known"), this._text("setup_continue"), () => this._showName(entryId))),
        ];
      }
    );
    const update = this._update;

    const address = create("input");
    address.placeholder = "192.168.1.50:10800";
    address.setAttribute("aria-label", this._text("setup_address"));
    const line = create("div", "line");
    line.append(address, this._createButton(this._text("setup_connect"), () => {
      const [, host, port] = address.value.trim().match(/^([^\s:/]+):(\d{1,5})$/) ?? [];
      if (!host) {
        this._setStatus(this._text("setup_address_wrong"), true);
        return;
      }
      connect(async () => {
        const { flow_id: flowId } = await this._panel._hass.callApi("POST", "config/config_entries/flow", { handler: "vaca" });
        try {
          const step = await this._panel._hass.callApi("POST", `config/config_entries/flow/${flowId}`, { host, port: Number(port) });
          if (step.type === "form") this._drop(flowId);
          return step;
        } catch (err) {
          this._drop(flowId);
          throw err;
        }
      });
    }));
    this._show(
      { title: this._text("setup_connect_title"), intro: this._text("setup_connect_intro"), step: [3, 4], back: () => this._showApp() },
      live,
      this._createDetails(this._text("setup_not_found"), create("p", "hint", this._text("setup_not_found_hint")), line)
    );
    this._update = update;
    update();
  }

  _showName(entryId) {
    const getDevice = () => this._info?.devices.find((device) => device.entry_id === entryId);
    const live = this._createLive(
      () => ({ isConnected: Boolean(getDevice()?.is_connected), isSignedIn: Boolean(getDevice()?.is_signed_in) }),
      ({ isConnected, isSignedIn }) => [
        this._createCheck(isConnected ? "done" : "waiting", this._text(isConnected ? "setup_connected" : "setup_connecting")),
        this._createCheck(isSignedIn ? "done" : "waiting", this._text(isSignedIn ? "setup_signed_in" : "setup_sign_in")),
      ]
    );
    const update = this._update;
    const label = create("label", "field");
    const name = create("input");
    name.placeholder = this._text("setup_name_example");
    const error = create("div", "error");
    error.setAttribute("aria-live", "polite");
    name.addEventListener("input", () => (error.textContent = ""));
    label.append(create("span", "label", this._text("setup_name")), name);

    const area = create("ha-selector");
    area.hass = this._panel._hass;
    area.selector = { area: {} };
    area.setAttribute("aria-label", this._text("setup_area"));
    let isAreaChosen = false;
    area.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      isAreaChosen = true;
      area.value = event.detail.value;
    });
    const showArea = () => {
      if (!isAreaChosen) area.value = this._panel._hass.devices[getDevice()?.device_id]?.area_id ?? undefined;
    };
    const areaField = create("div", "field");
    areaField.append(create("span", "label", this._text("setup_area")), area);
    this._show(
      {
        title: this._text("setup_name_title"),
        step: [4, 4],
        back: () => this._showConnect(),
        nextText: this._text("setup_finish"),
        next: async () => {
          const value = name.value.trim();
          if (!value) {
            error.textContent = this._text("satellite_required");
            name.focus();
            return;
          }
          const device = getDevice();
          if (!device) {
            this._setStatus(this._text("setup_wait"), true);
            return;
          }
          const next = this._next;
          next.disabled = true;
          this._setStatus(this._text("satellite_adding"));
          try {
            // The device of the companion app has a name of its own, which says little to the user
            await this._panel._hass.callWS({
              type: "config/device_registry/update",
              device_id: device.device_id,
              name_by_user: value,
              ...(isAreaChosen && { area_id: area.value || null }),
            });
            if (await this._open("vaca")) await this._finish({ name: value, device: device.device_id });
          } catch (err) {
            console.error("View Assist setup:", err);
            next.disabled = false;
            if (next.isConnected) this._setStatus(this._text("satellite_add_failed"), true);
          }
        },
      },
      live,
      label,
      error,
      areaField
    );
    this._panel._selectors.push(area);
    this._update = () => {
      update();
      showArea();
    };
    this._update();
    this._refresh();
  }

  // A screen with another app or a browser

  _showScreen() {
    const createGuide = (app) => this._createDetails(this._text(`setup_${app}`), create("p", "hint", this._text(`setup_${app}_hint`)), this._createLink(this._text("setup_guide"), `${DISPLAY_GUIDES}/${app === "fully" ? "fully-kiosk" : app}`));
    this._show(
      {
        title: this._text("setup_screen"),
        intro: this._text("setup_screen_intro"),
        step: [1, 3],
        back: () => this._showTypes(),
        next: () => this._showScreens(),
      },
      this._createAddress(this._getAddress(DASHBOARD_PATH)),
      this._createList("setup_screen_1", "setup_screen_2", "setup_screen_3"),
      createGuide("fully"),
      createGuide("wallpanel")
    );
  }

  _showScreens() {
    const own = localStorage.getItem("view_assist_browser_id");
    const live = this._createLive(
      ({ screens }) => screens,
      (screens) => {
        if (!screens.length) return [this._createCheck("waiting", this._text("setup_screens_none"))];
        return [...screens.filter((id) => id !== own), ...screens.filter((id) => id === own)].map((id) => {
          const row = create("div", "item");
          const label = create("div");
          label.append(create("div", "code", id));
          if (id === own) label.append(create("div", "hint", this._text("setup_this_browser")));
          const button = this._createButton(this._text("setup_choose"), () => this._showForm("view_audio", { display_device: id }, [3, 3], () => this._showScreens()), id === own ? "outlined" : "primary");
          button.setAttribute("aria-label", `${this._text("setup_choose")}: ${id}`);
          row.append(createIcon("mdi:monitor"), label, button);
          return row;
        });
      }
    );
    const update = this._update;
    this._show({ title: this._text("setup_screens"), intro: this._text("setup_screens_intro"), step: [2, 3], back: () => this._showScreen() }, live);
    this._update = update;
    update();
  }

  // A device without a screen

  _showVoice() {
    const live = this._createLive(
      ({ voice_devices }) => voice_devices,
      (devices) => {
        if (!devices.length) return [this._createCheck("waiting", this._text("setup_voice_none"), this._createButton(this._text("setup_devices_open"), () => navigate("/config/integrations/dashboard")))];
        return devices.map((device) => {
          const row = create("div", "item");
          const label = create("div", "", device.name);
          label.append(create("div", "hint", this._text(device.is_connected ? "status_connected" : "status_disconnected")));
          const player = device.media_player;
          const values = { mic_device: device.entity_id, ...(player && { mediaplayer_device: player, musicplayer_device: player }) };
          const button = this._createButton(this._text("setup_choose"), () => this._showForm("audio_only", values, [2, 2], () => this._showVoice()), "primary");
          button.setAttribute("aria-label", `${this._text("setup_choose")}: ${device.name}`);
          row.append(createIcon("mdi:microphone"), label, button);
          return row;
        });
      }
    );
    const update = this._update;
    this._show({ title: this._text("setup_voice"), intro: this._text("setup_voice_intro"), step: [1, 2], back: () => this._showTypes() }, live);
    this._update = update;
    update();
  }

  // The settings of a device, with what is already known filled in
  async _showForm(type, known, step, back) {
    const values = { ...known };
    const box = create("div", "", "…");
    let schema = [];
    const errors = {};
    this._show(
      {
        title: this._text("setup_form"),
        intro: this._text(`setup_form_${type}`),
        step,
        back,
        nextText: this._text("setup_finish"),
        next: async () => {
          const missing = schema.filter(({ name, required }) => required && !values[name]);
          schema.forEach(({ name }) => (errors[name].textContent = missing.some((field) => field.name === name) ? this._text("satellite_required") : ""));
          this._setStatus();
          if (missing.length) {
            errors[missing[0].name].scrollIntoView({ block: "center" });
            return;
          }
          const next = this._next;
          next.disabled = true;
          this._setStatus(this._text("satellite_adding"));
          try {
            await this._finish(values);
          } catch (err) {
            console.error("View Assist setup:", err);
            next.disabled = false;
            if (next.isConnected) this._setStatus(this._text("satellite_add_failed"), true);
          }
        },
      },
      box
    );
    const next = this._next;
    next.disabled = true;
    try {
      const form = await this._open(type);
      if (!form) return;
      schema = form.data_schema;
      box.replaceChildren(...schema.map((field) => {
        errors[field.name] = create("div", "error");
        return this._createRow(field, values, errors[field.name]);
      }));
      next.disabled = false;
    } catch (err) {
      if (!box.isConnected) return;
      console.error("View Assist setup:", err);
      box.replaceChildren(create("div", "error", this._text("satellite_form_failed")));
    }
  }

  _createRow({ name, required, selector }, values, error) {
    const label = `component.${DOMAIN}.config.step.options`;
    const title = this._panel._hass.localize(`${label}.data.${name}`) || name;
    const row = create("div", "row");
    const text = create("div");
    text.append(create("div", "", title));
    const hint = this._panel._hass.localize(`${label}.data_description.${name}`);
    if (hint) text.append(create("div", "hint", hint));
    text.append(error);
    const element = create("ha-selector");
    element.hass = this._panel._hass;
    // The name has no selector of its own
    element.selector = selector ?? { text: {} };
    element.required = Boolean(required);
    element.value = values[name];
    element.setAttribute("aria-label", title);
    element.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      const value = event.detail.value;
      element.value = value;
      const used = typeof value === "string" ? value.trim() : value;
      if (used) values[name] = used;
      else delete values[name];
      error.textContent = "";
    });
    this._panel._selectors.push(element);
    row.append(text, element);
    return row;
  }

  _showDone(entry) {
    const isVoice = entry.preview === "voice";
    const examples = create("ul");
    examples.append(...["weather", "timer"].map((key) => create("li", "", `\u201c${this._text(`command_${key}`)}\u201d`)));
    const actions = create("div", "actions");
    actions.append(
      this._createButton(this._text("setup_another"), () => this._showTypes()),
      this._createButton(this._text("setup_open"), () => this._panel._openEntry(entry), "primary")
    );
    this._isFirst = false;
    this._show({ title: this._text("setup_done", { name: entry.title }), intro: this._text(isVoice ? "setup_done_voice" : "setup_done_display") }, examples, actions);
    this._page.firstChild.focus();
  }
}

class IntentsPage {
  constructor(panel) {
    this._panel = panel;
    this._changes = {};
  }

  get isDirty() {
    return Object.keys(this._changes).length > 0;
  }

  async render(main) {
    const page = (this._page = create("div", "mockup"));
    main.append(page);
    page.append(create("div", "notice", "…"));
    try {
      this._info = await this._call("get");
    } catch (err) {
      console.error("View Assist intents:", err);
      page.replaceChildren(create("div", "notice", this._text("load_failed")));
      return;
    }
    if (page === this._page) this._show();
  }

  _text(key, values) {
    return this._panel._text(key, values);
  }

  _call(command, data) {
    return this._panel._call({ type: `${DOMAIN}/intents/${command}`, ...data });
  }

  _isOn(intent) {
    return this._changes[intent.key] ?? intent.enabled;
  }

  _show(status) {
    const { intents, is_voice_on: isVoiceOn } = this._info;
    this._count = create("div", "hint");
    this._status = create("span", "status");
    this._status.setAttribute("aria-live", "polite");
    this._discardButton = create("button", "", this._text("discard"));
    this._discardButton.addEventListener("click", () => {
      this._changes = {};
      this._show();
    });
    this._saveButton = create("button", "primary", this._text("save"));
    this._saveButton.addEventListener("click", () => this._save());
    const footer = create("footer");
    footer.append(this._status, this._discardButton, this._saveButton);

    this._page.replaceChildren(create("h2", "", this._text("intents")), create("div", "intro", this._text("intents_intro")));
    if (!isVoiceOn) this._page.append(create("div", "warning", this._text("intents_voice_off")));
    this._page.append(this._count, ...intents.map((intent) => this._createRow(intent)), footer);
    this._updateStatus(status);
  }

  _createRow(intent) {
    const row = create("div");
    const text = create("div", "grow", intent.name);
    if (intent.example) text.append(create("div", "hint", `\u201c${intent.example}\u201d`));
    const note = create("span", "hint fixed");
    const update = () => {
      const isOn = this._isOn(intent);
      row.className = isOn ? "item" : "item off";
      note.textContent = isOn ? "" : this._text(intent.has_built_in ? "intent_built_in" : "intent_off");
    };
    update();
    const toggle = createSwitch(intent.name, this._isOn(intent), (isOn) => {
      if (isOn === intent.enabled) delete this._changes[intent.key];
      else this._changes[intent.key] = isOn;
      update();
      this._updateStatus();
    });
    row.append(text, note, toggle);
    return row;
  }

  _updateStatus(key, failed = false) {
    const { intents } = this._info;
    this._count.textContent = this._text("intents_count", {
      count: intents.filter((intent) => this._isOn(intent)).length,
      total: intents.length,
    });
    this._status.textContent = this._text(key ?? (this.isDirty ? "unsaved" : "no_changes"));
    this._status.classList.toggle("failed", failed);
    this._saveButton.disabled = this._discardButton.disabled = !this.isDirty || Boolean(this._saving);
    this._page.querySelectorAll("button.switch").forEach((button) => (button.disabled = Boolean(this._saving)));
  }

  async _save() {
    const disabled = this._info.intents.filter((intent) => !this._isOn(intent)).map(({ key }) => key);
    this._saving = true;
    this._updateStatus("saving");
    try {
      await this._call("save", { disabled });
    } catch (err) {
      console.error("View Assist intents:", err);
      this._saving = false;
      this._updateStatus("save_failed", true);
      return;
    }
    this._saving = false;
    this._info.intents.forEach((intent) => (intent.enabled = this._isOn(intent)));
    this._changes = {};
    this._show("saved");
  }
}

// The list of plugins, and the page that edits one. An unsaved draft is kept while
// another page of the panel is shown
class PluginsPage {
  constructor(panel) {
    this._panel = panel;
    this._tab = "settings";
    this._words = new PluginWords(this);
    this._said = {};
    this._browser = new PluginBrowser(this);
    this._isBrowsing = false;
  }

  get isDirty() {
    return Boolean(this._draft) && !same(this._draft, this._saved);
  }

  _text(key, values) {
    return this._panel._text(key, values);
  }

  _call(command, data) {
    return this._panel._call({ type: `${DOMAIN}/plugins/${command}`, ...data });
  }

  render(main) {
    this._page = create("div", "mockup");
    main.append(this._page);
    if (this._form) this._showForm();
    else if (this._draft) this._showEditor();
    else this._showList();
  }

  async _load() {
    this._info = await this._call("get");
    const dashboard = this._info.dashboard?.replace(/^\/|\/$/g, "");
    try {
      const config = await this._panel._hass.callWS({ type: "lovelace/config", url_path: dashboard, force: false });
      this._views = config.views.map(({ path }) => path).filter(Boolean);
    } catch {
      this._views = [];
    }
  }

  async _showList(status = "") {
    const page = this._page;
    if (!this._info) page.replaceChildren(create("div", "notice", "…"));
    try {
      await this._load();
    } catch (err) {
      console.error("View Assist plugins:", err);
      page.replaceChildren(create("div", "notice", this._text("load_failed")));
      return;
    }
    if (page !== this._page || this._draft) return;

    const message = create("div", "hint", status);
    message.setAttribute("aria-live", "polite");
    const body = create("div");
    const rows = this._createCategoryRows(this._info.plugins, ({ content }) => content.category, (plugin) => this._createListRow(plugin, message, body));
    const errors = Object.entries(this._info.errors).map(([name, error]) => {
      const row = create("div", "item");
      const text = create("div", "grow", name);
      text.append(create("div", "error", `${this._text("plugin_skipped")}: ${error}`));
      row.append(text);
      return row;
    });
    if (!rows.length && !errors.length) rows.push(create("div", "notice", this._text("plugins_none")));
    const title = create("div", "title");
    const add = create("button", "primary", this._text("plugin_new"));
    add.addEventListener("click", () => this._openForm());
    title.append(create("h2", "", this._text("plugins")), add);
    const tabs = create("div", "tabs");
    const installed = create("button");
    const browse = create("button", "", this._text("plugins_browse"));
    installed.setAttribute("aria-pressed", !this._isBrowsing);
    browse.setAttribute("aria-pressed", this._isBrowsing);
    const show = (isBrowsing) => {
      this._isBrowsing = isBrowsing;
      this._browser.reset();
      this._showList();
    };
    installed.addEventListener("click", () => show(false));
    browse.addEventListener("click", () => show(true));
    tabs.append(installed, browse);
    this._showCount = () => {
      installed.textContent = this._text("plugins_installed", { count: this._info.plugins.length });
    };
    this._showCount();
    page.replaceChildren(title, create("div", "intro", this._text("plugins_intro")), tabs);
    if (!this._info.is_voice_on) page.append(create("div", "warning", this._text("plugins_voice_off")));
    page.append(body);
    if (this._isBrowsing) this._browser.render(body);
    else body.append(...rows, ...errors, message);
  }

  // The plugins under a heading for each category that has any, in alphabetical order
  _createCategoryRows(items, getCategory, createRow) {
    const language = this._panel._hass.locale?.language || "en";
    const compare = (a, b) => a.localeCompare(b, language, { numeric: true, sensitivity: "base" });
    const groups = Object.groupBy(items, getCategory);
    return Object.entries(groups)
      .map(([category, plugins]) => ({ category, plugins, name: this._text(`plugin_category_${category}`) }))
      .sort((a, b) => (a.category === "other") - (b.category === "other") || compare(a.name, b.name))
      .flatMap(({ name, plugins }) => [
        create("h3", "", name),
        ...plugins
          .sort((a, b) => compare(a.display_name, b.display_name))
          .map(createRow),
      ]);
  }

  _createListRow(plugin, message, body) {
    const row = create("div", plugin.enabled ? "item" : "item off");
    const summary = this._browser.createInstalledSummary(plugin, body);
    const edit = create("button", "outlined", this._text("plugin_edit"));
    edit.setAttribute("aria-label", `${this._text("plugin_edit")}: ${plugin.display_name}`);
    edit.addEventListener("click", () => {
      edit.disabled = true;
      this._openNamed(plugin.name);
    });
    const toggle = createSwitch(plugin.display_name, plugin.enabled, async (enabled) => {
      toggle.disabled = true;
      message.textContent = this._text("saving");
      try {
        await this._call("switch", { name: plugin.name, enabled });
        plugin.enabled = enabled;
        message.textContent = this._text("saved");
      } catch (err) {
        console.error("View Assist plugins:", err);
        toggle.setAttribute("aria-checked", plugin.enabled);
        message.textContent = this._text("save_failed");
      }
      toggle.disabled = false;
      row.classList.toggle("off", !plugin.enabled);
      if (plugin.enabled && !plugin.is_ready) message.textContent = this._text("plugin_needs_first");
    });
    row.append(summary, ...this._createBadges(plugin), edit, toggle);
    return row;
  }

  // Its files may have changed since the list was shown
  async _openNamed(name) {
    const page = this._page;
    try {
      await this._load();
    } catch (err) {
      console.error("View Assist plugins:", err);
    }
    if (page !== this._page || this._draft) return;
    const plugin = this._info.plugins.find((item) => item.name === name);
    if (plugin) this._open(plugin);
    else this._showList();
  }

  // The integrations and cards that a plugin needs, and how many of them are there
  _createRequiredLine({ needs = [] }) {
    const required = needs.filter(({ type }) => type === "integration" || type === "card");
    if (!required.length) return [];
    const count = required.filter(({ status }) => status !== "missing").length;
    const isDone = count === required.length;
    const row = create("div", "requires");
    row.append(
      create("span", isDone ? "badge done" : "badge", this._text("plugin_requires_count", { count, total: required.length })),
      create("span", "hint", this._text("plugin_requires", { names: required.map(({ name }) => name).join(", ") })),
    );
    return [row];
  }

  // That more is to be done than installing it, or that this is done
  _createSetupBadge({ needs_key: needsKey, needs_details: needsDetails, is_filled_in: isFilledIn }) {
    if (!needsKey && !needsDetails) return [];
    const kind = needsKey ? "key" : "details";
    const badge = create("span", isFilledIn ? "badge done fixed" : "badge key fixed");
    badge.append(createIcon(needsKey ? "mdi:key-variant" : "mdi:form-textbox"), this._text(`plugin_${isFilledIn ? "has" : "needs"}_${kind}`));
    return [badge];
  }

  _createBadges(plugin) {
    const badges = [create("span", "badge fixed", this._text(plugin.is_own ? "plugin_own" : "plugin_official"))];
    // The badge with the key already says so if only something to fill in is missing
    const isUnfinished = plugin.needs.some(({ status }) => status !== "ready" && status !== "fill_in") || (!plugin.is_ready && plugin.is_filled_in);
    if (plugin.enabled && isUnfinished) badges.push(create("span", "badge fixed", this._text("plugin_needs_setup")));
    if (plugin.is_changed) badges.push(create("span", "badge own fixed", this._text("changed")));
    return badges;
  }

  _openForm() {
    const { language } = this._info;
    this._language = language;
    this._plugin = { display_name: this._text("plugin_new"), is_own: true };
    const voice = { name: "", description: "", title: "", credit: "", sentences: [], reply: "", error: this._text("plugin_error_default"), no_display: "", on_screen: null, answers: [], words: {} };
    this._draft = {
      content: {
        view: "plugin", show_header: true, full_screen: false, needs_screen: false, url: "", keep_seconds: 300, template: "",
        entity: "", pick: { entry: "first" }, credit: { ...NEW_CREDIT }, integration: "", action: null, words: {}, requirements: [], own_view: "",
        author: this._panel._hass.user?.name ?? "", version: "1.0.0", category: "other", voice: { [language]: voice },
      },
      settings: {},
      word_choices: {},
    };
    this._said = {};
    this._startPick();
    this._form = new PluginForm(this);
    this._form.update();
    this._saved = structuredClone(this._draft);
    this._result = undefined;
    this._showForm();
  }

  _showForm() {
    this._errors = {};
    this._panel._selectors = [];
    this._dataView = this._namesView = this._pickView = this._showOwnLogo = undefined;
    this._question = create("div");
    this._status = create("span", "status");
    this._status.setAttribute("aria-live", "polite");
    this._saveButton = create("button", "primary", this._text("plugin_create_new"));
    this._saveButton.addEventListener("click", () => this._create());
    const footer = create("footer");
    footer.append(this._status, this._saveButton);
    this._page.replaceChildren(this._createTitle(), ...this._form.render(), this._question, footer);
    this._updateStatus();
    this._showResult();
  }

  async _create() {
    const mistake = this._form.findMistake();
    if (mistake) {
      this._showError(mistake, true);
      return;
    }
    const { name } = this._form;
    this._saveButton.disabled = true;
    const picture = await this._getPicture();
    if (!this._form) return;
    if (!(await this._send("create", { name, ...this._draft }))) return;
    await this._savePicture(name, picture);
    this._form = undefined;
    try {
      await this._load();
    } catch (err) {
      console.error("View Assist plugins:", err);
    }
    const plugin = this._info.plugins.find((other) => other.name === name);
    if (!plugin) {
      this._close(this._text("saved"));
      return;
    }
    this._open(plugin);
    this._updateStatus(this._text("plugin_created"));
  }

  _open(plugin) {
    this._plugin = plugin;
    this._layout = undefined;
    this._draft = structuredClone({ content: plugin.content, settings: plugin.settings, word_choices: plugin.word_choices });
    if (plugin.name !== this._saidFor) this._said = {};
    this._saidFor = plugin.name;
    this._saved = structuredClone(this._draft);
    this._startPick();
    this._tab = "settings";
    this._result = undefined;
    const languages = Object.keys(plugin.content.voice);
    const language = this._panel._hass.config.language;
    this._language = languages.includes(language) ? language : languages[0];
    this._showEditor();
  }

  _close(status) {
    this.forget();
    this._showList(status);
  }

  // The list is shown the next time
  forget() {
    clearTimeout(this._timer);
    this._draft = this._form = this._layout = undefined;
    this._isBrowsing = false;
    this._browser.reset();
  }

  // Back to the list, after asking if there are unsaved changes
  leave() {
    if (this._saving) return;
    if (this.isDirty) this._ask("plugin_leave_ask", "plugin_leave", () => this._close(), [], createLeavePlace(this._page));
    else this._close();
  }

  _createTitle() {
    const title = create("div", "title");
    const back = createIconButton("mdi:arrow-left", this._text("plugin_back"), () => this.leave());
    title.append(back, create("h2", "", this._plugin.display_name), ...(this._form ? [] : this._createBadges(this._plugin)));
    return title;
  }

  _showEditor() {
    const plugin = this._plugin;
    this._errors = {};
    this._tabBar = create("div", "tabs");
    this._content = create("div");
    this._question = create("div");

    this._status = create("span", "status");
    this._status.setAttribute("aria-live", "polite");
    const reset = create("button", "", this._text(plugin.is_own ? "plugin_delete" : "plugin_restore"));
    reset.addEventListener("click", () => this._askReset());
    const copy = create("button", "", this._text("plugin_copy"));
    copy.addEventListener("click", () => this._askCopy());
    this._saveButton = create("button", "primary", this._text("save"));
    this._saveButton.addEventListener("click", () => this._save());
    const footer = create("footer");
    footer.append(this._status, reset, copy, this._saveButton);
    if (!plugin.is_own) {
      const remove = create("button", "", this._text("plugin_uninstall"));
      remove.addEventListener("click", () => this._ask("plugin_uninstall_ask", "plugin_uninstall", async () => {
        if (await this._send("uninstall", { name: plugin.name })) this._close(this._text("plugin_uninstalled", { name: plugin.display_name }));
      }));
      reset.before(remove);
    }

    this._page.replaceChildren(this._createTitle(), ...this._createNeeds(), this._tabBar, this._content, this._createPreview(), this._question, footer);
    this._showTab();
    this._updateStatus();
    this._updatePreview();
  }

  _showTab() {
    this._tabBar.replaceChildren(...["settings", "voice", ...(this._plugin.is_own ? ["words"] : []), "screen", "data", "about"].map((tab) => {
      const button = create("button", "", this._text(`plugin_${tab}`));
      button.setAttribute("aria-pressed", tab === this._tab);
      button.addEventListener("click", () => {
        this._tab = tab;
        this._showTab();
      });
      return button;
    }));
    this._errors = {};
    this._panel._selectors = [];
    this._dataView = this._namesView = this._pickView = undefined;
    const rows = {
      settings: () => this._createSettings(),
      voice: () => this._createVoice(),
      words: () => this._createWords(),
      screen: () => this._createScreen(),
      data: () => this._createData(),
      about: () => this._createAbout(),
    }[this._tab]();
    this._content.replaceChildren(...rows);
    this._showResult();
  }

  _changed() {
    this._updateStatus();
    clearTimeout(this._timer);
    this._isPreviewDue = true;
    this._timer = setTimeout(() => this._updatePreview(), PREVIEW_DELAY);
  }

  _updateStatus(text, failed = false) {
    this._status.textContent = text ?? this._text(this.isDirty ? "unsaved" : "no_changes");
    this._status.classList.toggle("failed", failed);
    this._saveButton.disabled = !this.isDirty || Boolean(this._saving);
  }

  // What is chosen in the draft, with the rest as it is offered first
  _startPick() {
    this._pick = { entry: "first", list: "", out_of: "", count: 10, ...this._draft.content.pick };
    this._lists = [];
    this._turn = 0;
  }

  _setPick(values) {
    Object.assign(this._pick, values);
    this._draft.content.pick = cleanPick(this._pick);
  }

  // Which entry goes on top. The form already knows the list, so then it is not asked
  _createPick(lists, ownList) {
    const pick = this._pick;
    const box = create("div");
    const getList = () => lists.find(({ path }) => path === (ownList ?? pick.list)) ?? (ownList === undefined ? lists[0] : undefined);
    const createSelect = (key, prefix, options) => {
      const select = create("select");
      select.append(...options.map((option) => new Option(this._text(`${prefix}_${option}`), option, false, option === pick[key])));
      select.addEventListener("change", () => change({ [key]: select.value }));
      return select;
    };
    const change = (values) => {
      this._turn = 0;
      if (!pick.list) values.list ??= getList()?.path ?? "";
      this._setPick(values);
      show();
      this._changed();
    };
    const show = () => {
      const list = getList();
      const isDated = Boolean(list?.dated);
      if (pick.entry !== "first") {
        const values = ownList === undefined ? {} : { list: ownList };
        // What is saved stays, even if the website sends nothing now
        if (list && !isDated && pick.entry === "newest") values.entry = "first";
        if (!pick.out_of || (list && !isDated && pick.out_of === "newest")) values.out_of = isDated ? "newest" : "first";
        this._setPick(values);
      }
      const rows = [this._createRow("pick", this._text("plugin_pick"), this._text("plugin_pick_hint"), createSelect("entry", "plugin_pick", ["first", ...(isDated || pick.entry === "newest" ? ["newest"] : []), "random"]))];
      if (pick.entry !== "first" && ownList === undefined && lists.length > 1) {
        const select = create("select");
        select.append(...lists.map(({ path, count }) => new Option(`${path.replaceAll(".", " › ") || "data"} (${count})`, path, false, path === pick.list)));
        select.addEventListener("change", () => change({ list: select.value }));
        rows.push(this._createRow(undefined, this._text("plugin_list"), "", select));
      }
      if (pick.entry === "random") {
        rows.push(this._createRow(undefined, this._text("plugin_out_of"), "", createSelect("out_of", "plugin_out_of", ["all", "first", ...(isDated || pick.out_of === "newest" ? ["newest"] : [])])));
        if (pick.out_of !== "all") {
          const input = this._createInput(pick.count, (value) => {
            this._turn = 0;
            this._setPick({ count: Math.min(1000, Math.max(1, Math.round(Number(value)) || 1)) });
          }, { type: "number" });
          input.min = 1;
          input.max = 1000;
          rows.push(this._createRow(undefined, this._text("plugin_count"), "", input));
        }
      }
      box.replaceChildren(...rows);
    };
    show();
    return box;
  }

  // The lists are only known once the data is there
  _showPick() {
    if (!this._pickView) return;
    const lists = JSON.stringify(this._lists);
    if (this._pickView.dataset.lists === lists) return;
    this._pickView.dataset.lists = lists;
    this._pickView.replaceChildren(...(this._lists.length || this._pick.entry !== "first" ? [this._createPick(this._lists)] : []));
  }

  // A row with a label, its hint and any mistake on the left, and the control on the right
  _createRow(field, name, hint, control) {
    const row = create(control instanceof HTMLElement && control.matches("input, select, textarea") ? "label" : "div", "item");
    const text = create("div", "", name);
    if (hint) text.append(create("div", "hint", hint));
    if (field) text.append((this._errors[field] = create("div", "error")));
    row.append(text, control);
    return row;
  }

  _createInput(value, onInput, { rows, type } = {}) {
    const input = create(rows ? "textarea" : "input");
    if (rows) input.rows = rows;
    if (type) input.type = type;
    input.value = value;
    input.addEventListener("input", () => {
      onInput(input.value);
      this._changed();
    });
    return input;
  }

  _createContentRow(key, label, options, hint) {
    const { content } = this._draft;
    const input = this._createInput(content[key], (value) => (content[key] = value), options);
    return this._createRow(key, this._text(label), hint, input);
  }

  _createVoiceRow(key, label, options, hint) {
    const voice = this._draft.content.voice[this._language];
    const isList = key === "sentences";
    const input = this._createInput(
      isList ? voice[key].join("\n") : voice[key],
      (value) => (voice[key] = isList ? value.split("\n") : value),
      options
    );
    return this._createRow(key, this._text(label), hint && this._text(hint), input);
  }

  _createSettings() {
    const { settings, content } = this._draft;
    const rows = content.url || this._plugin.is_game ? [] : [this._createEntityRow()];
    if (Object.keys(content.words).length) {
      const error = (this._errors.words = create("div", "error"));
      const again = create("button", "outlined", this._text("plugin_look_up_again"));
      again.addEventListener("click", () => this._check(again));
      rows.push(error, ...this._words.createChoices(), ...(this._plugin.found && Object.values(content.words).some(({ lookup }) => lookup) ? [again] : []));
    }
    rows.push(...this._plugin.setting_options.map((option) => {
      const selector = create("ha-selector");
      selector.hass = this._panel._hass;
      selector.selector = option.selector;
      selector.value = settings[option.key];
      selector.setAttribute("aria-label", option.name);
      selector.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        const value = event.detail.value;
        selector.value = value;
        settings[option.key] = isEmpty(value) ? option.default : value;
        this._changed();
      });
      this._panel._selectors.push(selector);
      const row = this._createRow(`settings.${option.key}`, option.name, option.description, selector);
      row.querySelector(".hint")?.replaceWith(createLinkedText("hint", option.description));
      return row;
    }));
    return rows.length ? rows : [create("div", "notice", this._text("plugin_no_settings"))];
  }

  _createVoice() {
    const languages = Object.keys(this._draft.content.voice);
    if (!languages.length) return [create("div", "notice", this._text("plugin_voice_complex"))];
    const names = new Intl.DisplayNames([this._panel._hass.locale?.language || "en"], { type: "language" });
    const select = create("select");
    select.append(...languages.map((code) => new Option(names.of(code), code, false, code === this._language)));
    select.addEventListener("change", () => {
      this._language = select.value;
      this._showTab();
    });
    return [
      this._createRow(undefined, this._text("plugin_language"), "", select),
      this._createVoiceRow("sentences", "plugin_sentences", { rows: 3 }, "plugin_sentences_hint"),
      ...this._createAnswers(),
      this._createVoiceRow("reply", "plugin_reply", { rows: 3 }, "plugin_reply_hint"),
      ...this._createOnScreen(),
      this._createVoiceRow("error", "plugin_error"),
      ...this._createNoDisplay(),
      this._createVoiceRow("title", "plugin_title"),
    ];
  }

  _createScreen() {
    const { content } = this._draft;
    const select = create("select");
    const views = [...new Set([content.view, ...this._views])].sort();
    select.append(...views.map((view) => new Option(view, view, false, view === content.view)));
    select.addEventListener("change", () => {
      content.view = select.value;
      this._changed();
    });
    if (content.own_view) {
      if (!this._plugin.is_own) return [create("div", "notice", this._text("plugin_own_view_official"))];
      const code = this._createContentRow("own_view", "plugin_own_view", { rows: 16 }, this._text("plugin_own_view_hint"));
      code.classList.add("wide");
      code.lastChild.spellcheck = false;
      return [code];
    }
    const view = this._createRow("view", this._text("plugin_view"), "", select);
    if (this._layout) {
      const close = create("button", "outlined", this._text("plugin_layout_close"));
      close.addEventListener("click", () => {
        this._layout = undefined;
        this._showTab();
      });
      return [view, ...this._layout.render(), close];
    }
    const template = this._createContentRow("template", "plugin_template", { rows: 10 });
    template.classList.add("wide");
    template.lastChild.spellcheck = false;
    // The choices do not fit it anymore
    template.lastChild.addEventListener("input", () => (content.layout = null));
    const header = createSwitch(this._text("plugin_header"), content.show_header, (isShown) => {
      content.show_header = isShown;
      this._changed();
    });
    return [
      view,
      ...(this._plugin.is_own ? [this._createLayoutRow()] : []),
      this._createRow("show_header", this._text("plugin_header"), this._text("plugin_header_hint"), header),
      this._createFullScreen(),
      this._createCredit(),
      template,
    ];
  }

  _createLayoutRow() {
    const button = create("button", "outlined", this._text("plugin_layout_change"));
    const open = async () => {
      const { _draft: draft } = this;
      const layout = new PluginLayout(this);
      button.disabled = true;
      try {
        if (!(await layout.load())) return;
      } catch (err) {
        this._showError({ message: getMessage(err) }, true);
        return;
      } finally {
        button.disabled = false;
      }
      if (draft !== this._draft) return;
      this._question.replaceChildren();
      this._layout = layout;
      // Without earlier choices, it starts with a guess
      if (!draft.content.layout) layout.update();
      this._tab = "screen";
      this._showTab();
      this._changed();
      this._content.scrollIntoView({ block: "start" });
    };
    button.addEventListener("click", () => {
      if (this._draft.content.layout) open();
      else this._ask("plugin_layout_ask", "plugin_layout_change", open);
    });
    return this._createRow("layout", this._text("plugin_layout"), this._text("plugin_layout_hint"), button);
  }

  _createFullScreen() {
    const { content } = this._draft;
    const full = createSwitch(this._text("plugin_full_screen"), content.full_screen, (isFull) => {
      content.full_screen = isFull;
      this._changed();
    });
    return this._createRow("full_screen", this._text("plugin_full_screen"), this._text("plugin_full_screen_hint"), full);
  }

  // A logo or a text in a corner that shows where the data comes from. It can be turned off
  _createCredit() {
    const { content } = this._draft;
    const box = create("div");
    const show = (focused) => {
      const { credit } = content;
      const voice = content.voice[this._language];
      const toggle = createSwitch(this._text("plugin_credit"), credit.enabled, async (isOn) => {
        credit.enabled = isOn;
        // The first time it starts with what the website has
        if (isOn && same({ ...credit, enabled: false }, NEW_CREDIT) && !voice?.credit) {
          toggle.disabled = true;
          await this._suggestCredit(content);
        }
        show();
        this._changed();
      });
      const rows = [this._createRow("credit", this._text("plugin_credit"), this._text("plugin_credit_hint"), toggle)];
      if (credit.enabled) {
        rows.push(this._createCreditChoice("show", show));
        if (credit.show !== "text") rows.push(this._createCreditLogo(show));
        if (credit.show !== "logo") {
          if (voice) rows.push(this._createVoiceRow("credit", "plugin_credit_text", {}, "plugin_credit_text_hint"));
          rows.push(this._createRow(undefined, this._text("plugin_credit_color"), "", this._createInput(credit.color, (value) => (credit.color = value), { type: "color" })));
        }
        rows.push(this._createCreditChoice("corner", show), this._createCreditChoice("size", show), this._createCreditChoice("behind", show));
      }
      box.replaceChildren(...rows);
      if (focused) box.querySelector(`[name="${focused}"]`)?.focus();
    };
    show();
    return box;
  }

  _createCreditChoice(key, show) {
    const { credit } = this._draft.content;
    const select = create("select");
    select.append(...CREDIT_CHOICES[key].map((choice) => new Option(this._text(`plugin_credit_${key}_${choice}`), choice, false, choice === credit[key])));
    select.addEventListener("change", () => {
      if (key === "behind") this._setCreditBackdrop(credit, select.value);
      else credit[key] = select.value;
      // These change which rows there are, or what is in them
      if (key === "show" || key === "behind") show(key);
      this._changed();
    });
    select.name = key;
    return this._createRow(undefined, this._text(`plugin_credit_${key}`), "", select);
  }

  _createCreditLogo(show) {
    const { credit } = this._draft.content;
    const input = this._createInput(credit.logo, (value) => (credit.logo = value.trim()), { type: "url" });
    input.addEventListener("change", async () => {
      const { logo } = credit;
      const behind = await this._checkLogo(logo || this._result?.source?.logo);
      if (logo !== credit.logo || !input.isConnected) return;
      if (behind) this._setCreditBackdrop(credit, behind);
      this._brokenLogo = behind ? undefined : logo;
      show();
      this._changed();
    });
    const row = this._createRow("credit.logo", this._text("plugin_credit_logo"), this._text("plugin_credit_logo_hint"), input);
    // The website's own logo is only known once the preview is there
    this._showOwnLogo = () => {
      const { source } = this._result ?? {};
      input.placeholder = source?.logo || "https://";
      const isBroken = Boolean(credit.logo) && credit.logo === this._brokenLogo;
      const hint = isBroken ? "failed" : source && !source.logo ? "none" : "hint";
      row.querySelector(".hint").textContent = this._text(`plugin_credit_logo_${hint}`);
    };
    this._showOwnLogo();
    return row;
  }

  // A color that was chosen stays
  _setCreditBackdrop(credit, behind) {
    if (credit.color === getCreditColor(credit.behind)) credit.color = getCreditColor(behind);
    credit.behind = behind;
  }

  // Returns what a logo needs behind it, or nothing if there is no picture
  async _checkLogo(url) {
    if (!PICTURE_URL.test(url ?? "")) return undefined;
    try {
      return (await this._call("logo", { url })).behind ?? undefined;
    } catch (err) {
      console.error("View Assist plugins:", err);
      return undefined;
    }
  }

  async _suggestCredit({ credit, voice }) {
    if (!this._result?.source) await this._preview;
    const { name, logo } = this._result?.source ?? {};
    const behind = await this._checkLogo(logo);
    credit.show = behind ? "logo" : "text";
    this._setCreditBackdrop(credit, behind ?? "dark");
    if (name && voice[this._language]) voice[this._language].credit = this._text("plugin_credit_default", { name });
  }

  _createData() {
    const createCode = (label, text) => {
      const details = create("details");
      const code = create("pre", "", text);
      details.append(create("summary", "", this._text(label)), code);
      return { details, code };
    };
    const data = createCode("plugin_show_data", "");
    this._dataView = data.code;
    this._namesView = create("div", "code");
    const source = this._draft.content.url || !this._plugin.content.entity && !this._plugin.content.integration && !this._plugin.content.action
      ? [
          this._createContentRow("url", "plugin_url", { type: "url" }),
          this._createContentRow("keep_seconds", "plugin_keep", { type: "number" }, this._text("plugin_keep_hint")),
        ]
      : this._plugin.is_own
        ? this._createActionRows()
        : [];
    this._pickView = create("div");
    this._showPick();
    return [
      ...source,
      this._pickView,
      ...(this._plugin.is_own ? this._createRequirements() : []),
      this._createRow(undefined, this._text("plugin_names"), "", this._namesView),
      data.details,
      createCode("plugin_show_code", this._plugin.code).details,
    ];
  }

  _createAbout() {
    const rows = this._draft.content.voice[this._language]
      ? [
          this._createVoiceRow("name", "plugin_display_name"),
          this._createVoiceRow("description", "plugin_description", { rows: 2 }),
        ]
      : [];
    rows.push(
      this._createRow(undefined, this._text("plugin_project"), this._text("plugin_project_hint"), create("div", "code", this._plugin.name))
    );
    // Only the author changes its category, who made it and its version
    rows.push(this._createCategory());
    ["author", "version"].forEach((key) => {
      rows.push(
        this._plugin.is_own
          ? this._createContentRow(key, `plugin_${key}`)
          : this._createRow(undefined, this._text(`plugin_${key}`), "", create("div", "code", this._plugin.content[key]))
      );
    });
    return rows;
  }

  _createWords() {
    if (!this._draft.content.voice[this._language]) return [create("div", "notice", this._text("plugin_voice_complex"))];
    const error = (this._errors.words = create("div", "error"));
    return [create("div", "hint", this._text("plugin_words_hint")), error, this._words.createEditor()];
  }

  // Answers for some of the data, such as before, during and after a game
  _createAnswers() {
    const voice = this._draft.content.voice[this._language];
    const error = (this._errors.answers = create("div", "error"));
    const box = create("div");
    const show = () => {
      const fields = Object.entries(this._result?.data ?? {})
        .filter(([key, value]) => /^[A-Za-z_]\w*$/.test(key) && ["string", "number", "boolean"].includes(typeof value))
        .map(([key, value]) => [key, String(value).slice(0, 40)]);
      box.replaceChildren(createListEditor(voice.answers, {
        text: (key) => this._text(`plugin_${key}`),
        add: this._text("plugin_answer_add"),
        createItem: () => ({ field: voice.answers.at(-1)?.field ?? "", compare: "is", value: "", reply: "" }),
        onChange: () => this._changed(),
        createContent: (answer) => {
          const line = create("div", "line");
          const input = (key, label, suggestions) => createText(answer[key], this._text(label), (value) => {
            answer[key] = value.trim();
            this._changed();
          }, suggestions);
          const compare = create("select");
          compare.setAttribute("aria-label", this._text("plugin_compare"));
          compare.append(...this._info.comparisons.map((key) => new Option(this._text(`plugin_compare_${key}`), key, false, key === answer.compare)));
          compare.addEventListener("change", () => {
            answer.compare = compare.value;
            this._changed();
          });
          line.append(create("span", "fixed", this._text("plugin_if")), input("field", "plugin_answer_field", fields), compare, input("value", "plugin_answer_value"));
          const reply = this._createInput(answer.reply, (value) => (answer.reply = value), { rows: 2 });
          reply.placeholder = this._text("plugin_reply");
          reply.setAttribute("aria-label", this._text("plugin_reply"));
          return [line, reply];
        },
      }));
    };
    show();
    const row = this._createRow(undefined, this._text("plugin_answers"), this._text("plugin_answers_hint"), box);
    row.classList.add("stacked");
    row.firstChild.append(error);
    return [row];
  }

  // What others have to install before the plugin can work
  _createRequirements() {
    const { requirements } = this._draft.content;
    const error = (this._errors.requirements = create("div", "error"));
    this._requirements = createListEditor(requirements, {
      text: (key) => this._text(`plugin_${key}`),
      add: this._text("plugin_requirement_add"),
      createItem: () => ({ type: "card", id: "", name: "", url: "" }),
      onChange: () => this._changed(),
      createContent: (item) => {
        const type = create("select");
        type.append(...["integration", "card"].map((key) => new Option(this._text(`plugin_requirement_${key}`), key, false, key === item.type)));
        const input = (key, label) => createText(item[key], this._text(label), (value) => {
          item[key] = value.trim();
          this._changed();
        });
        const ids = create("div");
        const showId = () => ids.replaceChildren(input("id", `plugin_requirement_${item.type}_id`));
        type.addEventListener("change", () => {
          item.type = type.value;
          showId();
          this._changed();
        });
        showId();
        const box = create("div", "stack");
        box.append(type, input("name", "plugin_requirement_name"), ids, input("url", "plugin_requirement_url"));
        return [box];
      },
    });
    const row = this._createRow(undefined, this._text("plugin_requirements"), this._text("plugin_requirements_hint"), this._requirements);
    row.classList.add("stacked");
    row.firstChild.append(error);
    return [row];
  }

  _createEntityRow(onChange) {
    const { content } = this._draft;
    const selector = create("ha-selector");
    selector.hass = this._panel._hass;
    selector.selector = { entity: this._form || !content.integration ? {} : { filter: { integration: content.integration } } };
    selector.value = content.entity;
    selector.setAttribute("aria-label", this._text("plugin_entity"));
    selector.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      content.entity = selector.value = event.detail.value ?? "";
      onChange?.();
      this._changed();
    });
    this._panel._selectors.push(selector);
    return this._createRow("entity", this._text("plugin_entity"), this._text("plugin_entity_hint"), selector);
  }

  // The entity decides which integration others need for this plugin
  _createEntityRows() {
    const { content } = this._draft;
    const addRequirement = async () => {
      const domain = this._panel._hass.entities[content.entity]?.platform ?? "";
      content.integration = domain;
      if (!domain || content.requirements.some(({ type, id }) => type === "integration" && id === domain)) return;
      const manifest = await this._panel._hass.callWS({ type: "manifest/get", integration: domain }).catch(() => undefined);
      if (!manifest || manifest.is_built_in !== false) return;
      content.requirements.push({ type: "integration", id: domain, name: manifest.name, url: manifest.documentation ?? "" });
      this._requirements.show(true);
    };
    return [this._createEntityRow(addRequirement), ...this._createActionRows()];
  }

  // The action that updates the entity, with a value for each of its fields
  _createActionRows() {
    const { content } = this._draft;
    const { services } = this._panel._hass;
    const names = Object.entries(services).flatMap(([domain, actions]) => Object.entries(actions).map(([name, action]) => [`${domain}.${name}`, action.name ?? ""]));
    const data = create("div");
    const showData = () => data.replaceChildren(...(content.action
      ? [this._createRow(undefined, this._text("plugin_action_data"), this._text("plugin_action_data_hint"), createPairs(content.action.data, {
          text: (key) => this._text(`plugin_${key}`),
          onChange: () => this._changed(),
        }))]
      : []));
    const getCode = (key) => {
      const word = Object.entries(content.words).find(([, { groups, lookup, values }]) =>
        [...groups.map((group) => group.values), ...Object.values(values), lookup?.values, lookup?.details?.values].some((codes) => codes && key in codes));
      return word ? `{{ ${word[0]}.${key} | default("") }}` : "";
    };
    const input = createText(content.action?.name ?? "", this._text("plugin_action"), (value) => {
      const name = value.trim();
      const [domain, service] = name.split(".");
      const fields = Object.keys(services[domain]?.[service]?.fields ?? {}).filter((key) => key !== "entity_id");
      const old = content.action?.data ?? {};
      const isKept = Object.values(old).some(Boolean) || !fields.length;
      content.action = name ? { name, data: isKept ? old : Object.fromEntries(fields.map((key) => [key, getCode(key)])) } : null;
      showData();
      this._changed();
    }, names);
    showData();
    return [this._createRow("action", this._text("plugin_action"), this._text("plugin_action_hint"), input), data];
  }

  async _check(button) {
    button.disabled = true;
    this._updateStatus(this._text("plugin_getting_data"));
    let errors = {};
    try {
      ({ errors } = await this._call("check", { name: this._plugin.name }));
    } catch (err) {
      errors = { "": getMessage(err) };
    }
    await this._reopen(this._text("plugin_checked"));
    const text = Object.entries(errors).map(([name, error]) => `${name}: ${error}`).join(" ");
    if (text) this._updateStatus(text, true);
  }

  // What is missing before the plugin can answer, with where to get it
  _createNeeds() {
    const { needs = [], is_ready: isReady, content } = this._plugin;
    if (isReady) return [];
    const box = create("div", "warning needs");
    const rows = needs.filter(({ status }) => status !== "ready").map((need) => {
      const row = create("div", "item");
      const text = create("div", "grow", need.type === "entity" ? this._text("plugin_entity") : need.type === "permission" ? this._text("plugin_permission") : need.name);
      let hint = this._text(`plugin_need_${need.status}`);
      if (need.type === "permission") {
        hint = [need.name && `${this._text("plugin_permission_action")} ${need.name}`, need.view && `${this._text("plugin_permission_view")} ${need.view}`, `${this._text("plugin_author")}: ${content.author}`].filter(Boolean).join(". ");
      }
      text.append(create("div", "hint", hint));
      row.append(text);
      if (need.type === "permission") {
        const allow = create("button", "outlined", this._text("plugin_allow"));
        allow.addEventListener("click", async () => {
          if (await this._send("allow", { name: this._plugin.name, permission: need.id })) await this._reopen(this._text("saved"));
        });
        row.append(allow);
      } else if (need.url) row.append(this._createNeedLinks(need));
      return row;
    });
    const check = create("button", "outlined", this._text("plugin_check_again"));
    check.addEventListener("click", () => this._check(check));
    box.append(create("div", "", this._text("plugin_needs_first")), ...rows, check);
    return [box];
  }

  // Where to get an integration or card, or to set it up
  _createNeedLinks(need) {
    const { components } = this._panel._hass.config;
    const links = create("div", "fixed");
    const addLink = (label, href, isOutside) => {
      const link = create("a", "", this._text(label));
      link.href = href;
      link.target = "_blank";
      if (isOutside) link.rel = "noreferrer noopener";
      links.append(link);
    };
    const [, owner, repository] = need.url.match(/^https:\/\/github\.com\/([^/?#]+)\/([^/?#]+)/) ?? [];
    const store = ["marketplace", "hacs"].find((name) => components.includes(name));
    if (need.status === "missing" && repository && store) {
      const query = new URLSearchParams({ owner, repository: repository.replace(/\.git$/, "") });
      addLink("plugin_install", `/_my_redirect/${store}_repository?${query}`);
    }
    if (need.status === "not_set_up") addLink("plugin_set_up", `/_my_redirect/config_flow_start?domain=${encodeURIComponent(need.id)}`);
    addLink("plugin_website", need.url, true);
    return links;
  }

  _setNeedsScreen(isNeeded) {
    const { content } = this._draft;
    content.needs_screen = isNeeded;
    const voice = content.voice[this._language];
    if (isNeeded) voice.no_display ||= this._text("plugin_no_display_default");
  }

  // What is said where the answer can also be seen: null is the answer, and "" is nothing
  _createOnScreen() {
    const voice = this._draft.content.voice[this._language];
    const own = create("div");
    let choice = voice.on_screen ? "own" : voice.on_screen === "" ? "nothing" : "answer";
    const showOwn = () => {
      delete this._errors.on_screen;
      own.replaceChildren(...(choice === "own" ? [this._createVoiceRow("on_screen", "plugin_on_screen_words")] : []));
    };
    const select = create("select");
    select.append(...["answer", "nothing", "own"].map((key) => new Option(this._text(`plugin_on_screen_${key}`), key, false, key === choice)));
    select.addEventListener("change", () => {
      choice = select.value;
      voice.on_screen = choice === "answer" ? null : "";
      showOwn();
      this._changed();
    });
    showOwn();
    return [this._createRow(undefined, this._text("plugin_on_screen"), this._text("plugin_on_screen_hint"), select), own];
  }

  // The switch, and what is answered without a screen while it is on
  _createNoDisplay(onSwitch) {
    const { content } = this._draft;
    const answer = create("div");
    const showAnswer = () => {
      delete this._errors.no_display;
      answer.replaceChildren(...(content.needs_screen ? [this._createVoiceRow("no_display", "plugin_no_display")] : []));
    };
    const toggle = createSwitch(this._text("plugin_needs_screen"), content.needs_screen, (isNeeded) => {
      onSwitch?.();
      this._setNeedsScreen(isNeeded);
      showAnswer();
      this._changed();
    });
    showAnswer();
    return [this._createRow("needs_screen", this._text("plugin_needs_screen"), this._text("plugin_needs_screen_hint"), toggle), answer];
  }

  _createCategory() {
    const { content } = this._draft;
    const getName = (category) => this._text(`plugin_category_${category}`);
    if (!this._plugin.is_own) {
      return this._createRow(undefined, this._text("plugin_category"), "", create("div", "", getName(content.category)));
    }
    const select = create("select");
    select.append(...this._info.categories.map((category) => new Option(getName(category), category, false, category === content.category)));
    select.addEventListener("change", () => {
      content.category = select.value;
      this._changed();
    });
    return this._createRow("category", this._text("plugin_category"), "", select);
  }

  _createPreview() {
    const section = create("div");
    this._screen = create("div", "plugin-screen");
    this._frame = createPreviewFrame(this._screen);
    this._frame.title = this._text("plugin_preview");
    this._screen.append(this._frame);
    this._previewError = create("div", "error");
    this._previewError.setAttribute("aria-live", "polite");

    this._ownViewHint = create("div", "hint", this._text(this._form ? "plugin_own_view_later" : "plugin_own_view_device"));
    this._ownViewHint.hidden = true;
    this._another = create("button", "outlined", this._text("plugin_another"));
    this._another.addEventListener("click", () => {
      this._turn += 1;
      this._updatePreview();
    });
    this._another.hidden = true;
    // A new plugin gets its first picture when it is created
    this._usePicture = create("button", "outlined", this._text("plugin_use_picture"));
    this._usePicture.title = this._text("plugin_use_picture_hint");
    this._usePicture.addEventListener("click", () => this._choosePicture());
    this._usePicture.hidden = true;
    const buttons = create("div", "line try");
    buttons.append(this._another, this._usePicture);
    section.append(create("h3", "", this._text("plugin_preview")), this._screen, this._ownViewHint, this._previewError, buttons);
    if (this._form) {
      this._saidInputs = create("div");
      section.append(this._saidInputs);
    } else {
      this._saidInputs = create("div");
      section.append(this._saidInputs, this._createReplyView());
    }
    this._showSaidInputs();
    if (this._info.displays.length) {
      const line = create("div", "line try");
      const label = create("label", "hint", this._text("plugin_try"));
      const select = create("select");
      select.append(...this._info.displays.map((display) => new Option(display.title, display.entry_id)));
      select.value = this._display ?? select.value;
      select.addEventListener("change", () => (this._display = select.value));
      label.append(select);
      const show = create("button", "outlined", this._text("plugin_show"));
      show.addEventListener("click", async () => {
        if (await this._updatePreview(select.value)) this._updateStatus(this._text("plugin_shown"));
      });
      line.append(label, show);
      section.append(line);
    }
    return section;
  }

  _createReplyView(field) {
    this._replyView = create("div");
    this._replyView.setAttribute("aria-live", "polite");
    return this._createRow(field, this._text("plugin_hear"), "", this._replyView);
  }

  // One text, unless a satellite with a screen says something else
  _showReplies([withScreen, without] = ["", ""]) {
    if (withScreen === without) {
      this._replyView.textContent = withScreen;
      return;
    }
    const lines = [["screen", withScreen], ["no_screen", without]].map(([key, reply]) => {
      const line = create("div");
      line.append(create("strong", "", `${this._text(`plugin_hear_${key}`)}: `), reply || this._text("plugin_hear_nothing"));
      return line;
    });
    this._replyView.replaceChildren(...lines);
  }

  // What to try for each word that can change
  _showSaidInputs() {
    const names = Object.keys(this._draft.content.words);
    if (this._saidInputs.dataset.names === names.join()) return;
    this._saidInputs.dataset.names = names.join();
    this._saidInputs.replaceChildren(...names.map((name) => this._createRow(undefined, `${this._text("plugin_try_word")} ${name}`, "", this._createInput(this._said[name] ?? "", (value) => (this._said[name] = value)))));
  }

  _getDraft() {
    return this._form ? this._form.getPreview() : { name: this._plugin.name, ...this._draft };
  }

  // What the preview shows, if that can be the plugin's picture in the list
  _describePicture() {
    const { error, html } = this._result ?? {};
    const { own_view: ownView, show_header: hasHeader, full_screen: isFull } = this._draft.content;
    if (error || !html?.trim() || ownView) return undefined;
    return { html, show_header: Boolean(hasHeader), full_screen: Boolean(isFull) };
  }

  // The same, but after the preview has caught up with the last change
  async _getPicture() {
    if (this._isPreviewDue) this._updatePreview();
    await this._preview;
    return this._draft && this._describePicture();
  }

  // A plugin also works without a picture, so a failure does not undo saving it
  async _savePicture(name, picture) {
    if (!picture) return false;
    this._saving = true;
    try {
      await this._call("picture", { name, ...picture });
      return true;
    } catch (err) {
      console.error("View Assist plugins:", err);
      return false;
    } finally {
      this._saving = false;
    }
  }

  async _choosePicture() {
    const plugin = this._plugin;
    this._usePicture.disabled = true;
    const picture = await this._getPicture();
    if (this._plugin !== plugin || !this._draft) return;
    this._updateStatus(this._text("plugin_picture_saving"));
    const isSaved = await this._savePicture(plugin.name, picture);
    // It has a picture now, which the next save only replaces if the screen changes
    if (isSaved) plugin.screenshot = Date.now();
    this._usePicture.disabled = false;
    this._updateStatus(this._text(isSaved ? "plugin_picture_saved" : "plugin_picture_failed"), !isSaved);
  }

  // Returns if the plugin could be shown
  _updatePreview(entryId) {
    clearTimeout(this._timer);
    this._isPreviewDue = false;
    return (this._preview = this._runPreview(entryId));
  }

  async _runPreview(entryId) {
    // There is nothing to show before the form has a website
    this._showSaidInputs();
    if (this._form && !this._draft.content.url && !this._draft.content.entity) return false;
    const request = (this._request = Symbol());
    let result;
    try {
      result = await this._call("preview", { ...this._getDraft(), said: this._said, turn: this._turn, ...(entryId && { entry_id: entryId }) });
    } catch (err) {
      console.error("View Assist plugins:", err);
      result = { error: { message: err.message } };
    }
    if (request !== this._request || !this._draft) return false;
    this._result = result;
    if (result.data !== null && result.lists) this._lists = result.lists;
    this._showResult();
    return !result.error;
  }

  _showResult() {
    const result = this._result;
    if (!result) return;
    if (result.html !== undefined) {
      const page = createPreviewPage(result.html, this._draft.content);
      if (this._frame.srcdoc !== page) this._frame.srcdoc = page;
    }
    this._showOwnLogo?.();
    const isOwnView = Boolean(this._draft.content.own_view);
    this._screen.hidden = isOwnView;
    this._another.hidden = this._draft.content.pick.entry !== "random";
    this._showPick();
    this._ownViewHint.hidden = !isOwnView;
    this._usePicture.hidden = Boolean(this._form) || !this._describePicture();
    if (this._replyView) this._showReplies(result.replies);
    this._screen.classList.toggle("stale", Boolean(result.error));
    this._showError(result.error);
    if (this._dataView && result.data !== null && result.data !== undefined) {
      this._dataView.textContent = JSON.stringify(result.data, null, 2);
      const isNamed = typeof result.data === "object" && !Array.isArray(result.data);
      this._namesView.textContent = (isNamed ? Object.keys(result.data) : ["data"]).join(", ");
    }
  }

  // Next to its field if that is on this tab, otherwise under the preview
  _showError(error, withScroll = false) {
    Object.values(this._errors).forEach((element) => (element.textContent = ""));
    const text = error ? error.message || this._text("invalid") : "";
    const place = error && this._errors[error.field];
    if (place) place.textContent = text;
    this._previewError.textContent = place ? "" : text;
    if (error && withScroll) (place ?? this._previewError).scrollIntoView({ block: "center" });
  }

  _ask(question, action, onConfirm, fields = [], place = this._question) {
    const box = create("div", "editor plugin-question");
    const actions = create("div", "actions");
    const cancel = create("button", "", this._text("cancel"));
    cancel.addEventListener("click", () => place.replaceChildren());
    const confirm = create("button", "primary", this._text(action));
    confirm.addEventListener("click", async () => {
      confirm.disabled = true;
      await onConfirm();
      confirm.disabled = false;
    });
    actions.append(cancel, confirm);
    box.append(create("div", "", this._text(question)), ...fields, actions);
    place.replaceChildren(box);
    box.scrollIntoView({ block: place === this._question ? "nearest" : "center" });
    (box.querySelector("input") ?? cancel).focus({ preventScroll: true });
  }

  _askReset() {
    const isOwn = this._plugin.is_own;
    this._ask(isOwn ? "plugin_delete_ask" : "plugin_restore_ask", isOwn ? "plugin_delete" : "plugin_restore", async () => {
      if (await this._send("reset", { name: this._plugin.name })) this._close(this._text("saved"));
    });
  }

  _askCopy() {
    const values = { new_display_name: "", new_name: "", new_author: this._panel._hass.user?.name ?? "" };
    let isNameTyped = false;
    const createField = (key, label, hint) => {
      const input = create("input");
      input.value = values[key];
      input.addEventListener("input", () => {
        values[key] = input.value;
        if (key === "new_name") isNameTyped = true;
        if (key === "new_display_name" && !isNameTyped) name.lastChild.value = values.new_name = toProjectName(input.value);
      });
      return this._createRow(key, this._text(label), hint && this._text(hint), input);
    };
    const name = createField("new_name", "plugin_project", "plugin_project_new_hint");
    const fields = [createField("new_display_name", "plugin_display_name"), name, createField("new_author", "plugin_author")];
    this._ask("plugin_copy_hint", "plugin_create", async () => {
      const picture = await this._getPicture();
      if (!this._draft || !(await this._send("copy", { ...this._getDraft(), ...values }))) return;
      await this._savePicture(values.new_name, picture);
      this._close(this._text("saved"));
    }, fields);
  }

  async _save() {
    const isNewLook = !same(getLook(this._draft), getLook(this._saved));
    const { name, screenshot } = this._plugin;
    this._saveButton.disabled = true;
    const picture = isNewLook || !screenshot ? await this._getPicture() : undefined;
    if (!this._draft || this._plugin.name !== name || !(await this._send("save", this._getDraft()))) return;
    await this._savePicture(name, picture);
    await this._reopen(this._text("saved"));
  }

  // Shows the plugin again as it is now, on the same tab
  async _reopen(status) {
    const { name } = this._plugin;
    const tab = this._tab;
    const language = this._language;
    try {
      await this._load();
    } catch (err) {
      console.error("View Assist plugins:", err);
      this._close();
      return;
    }
    this._open(this._info.plugins.find((plugin) => plugin.name === name));
    this._tab = tab;
    this._language = language;
    this._showTab();
    this._updateStatus(status);
  }

  // Returns if the change was saved, after showing any mistake
  async _send(command, data) {
    this._saving = true;
    this._updateStatus(this._text("saving"));
    try {
      await this._call(command, data);
      this._saving = false;
      return true;
    } catch (err) {
      this._saving = false;
      if (err.code === "invalid_plugin") this._showError(JSON.parse(err.message), Boolean(this._form));
      else console.error("View Assist plugins:", err);
      this._updateStatus(this._text("save_failed"), true);
      return false;
    }
  }
}

const ALERT_REFRESH = 5000;
const ALERT_KINDS = ["message", "camera", "icon"];
// View Assist turns the other built-in icons on and off itself
const ALERT_BUILT_IN_ICONS = ["home", "weather", "camera", "music", "wake"];
const ALERT_CATEGORIES = ["security", "house", "people", "weather", "other"];
const ALERT_FILE_SIZE = 64 * 1024;
const ALERT_UNITS = { seconds: 1, minutes: 60, hours: 3600 };
const ALERT_MAX_AFTER = 24 * 3600;
const ALERT_TEMPLATE_EXAMPLE = "{{ states('sensor.my_sensor') }}";
const ALERT_WAITS = [0, 60, 300, 600, 1800, 3600];
const createAlertTrigger = () => ({ entity_id: "", from: "", to: "", for: 0 });
const createAlertStop = () => ({
  triggers: [createAlertTrigger()], after: 0, show: false, remove_icon: "", icon: "", header: "", line1: "", line2: "", speech: "", timeout: 20,
});
// What is in the code of an alert. The satellites are different in each home
const createAlertCode = () => ({
  name: "", triggers: [createAlertTrigger()], kind: "message", status_icon: "", icon: "",
  header: "", line1: "", line2: "", cameras: [], speech: "", timeout: 20, wake_screen: false, urgent: false, stop: null,
});

// The alerts that show something when something happens at home. A list, and the page
// that edits one. An unsaved draft is kept while another page of the panel is shown
class AlertsPage {
  constructor(panel) {
    this._panel = panel;
  }

  get isDirty() {
    return Boolean(this._draft) && (Boolean(this._codeError) || !same(this._draft, this._saved));
  }

  _text(key, values) {
    return this._panel._text(key, values);
  }

  _call(command, data) {
    return this._panel._call({ type: `${DOMAIN}/alerts/${command}`, ...data });
  }

  render(main) {
    this._page = create("div", "mockup alerts");
    main.append(this._page);
    if (this._share) this._showShare();
    else if (this._setup) this._showSetup();
    else if (this._draft) {
      this._showEditor();
      if (this._builtIn) this._refreshIcons();
    } else this._showList();
  }

  // An icon can be made on its own page while a draft is kept
  async _refreshIcons() {
    try {
      await this._load();
    } catch (err) {
      console.error("View Assist alerts:", err);
      return;
    }
    if (!this._draft || this._setup || this._share) return;
    if (this._isCode) {
      this._changed();
      return;
    }
    this._showStart();
    this._showStop();
  }

  forget() {
    this._draft = this._saved = this._setup = this._share = this._codeError = undefined;
    this._isCode = false;
  }

  leave() {
    if (this._isSending) return;
    if (this.isDirty) this._ask("alert_leave_ask", "plugin_leave", () => this._close(), createLeavePlace(this._page));
    else this._close();
  }

  _close(status) {
    this.forget();
    this._panel._selectors = [];
    this._showList(status);
  }

  async _load() {
    const [{ alerts, showing }, { icons, built_in: builtIn }] = await Promise.all([
      this._call("get"),
      this._panel._call({ type: `${DOMAIN}/status_icons/get` }),
    ]);
    this._alerts = alerts;
    this._showing = showing;
    this._icons = [...icons].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    this._builtIn = builtIn;
  }

  async _showList(status = "") {
    const page = this._page;
    if (!this._alerts) page.replaceChildren(create("div", "notice", "…"));
    try {
      await this._load();
    } catch (err) {
      console.error("View Assist alerts:", err);
      page.replaceChildren(create("div", "notice", this._text("load_failed")));
      return;
    }
    if (page !== this._page || this._draft) return;

    this._message = create("div", "hint", status);
    this._message.setAttribute("aria-live", "polite");
    const title = create("div", "title");
    const add = create("button", "primary", this._text("alert_new"));
    add.addEventListener("click", () => this._open());
    title.append(create("h2", "", this._text("alerts")), add);
    this._rows = create("div");
    const tabs = create("div", "tabs");
    tabs.append(...[false, true].map((isBrowsing) => {
      const tab = create("button", "", isBrowsing ? this._text("plugins_browse") : this._text("alerts_mine", { count: this._alerts.length }));
      tab.setAttribute("aria-pressed", isBrowsing === Boolean(this._isBrowsing));
      tab.addEventListener("click", () => {
        this._isBrowsing = isBrowsing;
        this._showList();
      });
      return tab;
    }));
    page.replaceChildren(title, create("div", "intro", this._text("alerts_intro")), tabs, this._rows, this._message);
    if (this._isBrowsing) {
      clearInterval(this._timer);
      this._showBrowser(this._rows);
      return;
    }
    this._showRows();
    this._watch(page);
  }

  // The alerts that others made, under a heading for each kind
  async _showBrowser(body) {
    if (!this._store) body.replaceChildren(create("div", "notice", "…"));
    const file = create("input");
    file.type = "file";
    // Files were JSON before
    file.accept = ".yaml,.yml,.json";
    file.hidden = true;
    file.setAttribute("aria-label", this._text("alert_from_file"));
    file.addEventListener("change", () => this._openFile(file));
    const add = create("button", "outlined", this._text("alert_from_file"));
    add.addEventListener("click", () => file.click());
    const line = create("div", "line");
    line.append(create("div", "hint grow", this._text("alert_from_file_hint")), file, add);
    const parts = [];
    try {
      this._store = await this._call("browse", { language: this._language });
      if (this._store.is_local) parts.push(create("div", "warning", this._text("alerts_browse_local")));
      ALERT_CATEGORIES.forEach((category) => {
        const found = this._store.alerts.filter((shared) => shared.category === category);
        if (found.length) parts.push(create("h3", "", this._text(`alert_category_${category}`)), ...found.map((shared) => this._createSharedRow(shared)));
      });
    } catch (err) {
      console.error("View Assist alerts:", err);
      parts.push(create("div", "notice", this._text("alerts_browse_failed")));
    }
    if (body.isConnected) body.replaceChildren(...parts, line);
  }

  get _language() {
    return this._panel._hass.locale?.language || "en";
  }

  _isInstalled({ name }) {
    return this._alerts.some(({ source }) => source && !source.is_file && source.name === name);
  }

  _createSharedRow(shared) {
    const row = create("div", "item");
    const open = create("button", "plugin-open");
    const about = create("div", "grow", shared.display_name);
    about.append(create("span", "hint", shared.description), create("span", "hint", this._text("alert_by", { author: shared.author })));
    open.append(this._createScreen(shared.alert, "plugin-thumb"), about);
    open.addEventListener("click", () => this._openSetup(shared));
    const isInstalled = this._isInstalled(shared);
    const label = this._text(isInstalled ? "alert_add_another" : "plugin_install");
    const install = create("button", "outlined", label);
    install.setAttribute("aria-label", `${label}: ${shared.display_name}`);
    install.addEventListener("click", () => this._openSetup(shared));
    row.append(open, ...(isInstalled ? [create("span", "badge done fixed", this._text("plugin_installed"))] : []), install);
    return row;
  }

  async _openFile(input) {
    const [file] = input.files;
    if (!file) return;
    this._message.textContent = "";
    this._message.classList.remove("error");
    try {
      if (file.size > ALERT_FILE_SIZE) throw new Error("The file is too big");
      const content = await file.text();
      this._openSetup(await this._call("check", { content, language: this._language }), true);
    } catch (err) {
      console.error("View Assist alerts:", err);
      input.value = "";
      this._message.classList.add("error");
      this._message.textContent = this._text("alert_file_wrong");
      this._message.scrollIntoView({ block: "center" });
    }
  }

  // A shared alert becomes a draft, whose devices are still to be chosen
  _openSetup(shared, isFile = false) {
    const { name, version, author } = shared;
    const { keep_icon: _keepsIcon, ...alert } = structuredClone(shared.alert);
    const picture = this._getStatusIcon(shared.alert);
    const icon = picture ? this._suggestIcon(picture) : undefined;
    alert.status_icon = icon?.name ?? "";
    if (alert.stop) alert.stop.remove_icon = alert.status_icon;
    const triggers = [...alert.triggers, ...(alert.stop?.triggers ?? [])].map((trigger) => {
      const { device, ask, ...states } = trigger;
      delete trigger.device;
      delete trigger.ask;
      trigger.entity_id = "";
      return { trigger, device, ask, states };
    });
    const taken = this._alerts.map((item) => item.name.toLowerCase());
    let title = shared.display_name;
    for (let number = 2; taken.includes(title.toLowerCase()); number += 1) title = `${shared.display_name} ${number}`;
    this._draft = { ...alert, name: title, enabled: true, satellites: [], cameras: [], source: { name, version, author, is_file: isFile } };
    this._saved = structuredClone(this._draft);
    this._setup = { shared, triggers, isFile, newIcon: icon?.id ? undefined : icon };
    this._showSetup();
    this._scrollToTitle();
  }

  // The status icon of this home with the same picture, or a new one that is made when the alert is installed
  _suggestIcon(picture) {
    const own = this._icons.find(({ icon }) => icon === picture);
    if (own) return own;
    const title = picture.split(":")[1].replaceAll("-", " ");
    const taken = [...this._icons.map((icon) => icon.name), ...Object.keys(this._builtIn), "menu"];
    let name = title;
    for (let number = 2; taken.includes(name); number += 1) name = `${title} ${number}`;
    return { name, icon: picture, tap: "none" };
  }

  // Returns false if the new status icon could not be made
  async _saveNewIcon(alert) {
    const icon = this._setup?.newIcon;
    if (!icon || alert.status_icon !== icon.name || this._icons.some(({ name }) => name === icon.name)) return true;
    try {
      await this._panel._call({ type: `${DOMAIN}/status_icons/save`, icon });
    } catch (err) {
      console.error("View Assist alerts:", err);
      this._updateStatus(this._text("save_failed"), true);
      return false;
    }
    this._icons.push(icon);
    return true;
  }

  _showSetup() {
    const { shared, isFile } = this._setup;
    const draft = this._draft;
    this._panel._selectors = [];
    const title = create("div", "title");
    title.append(
      createIconButton("mdi:arrow-left", this._text("alert_back"), () => this.leave()),
      create("h2", "", shared.display_name),
      ...(!isFile && this._isInstalled(shared) ? [create("span", "badge done fixed", this._text("plugin_installed"))] : []),
    );
    const chips = create("div", "chips");
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", this._text("alert_satellites"));
    this._showChips(chips);

    const fields = create("div", "alert-fields");
    fields.append(
      this._createInput("alert_name", draft, "name", "alert_name_hint"),
      ...shared.devices.map((device) => this._createQuestion(device)),
      ...(draft.kind === "camera"
        ? [this._createSelector("alert_cameras", { entity: { multiple: true, domain: "camera" } }, draft.cameras, (value) => (draft.cameras = value || []))]
        : []),
      this._createIconPicker("alert_status_icon", draft, "status_icon", (old) => {
        if (draft.stop?.remove_icon === old) draft.stop.remove_icon = draft.status_icon;
      }),
    );
    const questions = create("section", "editor");
    questions.append(create("h3", "", this._text("alert_setup")), fields, create("div", "label", this._text("alert_satellites")), chips);
    this._screen = this._createScreen(draft);
    const spoken = create("div", "grow");
    spoken.append(...this._createSpoken(draft), create("div", "hint", this._text("alert_setup_hint")));
    const about = create("div", "alert-about");
    about.append(this._screen, spoken);
    const preview = create("section", "editor");
    preview.append(create("h3", "", this._text("alert_preview")), about);
    const space = create("div", "alert-setup");
    space.append(preview, questions);
    this._question = create("div");

    this._status = create("span", "status");
    this._status.setAttribute("aria-live", "polite");
    this._testButton = create("button", "outlined", this._text("alert_test"));
    this._testButton.addEventListener("click", () => this._test());
    this._saveButton = create("button", "primary", this._text("plugin_install"));
    this._saveButton.addEventListener("click", () => this._save());
    this._convertButton = this._shareButton = undefined;
    const footer = create("footer");
    footer.append(this._status, this._testButton, this._saveButton);

    this._page.replaceChildren(
      title,
      create("div", "intro", shared.description),
      create("div", "hint", this._text("plugin_by", { version: shared.version, author: shared.author })),
      ...(isFile ? [create("div", "warning", this._text("alert_file_hint"))] : []),
      space,
      this._question,
      footer,
    );
    this._updateStatus("");
  }

  // The texts that a drawing of the screen does not have
  _createSpoken({ speech, stop }) {
    const shown = stop?.show ? [stop.header, stop.line1, stop.line2].filter(Boolean).join(", ") : "";
    return [
      ["alert_says", speech],
      ["alert_stop_shows", shown],
      ["alert_stop_says", stop?.speech],
    ].filter(([, text]) => text).map(([key, text]) => create("div", "hint", this._text(key, { text })));
  }

  // One device can be used by more than one trigger, such as to start and to stop
  _createQuestion({ key, question, filter }) {
    const parts = this._setup.triggers.filter(({ device }) => device === key);
    const box = create("div");
    const details = create("div");
    const showDetails = () => {
      details.replaceChildren(...(parts[0].trigger.entity_id ? parts.flatMap((part) => this._createAnswers(part)) : []));
    };
    const selector = this._createSelector("alert_entity", { entity: { filter } }, parts[0].trigger.entity_id, (value) => {
      const hasState = !["event", "button", "input_button"].includes(value.split(".")[0]);
      parts.forEach(({ trigger, states }) => {
        trigger.entity_id = value;
        trigger.from = hasState ? states.from : "";
        trigger.to = hasState ? states.to : "";
      });
      showDetails();
    });
    selector.label = question;
    box.append(selector, details);
    showDetails();
    return box;
  }

  _createAnswers({ trigger, ask, states }) {
    const answers = [];
    if (trigger.entity_id.startsWith("event.")) answers.push(...this._createStates(trigger));
    else if (ask) {
      ["to", ...(states.from ? ["from"] : [])].forEach((key) => {
        answers.push(this._createSelector(`alert_${key}`, { state: { entity_id: trigger.entity_id } }, trigger[key], (value) => (trigger[key] = value)));
      });
    }
    if (states.for) answers.push(this._createWait(trigger));
    return answers;
  }

  // The draft without the optional devices that were not chosen
  _finishSetup() {
    const alert = structuredClone(this._draft);
    if (alert.stop) {
      alert.stop.triggers = alert.stop.triggers.filter((trigger) => trigger.entity_id);
      if (!alert.stop.triggers.length && !alert.stop.after) alert.stop = null;
    }
    return alert;
  }

  _findSetupMistake() {
    const { shared, triggers } = this._setup;
    const isOptional = (key) => shared.devices.find((device) => device.key === key).optional;
    if (triggers.some(({ trigger, device }) => !trigger.entity_id && !isOptional(device))) return "alert_need_device";
    const isPress = ({ entity_id: id }) => ["event", "button", "input_button"].includes(id.split(".")[0]);
    if (triggers.some(({ trigger, ask }) => ask && trigger.entity_id && !trigger.to && !trigger.from && !isPress(trigger))) return "alert_need_state";
    return undefined;
  }

  _openShare() {
    const { name, source, triggers, stop } = this._saved;
    const starts = [...new Set(triggers.map((trigger) => trigger.entity_id))];
    const stops = [...new Set((stop?.triggers ?? []).map((trigger) => trigger.entity_id))].filter((id) => !starts.includes(id));
    this._share = {
      name,
      description: "",
      author: source?.author ?? this._panel._hass.user?.name ?? "",
      category: "other",
      questions: Object.fromEntries([
        ...starts.map((id) => [id, this._text("alert_question_start")]),
        ...stops.map((id) => [id, this._text("alert_question_stop")]),
      ]),
    };
    this._showShare();
    this._scrollToTitle();
  }

  _showShare() {
    const share = this._share;
    const alert = this._saved;
    this._panel._selectors = [];
    const title = create("div", "title");
    title.append(
      createIconButton("mdi:arrow-left", this._text("cancel"), () => {
        this._share = undefined;
        this._showEditor();
      }),
      create("h2", "", this._text("alert_share_title", { name: alert.name })),
    );
    const result = create("div");
    const status = create("span", "status");
    status.setAttribute("aria-live", "polite");
    const createField = (label, values, key, placeholder) => {
      const input = create("input");
      input.value = values[key];
      input.maxLength = 300;
      if (placeholder) input.placeholder = this._text(placeholder);
      input.addEventListener("input", () => {
        values[key] = input.value;
        result.replaceChildren();
        status.textContent = "";
      });
      return input;
    };
    const category = create("select");
    ALERT_CATEGORIES.forEach((key) => {
      const option = create("option", "", this._text(`alert_category_${key}`));
      option.value = key;
      category.append(option);
    });
    category.value = share.category;
    category.addEventListener("change", () => {
      share.category = category.value;
      result.replaceChildren();
    });
    const about = create("section", "editor");
    about.append(
      create("h3", "", this._text("alert_share_about")),
      this._createLabel("alert_name", createField("alert_name", share, "name")),
      this._createLabel("alert_share_description", createField("alert_share_description", share, "description", "alert_share_description_hint")),
      this._createLabel("alert_share_author", createField("alert_share_author", share, "author"), "alert_share_author_hint"),
      this._createLabel("alert_share_category", category),
      create("h3", "", this._text("alert_share_questions")),
      create("div", "hint", this._text("alert_share_questions_hint")),
      ...Object.keys(share.questions).map((id) => {
        const box = create("label", "field");
        box.append(create("span", "label", this._nameEntity(id)), createField("", share.questions, id));
        return box;
      }),
    );
    const preview = create("section", "editor");
    preview.append(
      create("h3", "", this._text("alert_preview")),
      this._createScreen(alert),
      ...this._createSpoken(alert),
      create("div", "warning", this._text("alert_share_private")),
    );
    const grid = create("div", "alert-grid");
    grid.append(about, preview);
    const space = create("div", "alert-space");
    space.append(grid);

    const make = create("button", "primary", this._text("alert_share_make"));
    make.addEventListener("click", async () => {
      status.classList.remove("failed");
      const { questions, ...info } = share;
      if (![info.name, info.author, ...Object.values(questions)].every((text) => text.trim())) {
        status.classList.add("failed");
        status.textContent = this._text("alert_share_need");
        return;
      }
      make.disabled = true;
      try {
        const content = await this._call("share", { alert_id: alert.id, language: this._language, questions, ...info });
        result.replaceChildren(...this._createFile(content));
        status.textContent = this._text("alert_share_ready");
        result.scrollIntoView({ block: "nearest" });
      } catch (err) {
        console.error("View Assist alerts:", err);
        status.classList.add("failed");
        status.textContent = this._text(err.code === "invalid_alert" ? "alert_share_wrong" : "save_failed");
      }
      make.disabled = false;
    });
    const footer = create("footer");
    footer.append(status, make);
    this._page.replaceChildren(title, create("div", "intro", this._text("alert_share_intro")), space, result, footer);
  }

  // The file, and what is in it so that nothing is shared unseen
  _createFile({ name, text }) {
    const download = create("button", "outlined", this._text("alert_share_download"));
    download.addEventListener("click", () => {
      const link = create("a");
      link.href = URL.createObjectURL(new Blob([text], { type: "application/yaml" }));
      link.download = `${name}.yaml`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
    const line = create("div", "line");
    line.append(create("h3", "grow", `${name}.yaml`), download);
    const box = create("section", "editor");
    box.append(line, create("pre", "alert-file", text));
    return [box];
  }

  _showRows() {
    const language = this._panel._hass.locale?.language || "en";
    const alerts = [...this._alerts].sort((a, b) => a.name.localeCompare(b.name, language, { numeric: true }));
    this._rows.replaceChildren(
      ...(alerts.length ? alerts.map((alert) => this._createRow(alert)) : [create("div", "notice", this._text("alerts_none"))]),
    );
  }

  // An alert can start or stop while the list is open
  _watch(page) {
    clearInterval(this._timer);
    const timer = (this._timer = setInterval(async () => {
      if (page !== this._page || !page.isConnected || this._draft) {
        clearInterval(timer);
        return;
      }
      const before = this._showing;
      try {
        await this._load();
      } catch {
        return;
      }
      if (page === this._page && !this._draft && !same(before, this._showing)) this._showRows();
    }, ALERT_REFRESH));
  }

  _createRow(alert) {
    const row = create("div", alert.enabled ? "item" : "item off");
    const open = create("button", "plugin-open");
    const about = create("div", "grow", alert.name);
    about.append(
      create("span", "hint", this._text("alert_starts", { when: this._describe(alert.triggers) })),
      create("span", "hint", this._text("alert_stops", { when: this._describeStop(alert) })),
      create("span", "hint", this._text("alert_on", { satellites: this._nameSatellites(alert) })),
    );
    if (alert.source) about.append(create("span", "hint", this._text("alert_by", { author: alert.source.author })));
    open.append(this._createScreen(alert, "plugin-thumb"), about);
    open.addEventListener("click", () => this._open(alert));
    const edit = create("button", "outlined", this._text("plugin_edit"));
    edit.setAttribute("aria-label", `${this._text("plugin_edit")}: ${alert.name}`);
    edit.addEventListener("click", () => this._open(alert));
    const toggle = createSwitch(alert.name, alert.enabled, (enabled) =>
      this._change(toggle, "switch", { alert_id: alert.id, enabled }),
    );
    row.append(open);
    if (this._showing.includes(alert.id)) {
      const clear = create("button", "outlined", this._text("alert_clear"));
      clear.setAttribute("aria-label", `${this._text("alert_clear")}: ${alert.name}`);
      clear.addEventListener("click", () => this._change(clear, "clear", { alert_id: alert.id }));
      row.append(create("span", "badge done fixed", this._text("alert_showing")), clear);
    }
    row.append(edit, toggle);
    return row;
  }

  // A change that is made in the list
  async _change(button, command, data) {
    const page = this._page;
    button.disabled = true;
    this._message.textContent = this._text("saving");
    let status = "saved";
    try {
      await this._call(command, data);
      await this._load();
    } catch (err) {
      console.error("View Assist alerts:", err);
      status = "save_failed";
    }
    if (page !== this._page || this._draft) return;
    this._message.textContent = this._text(status);
    this._showRows();
  }

  _nameEntity(entityId) {
    return this._panel._hass.states[entityId]?.attributes.friendly_name || entityId;
  }

  _nameState(entityId, state) {
    const { states, formatEntityState: format } = this._panel._hass;
    return (states[entityId] && !entityId.startsWith("event.") && format?.(states[entityId], state)) || state;
  }

  _describe(triggers) {
    return triggers
      .map((trigger) => {
        const { entity_id: entityId, from, to } = trigger;
        const text = this._text(`alert_when${from ? "_from" : ""}${to ? "_to" : ""}`, {
          name: this._nameEntity(entityId),
          from: this._nameState(entityId, from),
          to: this._nameState(entityId, to),
        });
        return trigger.for ? this._text("alert_when_for", { when: text, time: this._nameWait(trigger.for) }) : text;
      })
      .join(` ${this._text("alert_or")} `);
  }

  _describeStop(alert) {
    const { stop } = alert;
    if (!stop && alert.status_icon) return this._text("alert_stops_clear");
    const after = stop ? stop.after : alert.timeout;
    return [
      ...(after ? [this._text("alert_stops_after", { time: this._nameWait(after) })] : []),
      ...(stop?.triggers.length ? [this._describe(stop.triggers)] : []),
    ].join(` ${this._text("alert_or")} `);
  }

  _nameSatellites({ satellites }) {
    if (satellites === "all") return this._text("alert_all");
    return this._satellites.filter((entry) => satellites.includes(entry.entry_id)).map(({ title }) => title).join(", ") || "-";
  }

  get _satellites() {
    return this._panel._entries.filter((entry) => !entry.is_master);
  }

  _nameWait(seconds) {
    if (!seconds) return this._text("alert_right_away");
    if (seconds % 60) return this._text("alert_seconds", { count: seconds });
    if (seconds % 3600 === 0) return seconds === 3600 ? this._text("alert_hour") : this._text("alert_hours", { count: seconds / 3600 });
    return seconds === 60 ? this._text("alert_minute") : this._text("alert_minutes", { count: seconds / 60 });
  }

  // The name of the status icon of an alert, or its picture if the alert is shared
  _getStatusIcon({ kind, icon, status_icon: name, keep_icon: keepsIcon }) {
    return name || (keepsIcon || kind === "icon" ? icon : "");
  }

  // How a status icon looks. A shared alert only has a picture, and an older alert has that as its name
  _findIcon(name) {
    if (!name) return undefined;
    if (name.startsWith("mdi:")) return { icon: name };
    const { newIcon } = this._setup ?? {};
    return this._icons.find((item) => item.name === name) ?? (newIcon?.name === name ? newIcon : this._builtIn[name] && { icon: this._builtIn[name] });
  }

  // A list of the status icons, with the look of the chosen one
  _createIconPicker(label, values, key, onChange) {
    const select = create("select");
    const createOption = (name, text = name) => {
      const option = create("option", "", text);
      option.value = name;
      return option;
    };
    const createGroup = (title, names) => {
      const group = create("optgroup");
      group.label = this._text(title);
      group.append(...names.map((name) => createOption(name)));
      return names.length ? [group] : [];
    };
    const own = this._icons.map(({ name }) => name);
    const { newIcon } = this._setup ?? {};
    const isNew = newIcon && !own.includes(newIcon.name);
    select.append(
      createOption("", this._text("alert_icon_none")),
      ...(isNew ? [createOption(newIcon.name, this._text("alert_icon_new", { name: newIcon.name }))] : []),
      ...createGroup("icons_mine", own),
      ...createGroup("icons_built_in", ALERT_BUILT_IN_ICONS),
    );
    // One that was deleted or renamed since
    if (![...select.options].some(({ value }) => value === values[key])) select.append(createOption(values[key]));
    select.value = values[key];
    const box = create("span", "alert-pick");
    const draw = () => {
      box.querySelector("ha-icon")?.remove();
      const look = this._findIcon(values[key]);
      const icon = createIcon(look?.icon ?? (values[key] ? "mdi:alert-circle-outline" : "mdi:cancel"));
      box.append(icon);
      if (look) styleIcon(icon, look);
    };
    select.addEventListener("change", () => {
      const old = values[key];
      values[key] = select.value;
      draw();
      onChange?.(old);
      this._changed();
    });
    box.append(select);
    draw();
    return this._createLabel(label, box);
  }

  // A text of the drawing. A template is filled in by Home Assistant, a moment after the last key
  _createWords(tag, text) {
    const element = create(tag, "", text);
    if (!/\{[{%#]/.test(text ?? "")) return element;
    this._filledIn ??= {};
    element.textContent = this._filledIn[text] ?? "…";
    setTimeout(async () => {
      if (!element.isConnected) return;
      try {
        this._filledIn[text] = String(await this._panel._hass.callApi("POST", "template", { template: text }));
      } catch (err) {
        console.warn("View Assist alerts:", err.body?.message ?? err);
        this._filledIn[text] = this._text("alert_wrong_template");
      }
      element.textContent = this._filledIn[text];
    }, 500);
    return element;
  }

  // A drawing of what a satellite shows
  _createScreen(alert, className = "") {
    const screen = create("div", `alert-screen ${className}`);
    screen.setAttribute("aria-hidden", "true");
    const time = new Date().toLocaleTimeString(this._panel._hass.locale?.language, { hour: "numeric", minute: "2-digit" });
    const isIcon = alert.kind === "icon";
    const look = this._findIcon(this._getStatusIcon(alert));
    const scene = create("div", isIcon ? "scene idle" : "scene");
    scene.append(create("div", "time", time.replace(/\s?[AP]M$/i, "")));
    if (alert.kind === "camera") {
      const camera = create("div", "camera");
      camera.append(createIcon("mdi:cctv"));
      scene.append(camera);
    } else if (!isIcon) {
      const box = create("div", "box");
      const words = create("div");
      words.append(this._createWords("b", alert.header), this._createWords("div", alert.line1), this._createWords("div", alert.line2));
      if (alert.icon) box.append(createIcon(alert.icon));
      box.append(words);
      scene.append(box);
    }
    if (look) {
      const small = create("div", "small");
      const icon = createIcon(look.icon);
      styleIcon(icon, look);
      small.append(icon);
      scene.append(small);
    }
    screen.append(scene);
    return screen;
  }

  _open(alert) {
    this._saved = alert ?? { ...createAlertCode(), icon: "mdi:bell", enabled: true, satellites: [] };
    this._draft = structuredClone(this._saved);
    this._stop = this._draft.stop;
    this._showEditor();
    this._scrollToTitle();
  }

  // Form controls of Home Assistant get their height later, which moves the page
  _scrollToTitle() {
    const page = this._page;
    page.scrollIntoView();
    setTimeout(() => page.scrollIntoView(), 300);
  }

  _showEditor() {
    const draft = this._draft;
    this._panel._selectors = [];
    const title = create("div", "title");
    this._testButton = create("button", "outlined", this._text("alert_test"));
    this._testButton.addEventListener("click", () => this._test());
    const toggle = create("button", "outlined", this._text(this._isCode ? "icon_show_form" : "icon_show_code"));
    toggle.addEventListener("click", () => {
      if (this._codeError) return;
      this._isCode = !this._isCode;
      this._showEditor();
    });
    title.append(
      createIconButton("mdi:arrow-left", this._text("alert_back"), () => this.leave()),
      create("h2", "", this._saved.name || this._text("alert_new")),
      toggle,
      this._testButton,
    );
    const name = this._createInput("alert_name", draft, "name", "alert_name_hint");
    const chips = create("div", "chips");
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", this._text("alert_satellites"));
    this._showChips(chips);

    this._start = create("section", "editor");
    this._stopBox = create("section", "editor");
    this._preview = create("section", "editor");
    const about = create("section", "editor");
    about.append(...(this._isCode ? [] : [name]), create("div", "label", this._text("alert_satellites")), chips);
    const space = create("div", "alert-setup");
    space.append(this._preview, about, ...(this._isCode ? [this._createCode()] : [this._start, this._stopBox]));
    this._question = create("div");

    this._status = create("span", "status");
    this._status.setAttribute("aria-live", "polite");
    this._saveButton = create("button", "primary", this._text("save"));
    this._saveButton.addEventListener("click", () => this._save());
    const footer = create("footer");
    footer.append(this._status);
    if (draft.id) {
      const remove = create("button", "", this._text("alert_delete"));
      remove.addEventListener("click", () =>
        this._ask("alert_delete_ask", "alert_delete", async () => {
          if (await this._send("delete", { alert_id: draft.id })) this._close(this._text("alert_deleted", { name: this._saved.name }));
        }),
      );
      this._convertButton = create("button", "", this._text("alert_convert"));
      this._convertButton.addEventListener("click", () => this._ask("alert_convert_ask", "alert_convert", () => this._convert()));
      this._shareButton = create("button", "", this._text("alert_share"));
      this._shareButton.addEventListener("click", () => this._openShare());
      footer.append(remove, this._convertButton, this._shareButton);
    } else this._convertButton = this._shareButton = undefined;
    footer.append(this._saveButton);

    this._page.replaceChildren(title, space, this._question, footer);
    if (!this._isCode) {
      this._showStart();
      this._showStop();
    }
    this._showPreview();
    this._updateStatus();
  }

  // The alert as text, to share it. Settings that were not changed are left out
  _createCode() {
    // The text is made again from the draft, so a mistake in it is gone
    this._codeError = undefined;
    const shorten = (values, base, always) =>
      Object.fromEntries(Object.keys(base).filter((key) => always.includes(key) || !same(values[key], base[key])).map((key) => [key, values[key]]));
    const shortenTriggers = (triggers) => triggers.map((trigger) => shorten(trigger, createAlertTrigger(), ["entity_id"]));
    const code = shorten(this._draft, createAlertCode(), ["name", "triggers", "kind"]);
    if (code.kind !== "message") delete code.icon;
    code.triggers = shortenTriggers(code.triggers);
    if (code.stop) {
      code.stop = shorten(code.stop, createAlertStop(), ["triggers"]);
      code.stop.triggers = shortenTriggers(code.stop.triggers);
      if (!code.stop.triggers.length) delete code.stop.triggers;
    }
    const box = create("section", "editor");
    box.append(create("div", "hint", this._text("alert_code_hint")), this._createYaml(code, "alert_wrong_code", (value) => this._readCode(value)));
    return box;
  }

  // Takes over the settings in the code, or returns what is wrong with it
  _readCode(code) {
    try {
      // The draft is changed in place, because the buttons of the page use it
      Object.assign(this._draft, this._readSettings(code, createAlertCode()));
    } catch (err) {
      return err.message;
    }
    this._stop = this._draft.stop;
    return undefined;
  }

  // Returns the settings with what is missing filled in. The error is shown to the user
  _readSettings(code, base) {
    if (!code || typeof code !== "object" || Array.isArray(code)) throw new Error(this._text("alert_wrong_code"));
    for (const [name, entered] of Object.entries(code)) {
      if (!Object.hasOwn(base, name)) throw new Error(this._text("icon_unknown_setting", { name }));
      if (entered === null) continue;
      const type = typeof base[name];
      // A state such as 5 or true is text here
      const value = type === "string" && ["number", "boolean"].includes(typeof entered) ? String(entered) : entered;
      let isRight = typeof value === type;
      if (name === "kind") isRight = ALERT_KINDS.includes(value);
      else if (name === "cameras") isRight = Array.isArray(value) && value.every((id) => /^camera\.\w+$/.test(id));
      else if (name === "triggers") isRight = Array.isArray(value) && value.length > 0;
      else if (type === "number") isRight = Number.isInteger(value) && value >= 0;
      if (!isRight) throw new Error(this._text("icon_wrong_setting", { name }));
      if (name === "triggers") base[name] = value.map((trigger) => this._readSettings(trigger, createAlertTrigger()));
      else if (name === "stop") base[name] = this._readSettings(value, { ...createAlertStop(), ...(value.after && { triggers: [] }) });
      else base[name] = value;
    }
    return base;
  }

  // The YAML editor of Home Assistant. read takes over the value, or returns what is wrong with it
  _createYaml(value, wrong, read) {
    return this._createLoaded("ha-yaml-editor", { object: {} }, (editor) => {
      editor.defaultValue = value;
      editor.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        const { value: entered, isValid } = event.detail;
        this._codeError = isValid ? read(entered) : this._text(wrong);
        this._changed();
      });
    });
  }

  // An element of Home Assistant that is only loaded with the selector that uses it
  _createLoaded(tag, selector, setUp) {
    const box = create("div");
    const loader = create("ha-selector");
    loader.hidden = true;
    loader.hass = this._panel._hass;
    loader.selector = selector;
    box.append(loader);
    customElements.whenDefined(tag).then(() => {
      const element = create(tag);
      element.hass = this._panel._hass;
      setUp(element);
      this._panel._selectors.push(element);
      box.replaceChildren(element);
    });
    return box;
  }

  _showChips(chips) {
    const draft = this._draft;
    const isAll = draft.satellites === "all";
    const createChip = (text, isOn, onClick) => {
      const chip = create("button", "outlined", text);
      chip.setAttribute("aria-pressed", isOn);
      chip.addEventListener("click", () => {
        onClick();
        const index = [...chips.children].indexOf(chip);
        this._showChips(chips);
        chips.children[index].focus();
        this._changed();
      });
      return chip;
    };
    chips.replaceChildren(
      createChip(this._text("alert_all"), isAll, () => (draft.satellites = isAll ? [] : "all")),
      ...this._satellites.map(({ entry_id: id, title }) => {
        const isOn = !isAll && draft.satellites.includes(id);
        return createChip(title, isOn, () => {
          const chosen = isAll ? [] : draft.satellites;
          draft.satellites = isOn ? chosen.filter((item) => item !== id) : [...chosen, id];
        });
      }),
    );
  }

  _createLabel(label, control, hint) {
    const box = create("label", "field");
    box.append(create("span", "label", this._text(label)), control);
    if (hint) box.append(create("span", "hint", this._text(hint)));
    return box;
  }

  _createInput(label, values, key, placeholder) {
    const input = create("input");
    input.value = values[key];
    if (placeholder) input.placeholder = this._text(placeholder);
    input.addEventListener("input", () => {
      values[key] = input.value;
      this._changed();
    });
    return this._createLabel(label, input);
  }

  _createTimeout(values) {
    const input = create("input");
    input.type = "number";
    input.min = 5;
    input.max = 3600;
    input.value = values.timeout;
    input.addEventListener("input", () => {
      values.timeout = Number(input.value);
      this._changed();
    });
    return this._createLabel("alert_timeout", input);
  }

  _createSelect(label, options, value, onChange) {
    const select = create("select");
    options.forEach(([key, text]) => {
      const option = create("option", "", text);
      option.value = key;
      select.append(option);
    });
    select.value = value;
    select.addEventListener("change", () => {
      onChange(select.value);
      this._changed();
    });
    return this._createLabel(label, select);
  }

  // A form control of Home Assistant, which has its own label
  _createSelector(label, selector, value, onChange) {
    const element = create("ha-selector", "field");
    element.hass = this._panel._hass;
    element.selector = selector;
    element.required = false;
    element.label = this._text(label);
    element.value = value === "" ? undefined : value;
    element.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      element.value = event.detail.value;
      onChange(event.detail.value ?? "");
      this._changed();
    });
    this._panel._selectors = [...this._panel._selectors.filter((item) => item.isConnected), element];
    return element;
  }

  _createToggle(label, hint, isOn, onChange) {
    const row = create("div", "line toggle");
    const text = create("div", "grow", this._text(label));
    if (hint) text.append(create("div", "hint", this._text(hint)));
    row.append(text, createSwitch(this._text(label), isOn, (value) => {
      onChange(value);
      this._changed();
    }));
    return row;
  }

  // Next to each other where there is room
  _createFields(...parts) {
    const fields = create("div", "alert-fields even");
    fields.append(...parts);
    return fields;
  }

  _createTriggers(triggers, show) {
    const rows = triggers.flatMap((trigger, index) => {
      const { entity_id: entityId } = trigger;
      const entity = this._createSelector("alert_entity", { entity: {} }, entityId, (value) => {
        Object.assign(trigger, { entity_id: value, from: "", to: "" });
        show();
      });
      const parts = [this._createFields(entity, ...(entityId ? [...this._createStates(trigger), this._createWait(trigger)] : []))];
      if (entityId && !/^(event|button|input_button)\./.test(entityId)) parts.push(create("div", "hint", this._text("alert_state_hint")));
      if (triggers.length > 1) {
        const remove = create("button", "link", this._text("alert_remove_trigger"));
        remove.addEventListener("click", () => {
          triggers.splice(index, 1);
          show();
          this._changed();
        });
        parts.push(remove);
      }
      return [...(index ? [create("div", "or", this._text("alert_or"))] : []), ...parts];
    });
    const add = create("button", "link", this._text("alert_add_trigger"));
    add.addEventListener("click", () => {
      triggers.push(createAlertTrigger());
      show();
      this._changed();
    });
    return [create("div", "label", this._text("alert_when_label")), ...rows, add];
  }

  _createWait(trigger) {
    const waits = ALERT_WAITS.includes(trigger.for) ? ALERT_WAITS : [...ALERT_WAITS, trigger.for].sort((a, b) => a - b);
    return this._createSelect("alert_for", waits.map((wait) => [wait, this._nameWait(wait)]), trigger.for, (value) => (trigger.for = Number(value)));
  }

  // The state of an event or a button is the time of its last press, so that is not asked for
  _createStates(trigger) {
    const { entity_id: entityId } = trigger;
    const domain = entityId.split(".")[0];
    if (domain === "button" || domain === "input_button") return [];
    if (domain === "event") {
      const types = this._panel._hass.states[entityId]?.attributes.event_types ?? [];
      if (trigger.to && !types.includes(trigger.to)) types.push(trigger.to);
      if (types.length < 2 && !trigger.to) return [];
      return [this._createSelect("alert_event_type", [["", this._text("alert_any")], ...types.map((type) => [type, type])], trigger.to, (value) => (trigger.to = value))];
    }
    const fields = ["to", "from"].map((key) =>
      this._createSelector(`alert_${key}`, { state: { entity_id: entityId } }, trigger[key], (value) => (trigger[key] = value)),
    );
    if (domain === "sensor") this._addSeenStates(entityId, fields);
    return fields;
  }

  // Home Assistant does not know the states of most sensors with text, so those of the last week are offered
  async _addSeenStates(entityId, fields) {
    const { states, callWS } = this._panel._hass;
    const { unit_of_measurement: unit, state_class: isNumber, options } = states[entityId]?.attributes ?? {};
    if (unit || isNumber || options) return;
    this._seenStates ??= {};
    try {
      this._seenStates[entityId] ??= await callWS({
        type: "history/history_during_period",
        start_time: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
        entity_ids: [entityId],
        minimal_response: true,
        no_attributes: true,
      });
    } catch (err) {
      // The user can still type a state
      console.error("View Assist alerts:", err);
      return;
    }
    const seen = [...new Set((this._seenStates[entityId][entityId] ?? []).map(({ s }) => s))].filter((state) => state && !["unknown", "unavailable"].includes(state));
    // A sensor with this many has no fixed states
    if (!seen.length || seen.length > 30) return;
    const extra = seen.sort().map((state) => ({ value: state, label: state }));
    fields.forEach((field) => (field.selector = { state: { entity_id: entityId, extra_options: extra } }));
  }

  _createMessage(values) {
    return [
      this._createSelector("alert_icon", { icon: {} }, values.icon, (value) => (values.icon = value)),
      this._createInput("alert_header", values, "header"),
      this._createInput("alert_line1", values, "line1"),
      this._createInput("alert_line2", values, "line2"),
    ];
  }

  // Form controls of Home Assistant are empty at first, which would make the page jump
  _replace(box, parts) {
    box.style.minHeight = `${box.offsetHeight}px`;
    box.replaceChildren(...parts);
    setTimeout(() => (box.style.minHeight = ""), 500);
  }

  _showStart() {
    const draft = this._draft;
    const show = () => this._showStart();
    const kinds = create("div", "chips");
    kinds.setAttribute("role", "group");
    kinds.setAttribute("aria-label", this._text("alert_kind"));
    kinds.append(...ALERT_KINDS.map((kind) => {
      const chip = create("button", "outlined", this._text(`alert_kind_${kind}`));
      chip.setAttribute("aria-pressed", kind === draft.kind);
      chip.addEventListener("click", () => {
        draft.kind = kind;
        show();
        this._showStop();
        this._start.querySelector(`[aria-label="${this._text("alert_kind")}"] [aria-pressed="true"]`).focus({ preventScroll: true });
        this._changed();
      });
      return chip;
    }));
    const parts = {
      message: () => this._createMessage(draft),
      camera: () => [
        this._createSelector("alert_cameras", { entity: { multiple: true, domain: "camera" } }, draft.cameras, (value) => (draft.cameras = value || [])),
      ],
      icon: () => [],
    }[draft.kind]();
    parts.push(this._createInput("alert_speech", draft, "speech", "alert_speech_hint"));
    if (this._usesTimeout(draft)) parts.push(this._createTimeout(draft));
    const picker = this._createIconPicker("alert_status_icon", draft, "status_icon", (old) => {
      if (draft.stop?.after && !old !== !draft.status_icon) show();
      // The stop turns off the same icon, unless another was chosen there
      if (this._stop?.remove_icon !== old) return;
      this._stop.remove_icon = draft.status_icon;
      if (draft.stop) this._showStop();
    });
    this._replace(this._start, [
      create("h3", "", this._text("alert_start")),
      create("div", "hint", this._text("alert_start_hint")),
      ...this._createTriggers(draft.triggers, show),
      create("div", "label", this._text("alert_kind")),
      kinds,
      this._createFields(...parts),
      create("div", "hint", this._text("alert_template_hint", { example: ALERT_TEMPLATE_EXAMPLE })),
      this._createFields(picker),
      create("div", "hint", this._text("alert_status_icon_hint")),
    ]);
  }

  // Without a status icon, the time of the stop is also that of the screen
  _usesTimeout({ kind, stop, status_icon: icon }) {
    return kind !== "icon" && !(stop?.after && !icon);
  }

  // What stops the alert: a time, a device or both
  _createStopChoice(stop) {
    const chosen = !stop.after ? "device" : stop.triggers.length ? "both" : "after";
    const choices = ["after", "device", "both"].map((choice) => [choice, this._text(`alert_stop_${choice}`)]);
    const select = this._createSelect("alert_stop_when", choices, chosen, (choice) => {
      // What was filled in comes back when it is chosen again
      if (stop.triggers.length) this._stopTriggers = stop.triggers;
      if (stop.after) this._stopAfter = stop.after;
      stop.triggers = choice === "after" ? [] : stop.triggers.length ? stop.triggers : this._stopTriggers ?? [createAlertTrigger()];
      stop.after = choice === "device" ? 0 : stop.after || this._stopAfter || 60;
      this._showStart();
      this._showStop();
    });
    return this._createFields(select, ...(stop.after ? [this._createAfter(stop)] : []));
  }

  _createAfter(stop) {
    let unit = Object.keys(ALERT_UNITS).findLast((name) => stop.after % ALERT_UNITS[name] === 0) ?? "seconds";
    const input = create("input");
    input.type = "number";
    input.min = 1;
    input.value = stop.after / ALERT_UNITS[unit];
    const change = () => {
      // Not 0, which means that there is no time
      stop.after = Number(input.value) * ALERT_UNITS[unit] || -1;
      this._changed();
    };
    input.addEventListener("input", change);
    const select = create("select");
    select.setAttribute("aria-label", this._text("alert_unit"));
    select.append(...Object.keys(ALERT_UNITS).map((name) => {
      const option = create("option", "", this._text(`alert_unit_${name}`));
      option.value = name;
      return option;
    }));
    select.value = unit;
    select.addEventListener("change", () => {
      unit = select.value;
      change();
    });
    const box = create("div", "field alert-after");
    box.append(this._createLabel("alert_after", input), select);
    return box;
  }

  _showStop() {
    const draft = this._draft;
    const show = () => this._showStop();
    const title = create("div", "line");
    title.append(create("h3", "grow", this._text("alert_stop")), createSwitch(this._text("alert_stop_use"), Boolean(draft.stop), (isOn) => {
      // What was filled in comes back when it is turned on again
      this._stop ??= { ...createAlertStop(), remove_icon: draft.status_icon };
      draft.stop = isOn ? this._stop : null;
      if (this._stop.after) this._showStart();
      show();
      this._stopBox.querySelector("button.switch").focus();
      this._changed();
    }));
    const parts = [title, create("div", "hint", this._text(draft.stop ? "alert_stop_hint" : draft.kind === "icon" ? "alert_stop_off_icon_hint" : "alert_stop_off_hint"))];
    if (draft.stop) {
      const { stop } = draft;
      parts.push(
        this._createStopChoice(stop),
        ...(stop.after ? [create("div", "hint", this._text("alert_after_hint"))] : []),
        ...(stop.triggers.length ? this._createTriggers(stop.triggers, show) : []),
        this._createFields(
          this._createSelect("alert_then", [["clear", this._text("alert_then_clear")], ["show", this._text("alert_then_show")]], stop.show ? "show" : "clear", (value) => {
            stop.show = value === "show";
            show();
          }),
          ...(stop.show ? [...this._createMessage(stop), this._createTimeout(stop)] : []),
          this._createInput("alert_speech", stop, "speech", "alert_speech_hint"),
        ),
        this._createFields(this._createIconPicker("alert_remove_icon", stop, "remove_icon")),
        create("div", "hint", this._text("alert_remove_icon_hint")),
      );
    }
    this._replace(this._stopBox, parts);
  }

  _showPreview() {
    const draft = this._draft;
    this._screen = this._createScreen(draft);
    const toggles = create("div", "grow");
    toggles.append(
      this._createToggle("alert_wake", "alert_wake_hint", draft.wake_screen, (value) => (draft.wake_screen = value)),
      this._createToggle("alert_urgent", "alert_urgent_hint", draft.urgent, (value) => (draft.urgent = value)),
    );
    const about = create("div", "alert-about");
    // In the code they are settings as any other
    about.append(this._screen, ...(this._isCode ? [] : [toggles]));
    this._preview.replaceChildren(create("h3", "", this._text("alert_preview")), about);
  }

  _changed() {
    const screen = this._createScreen(this._draft);
    this._screen.replaceWith(screen);
    this._screen = screen;
    this._updateStatus();
  }

  _updateStatus(text = this._codeError, failed = Boolean(this._codeError)) {
    this._status.textContent = text ?? this._text(this.isDirty ? "unsaved" : "no_changes");
    this._status.classList.toggle("failed", failed);
    this._saveButton.disabled = (!this.isDirty && !this._setup) || Boolean(this._codeError) || Boolean(this._isSending);
    this._testButton.disabled = Boolean(this._codeError) || Boolean(this._isSending);
    // These are made from what is saved
    [this._convertButton, this._shareButton].filter(Boolean).forEach((button) => (button.disabled = this.isDirty || Boolean(this._isSending)));
  }

  // The first thing that is missing, or nothing
  _findMistake(isTest = false, draft = this._draft) {
    const { name, satellites, triggers, kind, cameras, status_icon: icon, stop } = draft;
    const isBlank = (values) => ![values.header, values.line1, values.line2].some((text) => text.trim());
    const isWrongTime = (values) => !Number.isInteger(values.timeout) || values.timeout < 5 || values.timeout > 3600;
    if (!isTest && !name.trim()) return "alert_need_name";
    if (!satellites.length) return "alert_need_satellites";
    if (!isTest && triggers.some((trigger) => !trigger.entity_id)) return "alert_need_start";
    if (kind === "message" && isBlank(draft)) return "alert_need_text";
    if (kind === "camera" && !cameras.length) return "alert_need_camera";
    if (kind === "icon" && !icon) return "alert_need_icon";
    if (this._usesTimeout(isTest ? { ...draft, stop: null } : draft) && isWrongTime(draft)) return "alert_need_time";
    if (isTest || !stop) return undefined;
    if (stop.after && (!Number.isInteger(stop.after) || stop.after < 5 || stop.after > ALERT_MAX_AFTER)) return "alert_need_after";
    if (stop.triggers.some((trigger) => !trigger.entity_id) || (!stop.after && !stop.triggers.length)) return "alert_need_stop";
    if (stop.show && isBlank(stop)) return "alert_need_stop_text";
    if (stop.show && isWrongTime(stop)) return "alert_need_time";
    return undefined;
  }

  // A new status icon does not exist yet, but its picture can be shown
  _getTestAlert() {
    const { newIcon } = this._setup ?? {};
    return newIcon?.name === this._draft.status_icon ? { ...this._draft, status_icon: newIcon.icon } : this._draft;
  }

  async _test() {
    const mistake = this._findMistake(true);
    if (mistake) this._updateStatus(this._text(mistake), true);
    else if (await this._send("test", { alert: this._getTestAlert() })) this._updateStatus(this._text("alert_tested"));
  }

  async _save() {
    const alert = this._setup ? this._finishSetup() : this._draft;
    const mistake = (this._setup && this._findSetupMistake()) ?? this._findMistake(false, alert);
    if (mistake) {
      this._updateStatus(this._text(mistake), true);
      return;
    }
    const status = this._setup ? this._text("plugin_install_done", { name: alert.name }) : this._text("saved");
    if (!(await this._saveNewIcon(alert)) || !(await this._send("save", { alert }))) return;
    this._isBrowsing = false;
    this._close(status);
  }

  // Makes a normal automation, and turns the alert off so that it is not shown twice
  async _convert() {
    const { id } = this._draft;
    const automationId = String(Date.now());
    this._isSending = true;
    this._updateStatus(this._text("saving"));
    try {
      const config = await this._call("automation", { alert_id: id });
      await this._panel._hass.callApi("POST", `config/automation/config/${automationId}`, config);
      await this._call("switch", { alert_id: id, enabled: false });
    } catch (err) {
      console.error("View Assist alerts:", err);
      this._isSending = false;
      this._updateStatus(this._text("save_failed"), true);
      return;
    }
    this._isSending = false;
    this.forget();
    navigate(`/config/automation/edit/${automationId}`);
  }

  async _send(command, data) {
    this._isSending = true;
    this._updateStatus(this._text("saving"));
    try {
      await this._call(command, data);
      this._isSending = false;
      return true;
    } catch (err) {
      console.error("View Assist alerts:", err);
      this._isSending = false;
      const key = { name_taken: "alert_name_taken", not_shown: "alert_not_shown", invalid_template: "alert_wrong_template" }[err.code] ?? "save_failed";
      this._updateStatus(this._text(key), true);
      return false;
    }
  }

  _ask(question, action, onConfirm, place = this._question) {
    const box = create("div", "editor plugin-question");
    const actions = create("div", "actions");
    const cancel = create("button", "", this._text("cancel"));
    cancel.addEventListener("click", () => place.replaceChildren());
    const confirm = create("button", "primary", this._text(action));
    confirm.addEventListener("click", async () => {
      confirm.disabled = true;
      await onConfirm();
      confirm.disabled = false;
    });
    actions.append(cancel, confirm);
    box.append(create("div", "", this._text(question)), actions);
    place.replaceChildren(box);
    box.scrollIntoView({ block: place === this._question ? "nearest" : "center" });
    cancel.focus({ preventScroll: true });
  }
}

const ICON_TAPS = ["none", "remove", "remove_all", "view", "entity", "voice", "action"];
const ICON_ANIMATIONS = ["", "blink", "pulse", "spin", "shake"];
const NEW_ICON = {
  name: "", icon: "", color: "", background: "", radius: 0, border: 0, border_color: "", size: 100, animation: "", speed: 3, css: "",
  tap: "none", view: "", entity_id: "", icon_off: "", command: "", speak: false, tap_action: {},
};
// The lowest and highest number that can be chosen
const ICON_RANGES = { size: [30, 100], radius: [0, 50], border: [0, 15], speed: [0.5, 10] };
// Always in the code of an icon, also when they are not changed
const ICON_CODE_KEYS = ["name", "icon", "tap"];
const ICON_ENTITY_DOMAINS = [
  "automation", "button", "climate", "cover", "fan", "group", "humidifier", "input_boolean", "input_button", "light", "lock",
  "media_player", "scene", "script", "siren", "switch", "valve",
];

// The status icons that users make themselves, by name. A list, and the page that edits one
class StatusIconsPage extends AlertsPage {
  _call(command, data) {
    return this._panel._call({ type: `${DOMAIN}/status_icons/${command}`, ...data });
  }

  forget() {
    super.forget();
    this._isActionYaml = false;
  }

  leave() {
    if (this._isSending) return;
    if (this.isDirty) this._ask("icon_leave_ask", "plugin_leave", () => this._close(), createLeavePlace(this._page));
    else this._close();
  }

  async _load() {
    this._info = await this._call("get");
  }

  async _showList(status = "") {
    const page = this._page;
    if (!this._info) page.replaceChildren(create("div", "notice", "…"));
    try {
      await this._load();
    } catch (err) {
      console.error("View Assist status icons:", err);
      page.replaceChildren(create("div", "notice", this._text("load_failed")));
      return;
    }
    if (page !== this._page || this._draft) return;

    const { icons, missing, built_in: builtIn } = this._info;
    const title = create("div", "title");
    const add = create("button", "primary", this._text("icon_new"));
    add.addEventListener("click", () => this._open());
    title.append(create("h2", "", this._text("icons")), add);
    const message = create("div", "hint", status);
    message.setAttribute("aria-live", "polite");
    const parts = [title, create("div", "intro", this._text("icons_intro")), message];
    if (missing.length) {
      parts.push(create("h3", "", this._text("icons_missing")), create("div", "hint", this._text("icons_missing_hint")));
      parts.push(...missing.map((name) => {
        const make = create("button", "outlined", this._text("icon_make"));
        make.setAttribute("aria-label", `${this._text("icon_make")}: ${name}`);
        make.addEventListener("click", () => this._open(undefined, name));
        return this._createItem("mdi:alert-circle-outline", name, "", make);
      }));
    }
    const sorted = [...icons].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    parts.push(create("h3", "", this._text("icons_mine")));
    if (!sorted.length) parts.push(create("div", "hint", this._text("icons_none")));
    parts.push(...sorted.map((icon) => {
      const edit = create("button", "outlined", this._text("plugin_edit"));
      edit.setAttribute("aria-label", `${this._text("plugin_edit")}: ${icon.name}`);
      edit.addEventListener("click", () => this._open(icon));
      const row = this._createItem(icon.icon, icon.name, this._describeTap(icon), edit);
      row.firstChild.className = "look";
      styleIcon(row.firstChild, icon);
      return row;
    }));
    const details = create("details");
    details.append(
      create("summary", "", this._text("icons_built_in")),
      ...Object.entries(builtIn).map(([name, icon]) => this._createItem(icon, name, this._text(`icon_built_in_${name}`))),
    );
    parts.push(create("h3"), details);
    page.replaceChildren(...parts);
  }

  _createItem(icon, name, hint, ...controls) {
    const row = create("div", "item");
    const text = create("div", "grow", name);
    if (hint) text.append(create("div", "hint", hint));
    row.append(createIcon(icon), text, ...controls);
    return row;
  }

  _describeTap({ tap, view, entity_id: entityId, command, tap_action: action }) {
    return this._text(`icon_does_${tap}`, { view, name: this._nameEntity(entityId), command, action: action?.action });
  }

  _open(icon, name = "") {
    this._saved = { ...NEW_ICON, ...icon };
    this._draft = { ...this._saved, ...(name && { name }) };
    this._showEditor();
    this._scrollToTitle();
  }

  _showEditor() {
    const draft = this._draft;
    this._panel._selectors = [];
    const title = create("div", "title");
    title.append(
      createIconButton("mdi:arrow-left", this._text("icon_back"), () => this.leave()),
      create("h2", "", this._saved.name || this._text("icon_new")),
    );
    const toggle = create("button", "outlined", this._text(this._isCode ? "icon_show_form" : "icon_show_code"));
    toggle.addEventListener("click", () => {
      if (this._codeError) return;
      this._isCode = !this._isCode;
      this._showEditor();
    });
    title.append(toggle);
    const name = this._createInput("icon_name", draft, "name", "icon_name_example");
    name.append(create("span", "hint", this._text("icon_name_hint")));
    this._preview = create("div", "icon-preview");
    this._preview.setAttribute("role", "img");
    this._preview.setAttribute("aria-label", this._text("icon_preview"));
    addAnimations(this._panel.shadowRoot);
    const own = create("textarea", "code");
    own.rows = 4;
    own.value = draft.css;
    own.placeholder = "border: 2px solid white\nbox-shadow: 0 0 10px red";
    own.addEventListener("input", () => {
      draft.css = own.value;
      this._changed();
    });
    const more = create("details");
    more.open = Boolean(draft.css);
    more.append(create("summary", "", this._text("icon_css")), create("div", "hint", this._text("icon_css_hint")), own);
    own.setAttribute("aria-label", this._text("icon_css"));
    this._shapeBox = create("div");
    this._speedBox = create("div");
    this._tapBox = create("div");
    this._question = create("div");

    this._status = create("span", "status");
    this._status.setAttribute("aria-live", "polite");
    this._saveButton = create("button", "primary", this._text("save"));
    this._saveButton.addEventListener("click", () => this._save());
    const footer = create("footer");
    footer.append(this._status);
    if (draft.id) {
      const remove = create("button", "", this._text("alert_delete"));
      remove.addEventListener("click", () =>
        this._ask("icon_delete_ask", "alert_delete", async () => {
          if (await this._send("delete", { icon_id: draft.id })) this._close(this._text("alert_deleted", { name: this._saved.name }));
        }),
      );
      footer.append(remove);
    }
    footer.append(this._saveButton);
    this._page.replaceChildren(
      title,
      this._preview,
      ...(this._isCode ? this._createCode() : this._createForm(name, more)),
      this._question,
      footer,
    );
    if (!this._isCode) {
      this._showShape();
      this._showSpeed();
      this._showTap();
    }
    this._showPreview();
    this._updateStatus();
  }

  _createForm(name, more) {
    const draft = this._draft;
    return [
      name,
      this._createSelector("alert_icon", { icon: {} }, draft.icon, (value) => (draft.icon = value)),
      this._createSelector("icon_color", { ui_color: {} }, draft.color, (value) => (draft.color = value)),
      this._createSelector("icon_background", { ui_color: {} }, draft.background, (value) => {
        // Room around the icon, and round corners, unless something was chosen before
        if (value && !draft.background && !draft.radius && draft.size === 100) Object.assign(draft, { radius: 25, size: 75 });
        draft.background = value;
        this._showShape();
      }),
      this._shapeBox,
      this._createSelect("icon_animation", ICON_ANIMATIONS.map((item) => [item, this._text(`icon_animation_${item || "none"}`)]), draft.animation, (value) => {
        draft.animation = value;
        this._showSpeed();
      }),
      this._speedBox,
      more,
      this._createSelect("icon_tap", ICON_TAPS.map((tap) => [tap, this._text(`icon_tap_${tap}`)]), draft.tap, (value) => {
        draft.tap = value;
        this._showTap();
      }),
      this._tapBox,
    ];
  }

  // The icon as text, to share it. Settings that were not changed are left out
  _createCode() {
    const code = Object.fromEntries(
      Object.entries(NEW_ICON)
        .filter(([key, value]) => ICON_CODE_KEYS.includes(key) || !same(this._draft[key], value))
        .map(([key]) => [key, this._draft[key]]),
    );
    const box = this._createYaml(code, "icon_wrong_code", (value) => this._readCode(value));
    return [create("div", "hint", this._text("icon_code_hint")), box];
  }

  // Takes over the settings in the code, or returns what is wrong with it
  _readCode(code) {
    if (!code || typeof code !== "object" || Array.isArray(code)) return this._text("icon_wrong_code");
    const icon = { ...NEW_ICON };
    for (const [name, value] of Object.entries(code)) {
      if (!Object.hasOwn(NEW_ICON, name)) return this._text("icon_unknown_setting", { name });
      if (value === null) continue;
      const type = typeof NEW_ICON[name];
      icon[name] = type === "string" && typeof value === "number" ? String(value) : value;
      const [lowest, highest] = ICON_RANGES[name] ?? [];
      const choices = { tap: ICON_TAPS, animation: ICON_ANIMATIONS }[name];
      if (name === "tap_action") {
        icon[name] = this._readAction(value);
        if (!icon[name]) return this._text("icon_wrong_action");
      }
      if (typeof icon[name] !== type || value < lowest || value > highest || (choices && !choices.includes(value))) {
        return this._text("icon_wrong_setting", { name });
      }
    }
    // The draft is changed in place, because the buttons of the page use it
    Object.assign(this._draft, icon);
    return undefined;
  }

  // Returns the action in YAML that was entered, or undefined if it is not one.
  // It may be an item of a list, as in an automation, or have the old name "service"
  _readAction(value) {
    const item = Array.isArray(value) && value.length === 1 ? value[0] : value;
    if (!item || typeof item !== "object" || Array.isArray(item)) return undefined;
    const { service, action = service, ...rest } = item;
    return /^[a-z0-9_]+\.[a-z0-9_]+$/.test(action) ? { action, ...rest } : undefined;
  }

  // The action of a tap, in the form of the developer tools or as YAML
  _createAction() {
    const draft = this._draft;
    const tabs = create("div", "tabs");
    tabs.append(...[false, true].map((isYaml) => {
      const tab = create("button", "", this._text(isYaml ? "icon_action_yaml" : "icon_action_form"));
      tab.setAttribute("aria-pressed", isYaml === Boolean(this._isActionYaml));
      tab.addEventListener("click", () => {
        if (this._codeError) return;
        this._isActionYaml = isYaml;
        this._showTap();
      });
      return tab;
    }));
    if (this._isActionYaml) {
      const value = Object.keys(draft.tap_action).length ? draft.tap_action : undefined;
      const editor = this._createYaml(value, "icon_wrong_action", (entered) => {
        const action = this._readAction(entered);
        if (!action) return this._text("icon_wrong_action");
        draft.tap_action = action;
        return undefined;
      });
      return [tabs, create("div", "hint", this._text("icon_action_hint")), editor];
    }
    const form = this._createLoaded("ha-service-control", { action: {} }, (element) => {
      element.value = draft.tap_action;
      element.showAdvanced = true;
      element.narrow = true;
      element.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        draft.tap_action = event.detail.value ?? {};
        element.value = draft.tap_action;
        this._changed();
      });
    });
    return [tabs, form];
  }

  _createSlider(key, step, unit) {
    const [min, max] = ICON_RANGES[key];
    const number = { min, max, step, mode: "slider", unit_of_measurement: unit };
    return this._createSelector(`icon_${key}`, { number }, this._draft[key], (value) => {
      this._draft[key] = Number(value);
      if (key === "border") this._showBorder();
    });
  }

  _showShape() {
    this._borderBox = create("div");
    this._replace(this._shapeBox, [
      this._createSlider("size", 5, "%"),
      this._createSlider("radius", 5, "%"),
      this._createSlider("border", 1, "%"),
      this._borderBox,
    ]);
    this._showBorder();
  }

  _showBorder() {
    const draft = this._draft;
    if (Boolean(draft.border) === this._borderBox.hasChildNodes()) return;
    this._borderBox.replaceChildren(
      ...(draft.border ? [this._createSelector("icon_border_color", { ui_color: {} }, draft.border_color, (value) => (draft.border_color = value))] : []),
    );
  }

  _showSpeed() {
    this._replace(this._speedBox, this._draft.animation ? [this._createSlider("speed", 0.5, "s")] : []);
  }

  // Next to a built-in icon, as at the top of a display
  _showPreview() {
    const icon = createIcon(this._draft.icon || "mdi:emoticon-outline");
    this._preview.replaceChildren(createIcon("mdi:microphone-off"), icon);
    styleIcon(icon, this._draft);
  }

  _showTap() {
    const draft = this._draft;
    // The code with the mistake is no longer shown
    this._codeError = undefined;
    const parts = {
      // A view is kept by its name, so that it works on the dashboard of any satellite
      view: () => {
        const path = draft.view && !draft.view.startsWith("/") ? `${DASHBOARD_PATH}/${draft.view}` : draft.view;
        const prefix = `${DASHBOARD_PATH}/`;
        return [this._createSelector("icon_view", { navigation: {} }, path, (value) => (draft.view = value.startsWith(prefix) ? value.slice(prefix.length) : value))];
      },
      entity: () => [
        this._createSelector("icon_entity", { entity: { domain: ICON_ENTITY_DOMAINS } }, draft.entity_id, (value) => (draft.entity_id = value)),
        this._createSelector("icon_off", { icon: {} }, draft.icon_off, (value) => (draft.icon_off = value)),
      ],
      voice: () => [
        this._createInput("icon_command", draft, "command", "icon_command_example"),
        this._createToggle("icon_speak", "icon_speak_hint", draft.speak, (value) => (draft.speak = value)),
      ],
      action: () => this._createAction(),
    }[draft.tap]?.() ?? [];
    this._replace(this._tapBox, parts);
  }

  _changed() {
    this._showPreview();
    this._updateStatus();
  }

  _updateStatus(text = this._codeError, failed = Boolean(this._codeError)) {
    this._status.textContent = text ?? this._text(this.isDirty ? "unsaved" : "no_changes");
    this._status.classList.toggle("failed", failed);
    this._saveButton.disabled = !this.isDirty || Boolean(this._codeError) || Boolean(this._isSending);
  }

  _findMistake() {
    const { name, icon, color, background, border_color: borderColor, css, tap, view, entity_id: entityId, icon_off: iconOff, command, tap_action: action } = this._draft;
    if (!name.trim()) return "icon_need_name";
    if (/[:|[\]]/.test(name)) return "icon_wrong_name";
    if (!icon) return "alert_need_icon";
    if ([icon, tap === "entity" && iconOff].some((value) => value && !/^mdi:[a-z0-9-]+$/.test(value))) return "icon_need_mdi";
    if ([color, background, borderColor].some((value) => value && !/^(#[0-9a-f]{3,8}|[a-z][a-z-]*)$/i.test(value))) return "icon_wrong_color";
    if (readCss(css).some(([key, value]) => !CSS.supports(key, value))) return "icon_wrong_css";
    if (tap === "view" && !/^[^|\s]+$/.test(view.trim())) return "icon_need_view";
    if (tap === "entity" && !entityId) return "icon_need_entity";
    if (tap === "voice" && !command.trim()) return "icon_need_command";
    if (tap === "action" && !action.action) return "icon_need_action";
    return undefined;
  }

  async _save() {
    const mistake = this._findMistake();
    if (mistake) this._updateStatus(this._text(mistake), true);
    else if (await this._send("save", { icon: this._draft })) this._close(this._text("saved"));
  }

  async _send(command, data) {
    this._isSending = true;
    this._updateStatus(this._text("saving"));
    try {
      await this._call(command, data);
      this._isSending = false;
      // The names are suggested in the settings of the satellites
      await this._panel._load();
      return true;
    } catch (err) {
      console.error("View Assist status icons:", err);
      this._isSending = false;
      const key = { name_taken: "icon_name_taken", invalid_action: "icon_invalid_action" }[err.code] ?? "save_failed";
      this._updateStatus(this._text(key, { reason: err.message }), true);
      return false;
    }
  }
}

class ViewAssistSettingsPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._drafts = {};
    this._errors = {};
    this._selectors = [];
    // Ends the live screens on the page that is shown
    this._stops = [];
    // Called when the status of a satellite on the page that is shown changes
    this._watchers = [];
    this._tab = "display";
    // The welcome page or a voice settings page; undefined while an entry is shown
    this._page = "welcome";
    this._intents = new IntentsPage(this);
    this._mirror = new MirrorPage(this);
    this._add = new AddSatellitePage(this);
    this._plugins = new PluginsPage(this);
    this._alerts = new AlertsPage(this);
    this._statusIcons = new StatusIconsPage(this);
    this._beforeUnload = (event) => {
      if (this._isDirty() || this._intents.isDirty || this._plugins.isDirty || this._alerts.isDirty || this._statusIcons.isDirty) event.preventDefault();
    };
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    this._selectors.forEach((selector) => (selector.hass = hass));
    if (this._menuButton) this._menuButton.hass = hass;
    if (first) this._start();
  }

  set narrow(narrow) {
    this._narrow = narrow;
    this.toggleAttribute("narrow", narrow);
    if (this._menuButton) this._menuButton.narrow = narrow;
  }

  connectedCallback() {
    window.addEventListener("beforeunload", this._beforeUnload);
    this._statusTimer = setInterval(() => {
      if (!document.hidden) this._refreshStatus();
    }, STATUS_INTERVAL);
  }

  disconnectedCallback() {
    window.removeEventListener("beforeunload", this._beforeUnload);
    clearInterval(this._statusTimer);
    // The mirror is left as a list, for when the panel is shown again, and a setup is cancelled
    if (!this._nav || !this._entries) return;
    if (["mirror", "add"].includes(this._page) || (this._page === "welcome" && !this._hasSatellites())) this._render();
  }

  _text(key, values) {
    return this._hass.localize(`component.${DOMAIN}.selector.settings_panel.options.${key}`, values) || key;
  }

  async _start() {
    this._renderShell();
    try {
      await Promise.all([
        this._hass.loadBackendTranslation("config", DOMAIN),
        this._hass.loadBackendTranslation("options", DOMAIN),
        this._hass.loadBackendTranslation("selector", DOMAIN),
        // The action picker has its texts with the settings pages of Home Assistant
        this._hass.loadFragmentTranslation("config"),
        loadSelectors(),
      ]);
      await this._load();
      this._render();
    } catch (err) {
      console.error("View Assist settings:", err);
      this._renderNotice(this._text("load_failed"), true);
    }
  }

  // View Assist is briefly unavailable while it reloads after a save
  async _call(message) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this._hass.callWS(message);
      } catch (err) {
        if (err.code !== "not_ready" || attempt >= NOT_READY_RETRIES) throw err;
        await new Promise((resolve) => setTimeout(resolve, NOT_READY_DELAY));
      }
    }
  }

  async _load() {
    const { entries } = await this._call({ type: `${DOMAIN}/settings/get` });
    // The server sorts them by name
    const isVoice = ({ preview }) => preview === "voice";
    this._entries = [...entries.filter((entry) => !isVoice(entry)), ...entries.filter(isVoice)];
    if (!this._entry()) this._entryId = entries[0]?.entry_id;
  }

  _entry() {
    return this._entries?.find((entry) => entry.entry_id === this._entryId);
  }

  _isDirty(entryId) {
    const drafts = entryId ? [this._drafts[entryId] || {}] : Object.values(this._drafts);
    return drafts.some((draft) => Object.keys(draft).length > 0);
  }

  _renderShell() {
    const style = create("style");
    style.textContent = STYLES;
    const header = create("header");
    this._menuButton = create("ha-menu-button");
    this._menuButton.hass = this._hass;
    this._menuButton.narrow = this._narrow;
    header.append(this._menuButton, create("h1", "", "View Assist Settings"));
    this._body = create("div", "body");
    this.shadowRoot.replaceChildren(style, header, this._body);
    this._body.append(create("div", "notice", "…"));
  }

  _renderNotice(text, retry) {
    const notice = create("div", "notice", text);
    if (retry) {
      const button = create("button", "primary", this._text("retry"));
      button.addEventListener("click", () => this._start());
      notice.append(create("br"), create("br"), button);
    }
    this._body.replaceChildren(notice);
  }

  _render() {
    const entry = this._entry();
    if (!entry) {
      this._renderNotice(this._text("load_failed"), true);
      return;
    }
    const tabs = [...new Set(entry.fields.map((field) => field.tab))];
    if (!tabs.includes(this._tab)) this._tab = tabs[0];

    this._stops.forEach((stop) => stop());
    this._stops = [];
    this._watchers = [];
    this._nav = create("nav", "card");
    this._renderNav();

    const main = create("main", "card");
    if (this._page) {
      this._selectors = [];
      if (this._page === "welcome") this._renderWelcome(main);
      else if (this._page === "plugins") this._plugins.render(main);
      else if (this._page === "alerts") this._alerts.render(main);
      else if (this._page === "icons") this._statusIcons.render(main);
      else if (this._page === "mirror") this._mirror.render(main);
      else if (this._page === "add") this._add.render(main);
      else this._intents.render(main);
      this._body.replaceChildren(this._nav, main);
      return;
    }
    const tabBar = create("div", "tabs");
    tabs.forEach((tab) => {
      const button = create("button", "", this._text(tab));
      button.setAttribute("aria-pressed", tab === this._tab);
      button.addEventListener("click", () => {
        this._tab = tab;
        this._render();
      });
      tabBar.append(button);
    });

    this._selectors = [];
    const rows = entry.fields
      .filter((field) => field.tab === this._tab)
      .map((field) => (field.variables ? this._renderVariables(entry, field) : this._renderField(entry, field)));

    const footer = create("footer");
    this._status = create("span", "status");
    this._status.setAttribute("aria-live", "polite");
    this._discardButton = create("button", "", this._text("discard"));
    this._discardButton.addEventListener("click", () => {
      this._drafts = {};
      this._errors = {};
      this._render();
    });
    this._saveButton = create("button", "primary", this._text("save"));
    this._saveButton.addEventListener("click", () => this._save());
    footer.append(this._status, this._discardButton, this._saveButton);

    main.append(create("h2", "", this._title(entry)), tabBar);
    if (this._tab === "device" && entry.preview) main.append(this._renderPreview(entry));
    main.append(...rows, footer);
    this._body.replaceChildren(this._nav, main);
    this._updateStatus();
  }

  _renderWelcome(main) {
    main.classList.add("welcome");
    const hero = create("div", "hero");
    hero.innerHTML = LOGO;
    hero.append(create("h2", "", this._text("notice_title")), create("p", "", this._text("welcome_intro")));

    if (!this._hasSatellites()) {
      const about = create("div", "about mockup");
      this._add.render(about, true);
      main.append(hero, about);
      return;
    }
    const devices = this._groupSatellites().flatMap(([title, entries]) => {
      const list = create("div", "devices");
      list.append(...entries.map((entry) => this._createSatellite(entry)));
      return [create("h4", "", this._text(title)), list];
    });
    const columns = create("div", "columns");
    columns.append(
      this._createSection("add_satellite", "welcome_add", this._createButton(this._text("add_satellite"), () => this._openPage("add"))),
      this._createSection("plugins", "welcome_plugins", this._createButton(this._text("plugins_open"), () => this._openPage("plugins")))
    );
    const about = create("div", "about mockup");
    about.append(
      create("h3", "", this._text("your_devices")),
      ...devices,
      columns,
      this._createDeveloper()
    );
    main.append(hero, about);
  }

  _hasSatellites() {
    return this._entries.some((entry) => !entry.is_master);
  }

  _createSection(title, text, ...buttons) {
    const section = create("section");
    const links = create("div", "links");
    links.append(...buttons);
    section.append(create("h3", "", this._text(title)), create("p", "", this._text(text)), links);
    return section;
  }

  // The satellites with a screen, and then the others
  _groupSatellites() {
    const satellites = this._entries.filter((entry) => !entry.is_master);
    return [
      ["group_displays", satellites.filter(({ preview }) => preview !== "voice")],
      ["group_voice", satellites.filter(({ preview }) => preview === "voice")],
    ].filter(([, entries]) => entries.length);
  }

  // Runs now, and again when the status or the device style of the satellite changes
  _watch(entry, update) {
    this._watchers.push({ entryId: entry.entry_id, update });
    update();
  }

  _notifyWatchers(entry) {
    this._watchers.filter(({ entryId }) => entryId === entry.entry_id).forEach(({ update }) => update());
  }

  async _refreshStatus() {
    if (!this._entries || !this._nav) return;
    let statuses;
    try {
      statuses = await this._hass.callWS({ type: `${DOMAIN}/satellites/status` });
    } catch (err) {
      // Home Assistant may be restarting. The next try is soon
      console.debug("View Assist status:", err);
      return;
    }
    const changed = this._entries.filter((entry) => statuses[entry.entry_id] && !same(statuses[entry.entry_id], entry.status));
    changed.forEach((entry) => {
      entry.status = statuses[entry.entry_id];
      this._notifyWatchers(entry);
    });
    if (changed.length) this._renderNav();
  }

  _getVoiceStyle(entry) {
    const draft = this._drafts[entry.entry_id]?.[DEVICE_STYLE];
    const style = draft === undefined ? entry.fields.find(({ id }) => id === DEVICE_STYLE)?.value : draft;
    return VOICE_STYLES[style] ?? VOICE_STYLES[entry.detected_style] ?? VOICE_STYLES.voice_pe;
  }

  _createDeviceIcon(entry) {
    if (entry.preview !== "voice") return createIcon(entry.is_master ? "mdi:cog" : "mdi:tablet");
    const icon = create("span", "device-icon");
    icon.innerHTML = this._getVoiceStyle(entry).icon;
    return icon;
  }

  // A drawing of a voice-only satellite
  _createFigure(entry) {
    const figure = create("div", "figure");
    this._watch(entry, () => {
      const isOffline = entry.status.state === "disconnected";
      figure.classList.toggle("offline", isOffline);
      figure.innerHTML = this._getVoiceStyle(entry).drawing;
      if (isOffline) figure.append(createIcon(STATUS_ICONS.disconnected));
    });
    return figure;
  }

  // The connection and the area of a satellite, with a button if its screen is off
  _createState(entry) {
    const line = create("div");
    line.setAttribute("role", "status");
    this._watch(entry, () => {
      const { state, area } = entry.status;
      line.className = `state ${state}`;
      line.replaceChildren(
        createIcon(STATUS_ICONS[state]),
        create("span", "", `${this._text(`status_${state}`)} · ${area ?? this._text("status_no_area")}`)
      );
      if (state !== "screen_off") return;
      const wake = create("button", "", this._text("screen_wake"));
      wake.setAttribute("aria-label", `${this._text("screen_wake")}: ${entry.title}`);
      wake.addEventListener("click", async () => {
        wake.disabled = true;
        line.querySelector(".failed")?.remove();
        try {
          await this._call({ type: `${DOMAIN}/satellites/wake`, entry_id: entry.entry_id });
          await this._refreshStatus();
        } catch (err) {
          console.error("View Assist wake:", err);
          line.append(create("span", "failed", this._text("screen_wake_failed")));
        }
        wake.disabled = false;
      });
      line.append(wake);
    });
    return line;
  }

  // What a satellite shows now, or why there is nothing to see. Without a maximum height it
  // fills its box. Each live screen is a page of Home Assistant, so it is loaded once in view
  _createLiveScreen(entry, maxHeight) {
    const live = create("div", maxHeight ? "live large" : "live");
    live.append(create("div", "waiting"));
    let isVisible = false;
    let shown;
    let stop;
    const end = () => {
      stop?.();
      stop = undefined;
    };
    const update = async () => {
      const { state } = entry.status;
      if (!isVisible || state === shown) return;
      shown = state;
      end();
      if (state !== "connected") {
        const blank = create("div", "blank");
        blank.append(createIcon(STATUS_ICONS[state]), create("span", "", this._text(`blank_${state}`)));
        live.replaceChildren(blank);
        return;
      }
      live.replaceChildren(create("div", "waiting"));
      let device;
      try {
        const { devices } = await this._call({ type: `${DOMAIN}/mirror/devices` });
        device = devices.find(({ entry_id: entryId }) => entryId === entry.entry_id);
      } catch (err) {
        console.error("View Assist mirror:", err);
      }
      // The satellite may have changed, or the user moved to another page by now
      if (shown !== "connected" || stop || !live.isConnected) return;
      if (!device) {
        live.replaceChildren(create("div", "notice", this._text("load_failed")));
        return;
      }
      const mirror = createMirrorScreen(this, device, maxHeight, (connected) => {
        if (!connected) this._refreshStatus();
      });
      stop = mirror.stop;
      live.replaceChildren(...(maxHeight ? mirror.elements : [mirror.box]));
    };
    const observer = new IntersectionObserver((changes) => {
      if (!changes.some(({ isIntersecting }) => isIntersecting)) return;
      observer.disconnect();
      isVisible = true;
      update();
    });
    observer.observe(live);
    this._stops.push(() => {
      shown = undefined;
      observer.disconnect();
      end();
    });
    this._watch(entry, update);
    return live;
  }

  _createButton(text, onClick) {
    const button = create("button", "outlined", text);
    button.addEventListener("click", onClick);
    return button;
  }

  _createSatellite(entry) {
    const isVoice = entry.preview === "voice";
    const openSettings = () => this._openEntry(entry);
    const openMirror = () => {
      this._mirror.choose(entry.entry_id);
      this._openPage("mirror");
    };
    const tile = create("div", "device");
    const bezel = create("div", isVoice ? "bezel voice" : "bezel");
    bezel.append(isVoice ? this._createFigure(entry) : this._createLiveScreen(entry));
    // The same as the first button below, so it is left out for the keyboard and screen readers
    const cover = create("button", "cover");
    cover.tabIndex = -1;
    cover.setAttribute("aria-hidden", "true");
    cover.addEventListener("click", openMirror);
    bezel.append(cover);

    const line = create("div", "line");
    line.append(create("span", "grow name", entry.title));
    const addLink = (key, onClick) => {
      const button = create("button", "link fixed", this._text(key));
      button.setAttribute("aria-label", `${this._text(key)}: ${entry.title}`);
      button.addEventListener("click", onClick);
      line.append(button);
    };
    addLink(isVoice ? "command_try" : "mirror", openMirror);
    addLink("device_open", openSettings);
    tile.append(bezel, line, this._createState(entry));
    return tile;
  }

  // The dashboard is only opened from here on a computer, so its notice is not needed there
  _createDeveloper() {
    const buttons = [
      this._createButton(this._text("developer_open"), () => {
        localStorage.setItem(DEVELOPER_KEY, "true");
        navigate(DASHBOARD_PATH);
      }),
    ];
    if (localStorage.getItem(DEVELOPER_KEY)) {
      const reset = this._createButton(this._text("developer_reset"), () => {
        localStorage.removeItem(DEVELOPER_KEY);
        reset.remove();
      });
      buttons.push(reset);
    }
    const columns = create("div", "columns");
    columns.append(this._createSection("developer", "developer_intro", ...buttons));
    return columns;
  }

  _openPage(page) {
    this._page = page;
    // These keep an unsaved draft
    const editor = { plugins: this._plugins, alerts: this._alerts, icons: this._statusIcons }[page];
    const isAsking = editor?.isDirty;
    if (editor) editor._isBrowsing = false;
    if (!isAsking) editor?.forget();
    this._render();
    if (isAsking) editor.leave();
  }

  _openEntry(entry) {
    this._page = undefined;
    this._entryId = entry.entry_id;
    // Master has no device tab, so it opens on its first tab
    this._tab = "device";
    this._render();
  }

  // Loads the satellites again after one was added, and returns the new one
  async _loadAdded(entryId, isOpen) {
    try {
      await this._load();
    } catch (err) {
      console.error("View Assist settings:", err);
      if (isOpen) this._renderNotice(this._text("load_failed"), true);
      return undefined;
    }
    this._renderNav();
    return this._entries.find((entry) => entry.entry_id === entryId);
  }

  _title(entry) {
    return entry.is_master ? this._text("master") : entry.title;
  }

  _renderNav() {
    const createEntry = (entry) => {
      const button = create("button");
      button.setAttribute("aria-pressed", !this._page && entry.entry_id === this._entryId);
      button.append(this._createDeviceIcon(entry), create("span", "", this._title(entry)));
      if (entry.status?.state === "disconnected") {
        const offline = createIcon(STATUS_ICONS.disconnected);
        offline.className = "offline";
        offline.title = this._text("status_disconnected");
        button.append(offline);
      }
      if (this._isDirty(entry.entry_id)) {
        const dot = create("span", "dot");
        dot.title = this._text("unsaved");
        button.append(dot);
      }
      button.addEventListener("click", () => this._openEntry(entry));
      return button;
    };
    const buttons = [
      ...this._entries.filter((entry) => entry.is_master).map(createEntry),
      ...this._groupSatellites().flatMap(([title, entries]) => [create("div", "group", this._text(title)), ...entries.map(createEntry)]),
    ];
    const add = create("button");
    add.append(createIcon("mdi:plus"), create("span", "", this._text("add_satellite")));
    add.setAttribute("aria-pressed", this._page === "add");
    add.addEventListener("click", () => this._openPage("add"));
    const [welcome, alerts, icons, ...voicePages] = [
      ["welcome", "mdi:home-outline", this._text("welcome")],
      ["alerts", "mdi:bell-outline", this._text("alerts")],
      ["icons", "mdi:emoticon-outline", this._text("icons")],
      ["enabled", "mdi:toggle-switch-outline", this._text("intents")],
      ["plugins", "mdi:puzzle-outline", this._text("plugins")],
    ].map(([page, icon, text]) => {
      const button = create("button");
      // A device that is shown large was opened from the welcome page
      button.setAttribute("aria-pressed", this._page === page || (page === "welcome" && this._page === "mirror"));
      button.append(createIcon(icon), create("span", "", text));
      button.addEventListener("click", () => this._openPage(page));
      return button;
    });
    const separator = (key) => create("div", "separator", this._text(key));
    this._nav.replaceChildren(
      welcome, separator("device_settings"), ...buttons, add, separator("voice_settings"), ...voicePages, separator("utilities"), alerts, icons
    );
  }

  _renderPreview(entry) {
    const isVoice = entry.preview === "voice";
    const preview = create("div", isVoice ? "preview" : "preview mockup");
    preview.append(isVoice ? this._createFigure(entry) : this._createLiveScreen(entry, 0.5), this._createState(entry));
    preview.append(this._createRemove(entry));
    return preview;
  }

  // Removes a satellite that is disconnected, after a question
  _createRemove(entry) {
    const box = create("div", "remove");
    const showLink = () => {
      const link = create("button", "link", this._text("device_remove"));
      link.addEventListener("click", ask);
      box.replaceChildren(link);
      return link;
    };
    const ask = () => {
      const failed = create("div", "failed");
      failed.setAttribute("role", "alert");
      const cancel = create("button", "", this._text("cancel"));
      cancel.addEventListener("click", () => showLink().focus());
      const confirm = create("button", "primary", this._text("remove"));
      confirm.addEventListener("click", async () => {
        cancel.disabled = confirm.disabled = true;
        failed.textContent = "";
        try {
          await this._hass.callApi("DELETE", `config/config_entries/entry/${entry.entry_id}`);
        } catch (err) {
          console.error("View Assist remove:", err);
          failed.textContent = this._text("device_remove_failed");
          cancel.disabled = confirm.disabled = false;
          return;
        }
        delete this._drafts[entry.entry_id];
        this._entries = this._entries.filter((item) => item !== entry);
        // Another page may have been opened while it was removed
        if (this._entryId !== entry.entry_id) {
          this._renderNav();
          return;
        }
        this._entryId = this._entries[0]?.entry_id;
        if (this._page) this._renderNav();
        else this._openPage("welcome");
      });
      const actions = create("div");
      actions.append(cancel, confirm);
      box.replaceChildren(create("div", "", this._text("device_remove_ask", { name: entry.title })), actions, failed);
      cancel.focus();
    };
    this._watch(entry, () => {
      if (entry.status.state === "disconnected") showLink();
      else box.replaceChildren();
    });
    return box;
  }

  _renderField(entry, field) {
    const label = `component.${DOMAIN}.options.step.${field.translation}`;
    const row = create("div", "row");
    const text = create("div");
    const name = this._hass.localize(`${label}.data.${field.key}`) || field.key;
    text.append(create("div", "", name));
    // Descriptions may hold a markdown link, which is shown as its text
    const hint = this._hass.localize(`${label}.data_description.${field.key}`)?.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
    if (hint) text.append(create("div", "hint", hint));
    const error = create("div", "error", this._errors[entry.entry_id]?.[field.id] ? this._text("invalid") : "");
    text.append(error);

    const control = create("div", "control");
    const source = create("div", "source");

    // Settings that only satellites have fall back to a default instead of the master
    const fromDefault =
      entry.is_master || !this._entries.some((item) => item.is_master && item.fields.some(({ id }) => id === field.id));

    const draft = () => this._drafts[entry.entry_id]?.[field.id];
    const currentValue = () => {
      if (draft() === undefined) return field.value;
      return draft() === null ? (field.secret ? null : field.inherited) : draft();
    };

    const tests = field.id === ATTRACT_ITEMS ? this._createAttractTests(entry, currentValue) : null;

    const updateSource = () => {
      tests?.update();
      source.replaceChildren();
      if (field.core) return;
      const own = draft() === undefined ? field.own : draft() !== null;
      if (own) {
        const reset = create("button");
        const title = this._text(fromDefault ? "use_default" : "use_master");
        reset.title = title;
        reset.setAttribute("aria-label", `${title}: ${name}`);
        reset.append(createIcon("mdi:restore"));
        reset.addEventListener("click", () => {
          this._setDraft(entry, field, null);
          renderControl();
          updateSource();
        });
        source.append(reset);
      }
      const badge = own ? (entry.is_master ? "changed" : "set_here") : fromDefault ? "default" : "from_master";
      source.append(create("span", own ? "badge own" : "badge", this._text(badge)));
    };

    let selector;
    const renderControl = () => {
      this._selectors = this._selectors.filter((item) => item !== selector);
      selector = create("ha-selector");
      selector.hass = this._hass;
      selector.selector = field.selector;
      selector.required = field.required;
      selector.localizeValue = (key) => this._hass.localize(`component.${DOMAIN}.selector.${key}`);
      selector.value = currentValue() ?? undefined;
      selector.setAttribute("aria-label", name);
      if (field.secret && field.has_value && draft() === undefined) selector.placeholder = this._text("secret_saved");
      selector.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        const value = event.detail.value;
        if (same(unwrap(value), currentValue())) return;
        event.currentTarget.value = value;
        this._setDraft(entry, field, isEmpty(unwrap(value)) && !(entry.is_master && Array.isArray(value)) ? null : unwrap(value));
        error.textContent = "";
        updateSource();
      });
      this._selectors.push(selector);
      control.replaceChildren(selector, ...(tests ? [tests.area] : []));
    };

    renderControl();
    updateSource();
    row.append(text, control, source);
    return row;
  }

  _createVariableControl(value, type, label, onChange) {
    if (type === "pairs" && Object.values(value).every((item) => typeof item === "string")) {
      const texts = { pair_name: "variable_key", pair_value: "variable_value", add: "variable_add_line" };
      const pairs = { ...value };
      return createPairs(pairs, { text: (key) => this._text(texts[key] ?? key), onChange: () => onChange({ ...pairs }) });
    }
    const selector = create("ha-selector");
    selector.hass = this._hass;
    selector.selector = VARIABLE_TYPES[type].selector;
    selector.required = false;
    selector.value = value;
    selector.setAttribute("aria-label", label);
    selector.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      event.currentTarget.value = event.detail.value;
      onChange(event.detail.value ?? VARIABLE_TYPES[type].empty);
    });
    this._selectors.push(selector);
    return selector;
  }

  // The variables of the intents, in a group for each intent, or those of the views in one list
  _renderVariables(entry, field) {
    const page = create("div", "mockup");
    const text = (key, values) => this._text(key, values);
    const find = (items, key) => items?.find((item) => item.key === key);
    const getOwn = () => {
      const draft = this._drafts[entry.entry_id]?.[field.id];
      return draft === undefined ? field.value : (draft ?? {});
    };
    const getItems = (group) => {
      const own = getOwn()[group] ?? [];
      const inherited = field.inherited[group] ?? [];
      return [...inherited, ...own.filter(({ key }) => !find(inherited, key))].map(({ key }) => ({
        own: find(own, key),
        inherited: find(inherited, key),
      }));
    };
    const setOwn = (group, key, item) => {
      const own = { ...getOwn() };
      const items = own[group] ?? [];
      if (!item) own[group] = items.filter((other) => other.key !== key);
      else if (find(items, key)) own[group] = items.map((other) => (other.key === key ? item : other));
      else own[group] = [...items, item];
      if (!own[group].length) delete own[group];
      this._setDraft(entry, field, Object.keys(own).length ? own : null);
    };

    const createRow = (group, { own, inherited }) => {
      const { key, name, value } = own ?? inherited;
      const row = create("div", "row");
      const control = create("div", "control");
      const source = create("div", "source");
      const updateSource = () => {
        const isOwn = Boolean(find(getOwn()[group], key));
        source.replaceChildren();
        if (isOwn) {
          const label = text(!inherited ? "remove" : entry.is_master ? "use_default" : "use_master");
          const reset = createIconButton(inherited ? "mdi:restore" : "mdi:delete-outline", label, () => {
            setOwn(group, key);
            show();
          });
          reset.setAttribute("aria-label", `${label}: ${name}`);
          source.append(reset);
        }
        const badge = !isOwn ? (entry.is_master ? "default" : "from_master") : entry.is_master ? (inherited ? "changed" : "added") : "set_here";
        source.append(create("span", isOwn ? "badge own" : "badge", text(badge)));
      };
      control.append(
        this._createVariableControl(value, getVariableType(value, this._hass.states), name, (changed) => {
          if (same(changed, (find(getOwn()[group], key) ?? inherited)?.value)) return;
          setOwn(group, key, { key, name, value: changed });
          updateSource();
        })
      );
      updateSource();
      row.append(create("div", "", name), control, source);
      return row;
    };

    const createAddForm = () => {
      const form = create("div", "editor");
      const variable = { type: "text", value: "" };
      let picker;
      if (field.groups) {
        picker = create("select");
        field.groups.forEach((group) => {
          const option = create("option", "", group.name);
          option.value = group.key;
          picker.append(option);
        });
        const label = create("label", "", text("variable_intent"));
        label.append(picker);
        form.append(label);
      }
      const name = create("input");
      const label = create("label", "", text("variable_name"));
      label.append(name);
      const error = create("div", "error");
      error.setAttribute("aria-live", "polite");
      name.addEventListener("input", () => (error.textContent = ""));
      const types = create("div", "types");
      const control = create("div");
      const showValue = () => {
        types.replaceChildren(create("span", "", text("variable_value")), ...Object.keys(VARIABLE_TYPES).map((type) => {
          const button = create("button", "", text(`variable_${type}`));
          button.setAttribute("aria-pressed", type === variable.type);
          button.addEventListener("click", () => {
            Object.assign(variable, { type, value: VARIABLE_TYPES[type].empty });
            showValue();
          });
          return button;
        }));
        control.replaceChildren(
          this._createVariableControl(variable.value, variable.type, text("variable_value"), (value) => (variable.value = value))
        );
      };
      showValue();
      const cancel = create("button", "", text("cancel"));
      cancel.addEventListener("click", () => show());
      const add = create("button", "primary", text("variable_add"));
      add.addEventListener("click", () => {
        const group = picker?.value ?? "";
        const key = toVariableKey(name.value);
        const isUsed = getItems(group).some((item) => (item.own ?? item.inherited).key === key);
        if (!key || isUsed) {
          error.textContent = text(key ? "variable_exists" : "variable_name_missing");
          name.focus();
          return;
        }
        setOwn(group, key, { key, name: name.value.trim(), value: variable.value });
        show();
      });
      const actions = create("div", "actions");
      actions.append(cancel, add);
      form.append(label, error, types, control, actions);
      return form;
    };

    const show = (isAdding = false) => {
      const names = new Map((field.groups ?? []).map((group) => [group.key, group.name]));
      const groups = new Set([...names.keys(), ...Object.keys(field.inherited), ...Object.keys(getOwn())]);
      const rows = [...groups].flatMap((group) => {
        const items = getItems(group).map((item) => createRow(group, item));
        return items.length && field.groups ? [create("h3", "", names.get(group) ?? group), ...items] : items;
      });
      const parts = [create("div", "intro", text(field.groups ? "intent_variables_intro" : "view_variables_intro"))];
      if (this._errors[entry.entry_id]?.[field.id]) parts.push(create("div", "error", text("invalid")));
      if (!rows.length && !isAdding) parts.push(create("div", "notice", text("variables_none")));
      parts.push(...rows);
      if (isAdding) {
        parts.push(createAddForm());
      } else {
        const add = create("button", "outlined", text("variable_add"));
        add.addEventListener("click", () => {
          show(true);
          page.querySelector(".editor select, .editor input").focus();
        });
        const actions = create("div", "actions");
        actions.append(add);
        parts.push(actions);
      }
      page.replaceChildren(...parts);
    };
    show();
    return page;
  }

  // Buttons that show an attract mode item right away, also before it is saved
  _createAttractTests(entry, getItems) {
    const area = create("div", "tests");
    const satellites = this._entries.filter(
      (item) => !item.is_master && item.fields.some(({ id }) => id === ATTRACT_ITEMS)
    );
    const result = create("div", "hint");
    result.setAttribute("aria-live", "polite");
    let isRunning = false;

    const run = async (item) => {
      const target = entry.is_master ? satellites.find((one) => one.entry_id === this._testEntryId) ?? satellites[0] : entry;
      const speak = entry.fields.find(({ id }) => id === ATTRACT_SPEAK);
      const draft = this._drafts[entry.entry_id]?.[ATTRACT_SPEAK];
      const show = (key, failed) => {
        result.className = failed ? "error" : "hint";
        result.textContent = this._text(key, { item: item.name, satellite: target.title });
      };
      isRunning = true;
      update();
      show("test_running");
      try {
        const { worked } = await this._hass.callWS({
          type: `${DOMAIN}/settings/test_attract`,
          entry_id: target.entry_id,
          item: { name: item.name, action: item.action },
          speak: Boolean(draft === undefined ? speak.value : (draft ?? speak.inherited)),
        });
        show(worked ? "test_worked" : "test_failed", !worked);
      } catch (err) {
        if (err.code !== "not_connected") console.error("View Assist settings:", err);
        show(err.code === "not_connected" ? "test_not_connected" : "test_failed", true);
      }
      isRunning = false;
      update();
    };

    const update = () => {
      const items = getItems() || [];
      area.hidden = !items.length || !satellites.length;
      const rows = [create("div", "hint", this._text("test_items"))];
      if (entry.is_master) {
        const label = create("label", "", this._text("test_on"));
        const picker = create("select");
        satellites.forEach(({ entry_id: id, title }) => {
          const option = create("option", "", title);
          option.value = id;
          option.selected = id === this._testEntryId;
          picker.append(option);
        });
        picker.addEventListener("change", () => (this._testEntryId = picker.value));
        label.append(picker);
        rows.push(label);
      }
      items.forEach((item) => {
        const button = create("button");
        button.disabled = isRunning;
        button.title = this._text("test_item", { item: item.name });
        button.setAttribute("aria-label", button.title);
        button.append(createIcon("mdi:play-circle-outline"), create("span", "", item.name));
        button.addEventListener("click", () => run(item));
        rows.push(button);
      });
      area.replaceChildren(...rows, result);
    };
    return { area, update };
  }

  _setDraft(entry, field, value) {
    const draft = (this._drafts[entry.entry_id] ??= {});
    const unchanged = field.core
      ? same(value, field.value)
      : value === null
        ? !field.own
        : field.own && !field.secret && same(value, field.value);
    if (unchanged) delete draft[field.id];
    else draft[field.id] = value;
    if (this._errors[entry.entry_id]) delete this._errors[entry.entry_id][field.id];
    this._renderNav();
    if (field.id === DEVICE_STYLE) this._notifyWatchers(entry);
    this._updateStatus();
  }

  _updateStatus(key, failed = false) {
    const dirty = this._isDirty();
    this._status.textContent = this._text(key || (dirty ? "unsaved" : "no_changes"));
    this._status.classList.toggle("failed", failed);
    this._saveButton.disabled = this._discardButton.disabled = !dirty || this._saving;
  }

  async _save() {
    const changes = Object.fromEntries(Object.entries(this._drafts).filter(([, draft]) => Object.keys(draft).length));
    this._saving = true;
    this._updateStatus("saving");
    try {
      await this._call({ type: `${DOMAIN}/settings/save`, changes });
    } catch (err) {
      this._saving = false;
      if (err.code === "invalid_setting") {
        const { entry_id: entryId, field: fieldId } = JSON.parse(err.message);
        this._errors = { [entryId]: { [fieldId]: true } };
        this._page = undefined;
        this._entryId = entryId;
        this._tab = this._entry().fields.find((field) => field.id === fieldId)?.tab ?? this._tab;
        this._render();
      }
      this._updateStatus("save_failed", true);
      return;
    }
    this._drafts = {};
    this._errors = {};
    this._saving = false;
    try {
      await this._load();
      this._render();
      this._updateStatus("saved");
    } catch (err) {
      console.error("View Assist settings:", err);
      this._renderNotice(this._text("load_failed"), true);
    }
  }
}

if (!customElements.get("view-assist-settings-panel")) {
  customElements.define("view-assist-settings-panel", ViewAssistSettingsPanel);
}
