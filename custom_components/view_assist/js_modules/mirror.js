// A mirror is a frame in the settings panel that shows the same as a satellite display.
// This runs before the rest of View Assist, and keeps the frame from affecting the
// satellite or the browser that it is in.

// Home Assistant gives its window this name. A frame without it from the start would use the
// address and history of the page around it
const HA_WINDOW_NAME = "ha-main-window";
const STORAGE_PREFIX = "view_assist_";

// Views may send these by just being shown, which must not reach the satellite twice
const BLOCKED_COMMANDS = [
  "call_service",
  "execute_script",
  "fire_event",
  "conversation/process",
  "view_assist/register_activity",
  "view_assist/screen_tap_action",
  "view_assist/set_current_path",
  "view_assist/set_screen_size",
];
const BLOCKED_REQUESTS = /^\/api\/(services|events|states|conversation|webhook)\b/;

export function createMirrorFrame({ entry_id, entity_id }) {
  const frame = document.createElement("iframe");
  frame.name = HA_WINDOW_NAME;
  frame.dataset.viewAssistMirror = JSON.stringify({ entry_id, entity_id });
  return frame;
}

function readFrame() {
  // There is no frame element for a page of another site
  const data = window.frameElement?.dataset.viewAssistMirror;
  return data && JSON.parse(data);
}

// The satellite that this frame mirrors, if it is a mirror
export const mirror = readFrame();

// All tabs of a browser share its storage, where View Assist keeps which satellite it is
function separateStorage() {
  const values = new Map([
    ["view_assist_browser_id", "va-mirror"],
    ["view_assist_sensor", mirror.entity_id],
    ["view_assist_status", "registered"],
    ["view_assist_mimic_device", "true"],
  ]);
  const { getItem, setItem, removeItem } = Storage.prototype;
  const isOwn = (storage, key) => storage === window.localStorage && String(key).startsWith(STORAGE_PREFIX);
  Storage.prototype.getItem = function (key) {
    return isOwn(this, key) ? (values.get(String(key)) ?? null) : getItem.call(this, key);
  };
  Storage.prototype.setItem = function (key, value) {
    if (isOwn(this, key)) values.set(String(key), String(value));
    else setItem.call(this, key, value);
  };
  Storage.prototype.removeItem = function (key) {
    if (isOwn(this, key)) values.delete(String(key));
    else removeItem.call(this, key);
  };
}

// Actions that only return data, such as the weather forecast, are needed to show a view
const isBlocked = ({ type, service, return_response: isReading }) =>
  BLOCKED_COMMANDS.includes(type) && !(type === "call_service" && isReading && service?.startsWith("get_"));

function blockCommands(connection) {
  const { sendMessage, sendMessagePromise } = connection;
  connection.sendMessage = function (message, ...rest) {
    if (!isBlocked(message)) sendMessage.call(this, message, ...rest);
  };
  connection.sendMessagePromise = function (message, ...rest) {
    return isBlocked(message) ? Promise.resolve({ context: {} }) : sendMessagePromise.call(this, message, ...rest);
  };
}

function blockRequests() {
  const { fetch } = window;
  window.fetch = function (resource, options) {
    const isRequest = resource instanceof Request;
    const method = (options?.method ?? (isRequest ? resource.method : "GET")).toUpperCase();
    const { pathname } = new URL(isRequest ? resource.url : resource, window.location.href);
    if (method !== "GET" && BLOCKED_REQUESTS.test(pathname)) return Promise.resolve(Response.json([]));
    return fetch.call(this, resource, options);
  };
}

if (mirror) {
  separateStorage();
  blockRequests();
  window.hassConnection?.then(({ conn }) => blockCommands(conn));
}

// Tells the settings panel how the satellite is doing
export const reportMirror = (state) => window.parent.postMessage({ type: "view-assist-mirror", ...state }, window.location.origin);
