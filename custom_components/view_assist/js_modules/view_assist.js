import { mirror, reportMirror } from "./mirror.js?v=1.0.32-rc22";
import { addAnimations, styleIcon } from "./status_icon.js?v=0.1.0";
import { timerCards } from "./timers.js?v=1.0.30";
import { volumePopup } from "./volume_popup.js?v=1.0.32-rc15";

const version = "1.0.32-rc25"
const TIMEOUT_ERROR = "SELECTTREE-TIMEOUT";

const INITIAL_LOAD_OVERLAY_ID = "view-assist-initial-load-overlay";
const INITIAL_LOAD_FADE_MS = 400;

const SETTINGS_PATH = "/view-assist-settings";
// Also set by the developer button in the settings panel
const DEVELOPER_KEY = "view_assist_developer";

function show_initial_loading_screen() {
  // Hide the unstyled/unhidden page immediately (no transition) and cover it
  // with a loading screen while View Assist connects and configures itself
  // Only perform if registered device
  if (self.localStorage.getItem("view_assist_status") !== "registered" || self.localStorage.getItem("view_assist_mimic_device") === "true") return;
  if (document.getElementById(INITIAL_LOAD_OVERLAY_ID)) return;

  if (document.body) document.body.style.opacity = "0";

  const el = document.createElement("div");
  el.id = INITIAL_LOAD_OVERLAY_ID;
  el.attachShadow({ mode: "open" });
  el.shadowRoot.innerHTML = `
    <style>
      :host {
        position: fixed;
        inset: 0;
        z-index: 999999;
        background: black;
        transition: opacity ${INITIAL_LOAD_FADE_MS}ms ease-in-out;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 1.5rem;
        color: rgba(255, 255, 255, 0.85);
        font-family: Roboto, sans-serif;
      }
      .spinner {
        width: 4rem;
        height: 4rem;
        border: 0.4rem solid rgba(255, 255, 255, 0.2);
        border-top-color: rgba(255, 255, 255, 0.85);
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }
      .label {
        font-size: 1.5rem;
        letter-spacing: 0.05em;
      }
      @keyframes spin {
        to { transform: rotate(360deg); }
      }
    </style>
    <div class="spinner"></div>
    <div class="label">Loading...</div>
  `;
  document.documentElement.appendChild(el);
}

function hide_initial_loading_screen() {
  if (document.body) {
    document.body.style.transition = `opacity ${INITIAL_LOAD_FADE_MS}ms ease-in-out`;
    document.body.style.opacity = "1";
  }

  const el = document.getElementById(INITIAL_LOAD_OVERLAY_ID);
  if (!el) return;
  el.style.opacity = "0";
  setTimeout(() => el.remove(), INITIAL_LOAD_FADE_MS);
}

const in_frame = window.self !== window.top;

if (!in_frame) show_initial_loading_screen();

export async function await_element(el, hard = false) {
  if (el.localName?.includes("-"))
    await customElements.whenDefined(el.localName);
  if (el.updateComplete) await el.updateComplete;
  if (hard) {
    if (el.pageRendered) await el.pageRendered;
    if (el._panelState) {
      let rounds = 0;
      while (el._panelState !== "loaded" && rounds++ < 5)
        await new Promise((r) => setTimeout(r, 100));
    }
  }
}

async function _selectTree(root, path, all = false) {
  let el = [root];
  if (typeof path === "string") {
    path = path.split(/(\$| )/);
  }
  while (path[path.length - 1] === "") path.pop();
  for (const [i, p] of path.entries()) {
    const e = el[0];
    if (!e) return null;

    if (!p.trim().length) continue;

    await_element(e);
    el = p === "$" ? [e.shadowRoot] : e.querySelectorAll(p);
  }
  return all ? el : el[0];
}

export async function selectTree(root, path, all = false, timeout = 10000) {
  return Promise.race([
    _selectTree(root, path, all),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(TIMEOUT_ERROR)), timeout)
    ),
  ]).catch((err) => {
    if (!err.message || err.message !== TIMEOUT_ERROR) throw err;
    return null;
  });
}

export async function hass_base_el() {
  await Promise.race([
    customElements.whenDefined("home-assistant"),
    customElements.whenDefined("hc-main"),
  ]);

  const element = customElements.get("home-assistant")
    ? "home-assistant"
    : "hc-main";

  while (!document.querySelector(element))
    await new Promise((r) => window.setTimeout(r, 100));
  return document.querySelector(element);
}

export async function hass() {
  const base = await hass_base_el();
  while (!base.hass) await new Promise((r) => window.setTimeout(r, 100));
  return base.hass;
}

function strftime(sFormat, date, locale) {
  if (!(date instanceof Date)) date = new Date();
  var nDay = date.getDay(),
    nDate = date.getDate(),
    nMonth = date.getMonth(),
    nYear = date.getFullYear(),
    nHour = date.getHours(),
    aDay = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(date),
    aMonth = new Intl.DateTimeFormat(locale, { month: "long" }).format(date),
    aDayCount = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334],
    isLeapYear = function () {
      if ((nYear & 3) !== 0) return false;
      return nYear % 100 !== 0 || nYear % 400 === 0;
    },
    getThursday = function () {
      var target = new Date(date);
      target.setDate(nDate - ((nDay + 6) % 7) + 3);
      return target;
    },
    zeroPad = function (nNum, nPad) {
      return ('' + (Math.pow(10, nPad) + nNum)).slice(1);
    };
  return sFormat.replace(/%[a-z]/gi, function (sMatch) {
    return {
      '%a': aDay.slice(0, 3),
      '%A': aDay,
      '%b': aMonth.slice(0, 3),
      '%B': aMonth,
      '%c': date.toUTCString(),
      '%C': Math.floor(nYear / 100),
      '%d': zeroPad(nDate, 2),
      '%e': nDate,
      '%F': date.toISOString().slice(0, 10),
      '%G': getThursday().getFullYear(),
      '%g': ('' + getThursday().getFullYear()).slice(2),
      '%H': zeroPad(nHour, 2),
      '%I': zeroPad((nHour + 11) % 12 + 1, 2),
      '%j': zeroPad(aDayCount[nMonth] + nDate + ((nMonth > 1 && isLeapYear()) ? 1 : 0), 3),
      '%k': '' + nHour,
      '%l': (nHour + 11) % 12 + 1,
      '%m': zeroPad(nMonth + 1, 2),
      '%M': zeroPad(date.getMinutes(), 2),
      '%p': (nHour < 12) ? 'AM' : 'PM',
      '%P': (nHour < 12) ? 'am' : 'pm',
      '%s': Math.round(date.getTime() / 1000),
      '%S': zeroPad(date.getSeconds(), 2),
      '%u': nDay || 7,
      '%V': (function () {
        var target = getThursday(),
          n1stThu = target.valueOf();
        target.setMonth(0, 1);
        var nJan1 = target.getDay();
        if (nJan1 !== 4) target.setMonth(0, 1 + ((4 - nJan1) + 7) % 7);
        return zeroPad(1 + Math.ceil((n1stThu - target) / 604800000), 2);
      })(),
      '%w': '' + nDay,
      '%x': date.toLocaleDateString(locale),
      '%X': date.toLocaleTimeString(locale),
      '%y': ('' + nYear).slice(2),
      '%Y': nYear,
      '%z': date.toTimeString().replace(/.+GMT([+-]\d+).+/, '$1'),
      '%Z': date.toTimeString().replace(/.+\((.+?)\)$/, '$1')
    }[sMatch] || sMatch;
  });
}

class Clock extends HTMLElement {
  static observedAttributes = ["server_time", "format", "mode", "hour24"];

  constructor() {
    super();
    this.server_time = true;
  }

  connectedCallback() {
    const shadow = this.shadowRoot || this.attachShadow({ mode: 'open' });
    // Create span
    this.shadowRoot.innerHTML = '';
    var el = document.createElement("div");
    el.setAttribute("class", "clock");
    shadow.appendChild(el);

    if (this.hasAttribute("server_time")) this.server_time = this.getAttribute("server_time");
    this.run_clock(el);
  }

  display_time(el) {
    var format = this.getAttribute("format") ? this.getAttribute("format") : ''
    var language = document.documentElement.lang || navigator.language || 'en-GB';
    var options = {}
    var formattedOutput = '';

    var dt_now = new Date();
    if (this.server_time) dt_now = new Date(dt_now.getTime() + window.viewassist.server_time_delta);

    // Backward compatible for older dashboard
    if (format != '') {
      formattedOutput = strftime(format, dt_now, language);
    } else {
      var mode = this.getAttribute("mode") ? this.getAttribute("mode") : 'time';
      if (mode == 'time') {
        var hour24 = this.getAttribute("hour24") == 'true';
        const options = { hour: 'numeric', minute: '2-digit', hour12: !hour24 };
        const output = Intl.DateTimeFormat(language, options).formatToParts(dt_now)
        formattedOutput = output[0].value + output[1].value + output[2].value;
      } else if (mode == 'date') {
        options = { weekday: 'short', month: 'short', day: 'numeric' };
        formattedOutput = Intl.DateTimeFormat(language, options).format(dt_now).trim();
      }
    }
    el.textContent = formattedOutput
  }

  run_clock(el) {
    var t = this;
    t.display_time(el);
    const x = setInterval(() => {
      t.display_time(el);
    }, 1000);
  }
}

class CountdownTimer extends HTMLElement {
  static observedAttributes = ["expires", "server_time", "show_negative", "no_timer_text", "expired_text"];

  constructor() {
    super();
    this.expires = 0;
    this.server_time = true;
    this.show_negative = true;
    this.expired_text = '';
    this.no_timer_text = '';
    this.interval_timer = null;
  }

  connectedCallback() {
    const shadow = this.shadowRoot || this.attachShadow({ mode: 'open' });
    // Create span
    this.shadowRoot.innerHTML = '';
    const el = document.createElement("div");
    el.setAttribute("class", "countdown");
    shadow.appendChild(el);



    this.expires = this.getAttribute("expires");
    if (this.hasAttribute("server_time")) this.server_time = this.getAttribute("server_time");
    if (this.hasAttribute("show_negative")) this.show_negative = this.getAttribute("show_negative");
    if (this.hasAttribute("no_timer_text")) this.no_timer_text = this.getAttribute("no_timer_text");
    if (this.hasAttribute("expired_text")) this.expired_text = this.getAttribute("expired_text");

    this.start_timer(el);
  }

  disconnectedCallback() {
    clearInterval(this.interval_timer);
  }

  display_countdown(el) {
    let dt_now = new Date();
    if (this.server_time) {
      // Use now plus server time delta to compare expiry to
      dt_now = new Date(dt_now.getTime() + window.viewassist.server_time_delta);
    }

    const expire = new Date(this.expires).getTime();

    // Find the distance between now and the count down date
    let distance = (expire - dt_now) / 1000;
    let disp_distance = Math.abs(Math.round(distance))

    // Time calculations for days, hours, minutes and seconds
    let days = Math.floor(disp_distance / (60 * 60 * 24));
    let hours = String(Math.floor((disp_distance % (60 * 60 * 24)) / (60 * 60))).padStart(2, '0');
    let minutes = String(Math.floor((disp_distance % (60 * 60)) / (60))).padStart(2, '0');
    let seconds = String(Math.floor(disp_distance % (60))).padStart(2, '0');

    // Display the result in the element
    let sign = Math.round(distance) < 0 ? '-' : '';
    if (days) {
      el.textContent = sign + days + "d " + hours + ":" + minutes + ":" + seconds;
    } else {
      el.textContent = sign + hours + ":" + minutes + ":" + seconds;
    }
    return distance
  }

  start_timer(el) {
    if (this.expires != 0) {
      var t = this;
      t.display_countdown(el)
      this.interval_timer = setInterval(function () {
        var distance = t.display_countdown(el);
        if (!t.show_negative && distance < 0) {
          clearInterval(this.interval_timer);
          el.textContent = t.expired_text;
        }
      }, 500);
    } else {
      if (typeof x !== 'undefined') { clearInterval(this.interval_timer) };
      el.textContent = this.no_timer_text;
    }
  }
}

class VAData {
  constructor() {
    this.config;
    this.helpers = null;
    this.server_time_delta = 0;
    this.browser_id = '';
    this.registered = false;
  }
}

class ViewAssistHelpers {

  getTimer(timer_id) {
    if (!window.viewassist?.config?.timers) return null;
    return window.viewassist.config.timers.find(t => t.id == timer_id) || null;
  }

  getCurrentView() {
    const pathname = window.location.pathname;
    if (pathname) {
      const match = pathname.match(/\/view-assist\/([^\/]+)/);
      if (match && match[1]) {
        return match[1];
      }
    }
  }

  timerCards(show_all = false) {
    const timerCount = window.viewassist.config.timers.length;
    if (timerCount == 0) return timerCards.noTimersCard();

    if (timerCount > 1) {
      return timerCards.timerCards(show_all);
    } else {
      return timerCards.singleTimerCard(window.viewassist.config.timers[0].id);
    }
  }

  validateRequirements(requirements) {
    if (typeof requirements === "string") requirements = [requirements];
    const missing = requirements.filter(req => window.customElements.get(req) === undefined);
    if (missing.length) {
      return "<div style='display: flex; align-items: center;'><p class='error'>Missing required resources: " + missing.join(", ") + "</p></div>";
    }
  }

  async getAllInstances() {
    try {
      const _hass = await hass();
      return await _hass.callWS({
        type: 'view_assist/get_all_instances',
      });
    } catch (e) {
      console.log("View Assist - Error getting all instances: ", e.message);
    }
  }

  async screenTapAction(action) {
    try {
      const _hass = await hass();
      return await _hass.callWS({
        type: 'view_assist/screen_tap_action',
        browser_id: window.viewassist.browser_id,
        action: action,
      });
    } catch (e) {
      console.log("View Assist - Error sending screen tap action: ", e.message);
    }
  }
}

// The header of the card ignores how a status icon looks, which is at the end of
// view:weather|cloud|{"color":"red"}, so that is set here each time that it is drawn
customElements.whenDefined("va-card-header").then((header) => {
  const updated = header.prototype.updated;
  header.prototype.updated = function (changes) {
    updated?.call(this, changes);
    addAnimations(this.shadowRoot);
    this.shadowRoot.querySelectorAll(".status-icon").forEach((icon) => {
      const look = icon.dataset.item.split("|").slice(2).join("|");
      if (look === (icon.vaLook ?? "")) return;
      icon.vaLook = look;
      styleIcon(icon, look ? JSON.parse(look) : {});
    });
  };
});

class ViewAssist {
  constructor() {
    this._hass = null;
    this.serverTimeHandler = null;
    this.hide_header_timeout = null;
    this.hide_sidebar_timeout = null;
    this.variables = new VAData();
    this.connected = false;
    this.initial_load_revealed = false;

    // Safety net so the loading screen never gets stuck if registration
    // never completes (e.g. device isn't registered yet)
    setTimeout(() => this.reveal_initial_load(), 8000);

    setTimeout(() => this.initialize(), 100);
  }

  async hide_sections() {
    // Hide header and sidebar
    if (mirror || !this.variables.config?.is_mimic) {
      await this.hide_header(this.variables.config?.hide_header);
      await this.hide_sidebar(this.variables.config?.hide_sidebar);
    }
  }

  async reveal_initial_load() {
    // Only run once - triggered both once config is registered/applied and
    // via a safety-net timeout in case registration never completes
    if (this.initial_load_revealed) return;
    this.initial_load_revealed = true;

    await this.hide_sections();

    const elContainer = await selectTree(
      document.body,
      "home-assistant $ home-assistant-main $ partial-panel-resolver ha-panel-lovelace $ hui-root $ div hui-view-container",
      false,
      3000
    );
    if (elContainer) {
      await this.wait_for_dom_settled(elContainer, 3000);
    }

    hide_initial_loading_screen();
  }

  async hide_header(enabled) {
    try {
      let elMain = await selectTree(
        document.body,
        "home-assistant $ home-assistant-main $ partial-panel-resolver ha-panel-lovelace $ hui-root $"
      )

      await selectTree(
        elMain, "hui-view-container"
      ).then((el) => {
        enabled ? el.style.setProperty("padding-top", "0px") : el.style.removeProperty("padding-top")
      });

      await selectTree(
        elMain, ".header"
      ).then((el) => {
        enabled ? el.style.setProperty("display", "none") : el.style.removeProperty("display")
      });
      // Cards that fill the screen have already measured it with the header
      if (mirror) window.dispatchEvent(new Event("resize"));
    } catch (e) {
      clearTimeout(this.hide_header_timeout);
      this.hide_header_timeout = setTimeout(() => {
        this.hide_header(enabled);
      }, 200);
    }
  }

  async hide_sidebar(enabled) {
    try {
      let elMain = await selectTree(
        document.body,
        "home-assistant $ home-assistant-main"
      )

      enabled ? elMain?.style?.setProperty("--ha-sidebar-width", "0px") : elMain?.style?.removeProperty("--ha-sidebar-width");

      await selectTree(
        elMain, "$ partial-panel-resolver"
      ).then((el) => {
        enabled ? el.style.setProperty("--mdc-top-app-bar-width", "100% !important") : el.style.removeProperty("--mdc-top-app-bar-width")
      });

      await selectTree(
        elMain, "$ ha-drawer ha-sidebar"
      ).then((el) => {
        enabled ? el.style.setProperty("display", "none !important") : el.style.removeProperty("display")
      });

      await selectTree(
        elMain, "$ partial-panel-resolver ha-panel-lovelace $ hui-root $ ha-menu-button"
      ).then((el) => {
        enabled ? el.style.setProperty("display", "none") : el.style.removeProperty("display")
      });

      // HA 2026.6


      // Hide white line on left
      await selectTree(
        elMain, "$ ha-drawer $ aside"
      ).then((el) => {
        enabled ? el.style.setProperty("display", "none") : el.style.removeProperty("display");
      });
    } catch (e) {
      clearTimeout(this.hide_sidebar_timeout);
      this.hide_sidebar_timeout = setTimeout(() => {
        this.hide_sidebar(enabled);
      }, 200);
    }

  }

  missingModules() {
    let missingModules = []
    const modules = ['button-card', 'layout-card', 'card-mod']
    modules.forEach((module) => {
      if (!customElements.get(module)) {
        missingModules.push(module)
      }
    })
    return missingModules
  }

  async load_notice_texts() {
    if (this.notice_text) return;
    const localize = await this._hass.loadBackendTranslation("selector", "view_assist");
    this.notice_text = (key) => localize(`component.view_assist.selector.settings_panel.options.notice_${key}`);
  }

  create_notice_choice(notice) {
    // Asks what this browser is for, as a computer should not be registered as a display
    const create_button = (key, on_click) => {
      const button = document.createElement("button");
      button.textContent = this.notice_text(key);
      button.addEventListener("click", on_click);
      return button;
    };
    const title = document.createElement("p");
    title.textContent = this.notice_text("title");
    const choice = document.createElement("p");
    choice.textContent = this.notice_text("choice");

    const display = create_button("display", () => {
      this.is_display = true;
      notice.remove();
      this.display_browser_id();
    });
    // The settings and the dashboard editor are for administrators only
    if (!this._hass.user?.is_admin) return [title, choice, display];
    const settings = create_button("settings", () => this.browser_navigate(SETTINGS_PATH));
    const developer = create_button("developer", () => {
      localStorage.setItem(DEVELOPER_KEY, "true");
      notice.remove();
    });
    return [title, choice, settings, display, developer];
  }

  async display_browser_id() {
    const elRoot = await selectTree(
      document.body,
      "home-assistant $ home-assistant-main $ partial-panel-resolver ha-panel-lovelace $ hui-root"
    );

    try {
      if (!this.variables.registered && location.pathname.includes("view-assist") && !localStorage.getItem(DEVELOPER_KEY)) {
        await this.load_notice_texts();
        let elMain = await selectTree(
          elRoot,
          "$ div hui-view-container hui-view"
        )
        var browserId = elRoot.shadowRoot.getElementById("view_assist_browser_id");
        if (!browserId) {
          browserId = document.createElement("div");
          browserId.id = "view_assist_browser_id";
          browserId.attachShadow({ mode: "open" });
          elMain.append(browserId);

          const vadiv = document.createElement("div");
          const is_display = this.is_display || typeof ViewAssistApp !== "undefined";

          if (is_display) {
            vadiv.innerHTML = '<p class="displayID">Display ID: ' + this.get_browser_id() + '</p>';
            vadiv.innerHTML += '<p class="message" style="font-size: 4vh">Register this device in View Assist to start using it. You may see a template error until you do</p>';
          } else {
            browserId.className = "choice";
            vadiv.append(...this.create_notice_choice(browserId));
          }
          const missingModules = this.missingModules();
          if (missingModules.length > 0) {
            vadiv.insertAdjacentHTML("beforeend", '<p class="missingResources" style="background-color: rgba(126, 3, 3, 0.8);">Missing resources! You must install these before continuing or View Assist will not work.</br>' + missingModules.join(", ") + '</p>');
          } else if (is_display) {
            vadiv.innerHTML += '<p class="noMissingResources" style="background-color: rgba(3, 126, 3, 0.8);">Base required resources are detected!</p>';
          }
          browserId.shadowRoot.appendChild(vadiv);

          const styleEl = document.createElement("style");
          styleEl.innerHTML = (
            `
            :host {
              position: absolute;
              left: 10%;
              top: 30%;
              font-size: 5vh;
              color: white;
              background-color: rgba(0,0,0,0.9);
              z-index: 5;
              padding: 0 5%;
              border: 4px solid #5C82A7; */
              margin: auto;
              justify-content: center;
              width: 70%;
              text-align: center;
            }
            :host(.choice) { top: 12%; font-size: 4vh; }
            :host(.choice) p { margin: 2.5vh 0; }
            button {
              display: block;
              width: 100%;
              margin: 2vh 0;
              padding: 1.5vh;
              font: inherit;
              font-size: 3.5vh;
              color: inherit;
              background: rgba(92, 130, 167, 0.4);
              border: 0.3vh solid #5C82A7;
              border-radius: 1vh;
              cursor: pointer;
            }
            `
          );
          browserId.shadowRoot.append(styleEl);
        }
      } else {
        var browserId = elRoot.shadowRoot.getElementById("view_assist_browser_id");
        if (browserId) {
          browserId.remove();
        }
      }
    } catch (e) {
      setTimeout(() => this.display_browser_id(), 1000);
    }
  }

  async initialize() {
    try {

      // Connect to server websocket
      this._hass = await hass();
      this.variables.helpers = new ViewAssistHelpers();

      // Add custom elements
      customElements.define("viewassist-countdown", CountdownTimer)
      customElements.define("viewassist-clock", Clock)

      await this.connect();

      if (this.connected) {
        window.addEventListener("connection-status", (ev) => {
          if (ev.detail != "connected") {
            console.log("View Assist - Connection lost");
            this.connected = false;
            this.hide_all_overlays();
            clearInterval(this.serverTimeHandler)
          } else {
            if (!this.connected) {
              this.connect();
            }
          }
        });

        window.addEventListener("location-changed", () => {
          setTimeout(async () => {
            this.hide_sections(false);
            this.display_browser_id();
            await this.send_current_path();
          }, 100);
        });
        await this.send_current_path();
        window.addEventListener("resize", () => this.send_screen_size());
      }

      this.register_activity_listener();

    } catch (e) {
      console.log("Error on initialisation: ", e.message);
    }
  }

  async send_current_path() {
    await this._hass.callWS({
      type: 'view_assist/set_current_path',
      browser_id: this.variables.browser_id,
      path: window.location.pathname
    });
  }

  async send_screen_size() {
    // Lets a mirror have the same layout. Not known to the server until it has restarted after an update
    try {
      await this._hass.callWS({
        type: 'view_assist/set_screen_size',
        browser_id: this.variables.browser_id,
        width: Math.round(window.innerWidth),
        height: Math.round(window.innerHeight)
      });
    } catch (e) {
      console.log("View Assist - Error sending screen size: ", e.message);
    }
  }

  register_activity_listener() {
    // Capture all screen touches/clicks to register activity without
    // interfering with delivery to the underlying screen element
    const ACTIVITY_THROTTLE_MS = 1000;
    let last_sent = 0;

    const on_activity = () => {
      const now = Date.now();
      if (now - last_sent < ACTIVITY_THROTTLE_MS) return;
      last_sent = now;
      this.send_activity();
    };

    for (const event_name of ["pointerdown", "touchstart"]) {
      window.addEventListener(event_name, on_activity, {
        capture: true,
        passive: true,
      });
    }
  }

  async send_activity() {
    if (!this.connected) return;
    try {
      await this._hass.callWS({
        type: 'view_assist/register_activity',
        browser_id: this.variables.browser_id,
      });
    } catch (e) {
      console.log("View Assist - Error registering activity: ", e.message);
    }
  }

  get_browser_id() {
    let updateBrowserId = ''
    const storedBrowserId = localStorage.getItem("view_assist_browser_id");
    let vaca_browser_id = '';
    try {
      vaca_browser_id = `va-${ViewAssistApp.getViewAssistCAUUID()}`;
    } catch (e) { }

    if (vaca_browser_id && vaca_browser_id != storedBrowserId) {
      updateBrowserId = vaca_browser_id;
    } else if (!storedBrowserId) {
      const s4 = () => { return Math.floor((1 + Math.random()) * 100000).toString(16).substring(1); };
      updateBrowserId = `va-${s4()}${s4()}-${s4()}${s4()}`;
    }

    if (updateBrowserId) {
      localStorage.setItem("view_assist_browser_id", updateBrowserId);
      return updateBrowserId;
    }
    return storedBrowserId;
  }

  async connect(attempts = 1) {
    // Subscribe to server updates
    try {
      this.variables.browser_id = this.get_browser_id();
      this.variables.registered = localStorage.getItem("view_assist_status") == "registered";

      // Subscribe to server messages
      const conn = this._hass.connection;
      if (mirror) {
        // Subscribed again by the connection-status listener after a lost connection
        await conn.subscribeMessage((msg) => this.incoming_mirror_message(msg), {
          type: "view_assist/mirror/connect",
          entry_id: mirror.entry_id,
        }, { resubscribe: false });
      } else {
        conn.subscribeMessage((msg) => this.incoming_message(msg), {
          type: "view_assist/connect",
          browser_id: this.variables.browser_id,
        })
      }

      // Test connection - this will fail if integration not yet loaded and cause a retry
      const delta = await this._hass.callWS({
        type: 'view_assist/get_server_time_delta',
        epoch: new Date().getTime()
      })
      this.connected = true;
      console.log("View Assist - Connected to server");
    } catch (error) {
      console.log("View Assist - Unable to connect to server - " + error.message + ". Retrying in 2s. Attempt: " + attempts);
      this.connected = false;
      if (attempts < 60) {
        setTimeout(() => this.connect(attempts + 1), 2000);
      } else {
        console.log("View Assist - Unable to connect to server")
      }
    }

    if (this.connected) {
      // Create time sync job with server - updates every 5 minutes
      await this.set_time_delta();
      var t = this;
      this.serverTimeHandler = setInterval(function () {
        t.set_time_delta();
      }, 300 * 1000);
    }
  }

  async incoming_mirror_message({ event, payload }) {
    // Handle messages about the satellite that this frame mirrors
    if (event === "navigate") {
      // The satellite reports its view once it is there, which is when the mirror follows
      this.mirrored_navigation = payload;
      return;
    }
    if (event === "assist_state_change" || event === "volume_change") {
      await this.incoming_message({ event, payload });
      return;
    }

    const { status, mirror: state } = payload;
    reportMirror(state);
    // The satellite is reloading
    if (!status) return;
    await this.incoming_message({ event, payload: { ...status, is_mimic: true } });
    if (event === "registered") this.hide_sections();

    const { path } = state;
    if (!path || path === this.mirrored_path) return;
    this.mirrored_path = path;
    const { path: full_path, variables } = this.mirrored_navigation ?? {};
    const is_navigated = full_path?.split(/[?#]/)[0] === path;
    if (is_navigated && variables) this.variables.navigation = variables;
    this.browser_navigate(is_navigated ? full_path : path);
  }

  async incoming_message(msg) {
    // Handle incomming messages from the server
    const event = msg["event"];
    const payload = msg["payload"];
    const is_mimic = this.variables.config?.is_mimic;

    switch (event) {

      case "registered": {
        let newly_registered = localStorage.getItem("view_assist_status") !== "registered";
        localStorage.setItem("view_assist_status", "registered");
        // Entity id changed
        if (payload.entity_id && payload.entity_id != localStorage.getItem("view_assist_sensor")) {
          localStorage.setItem("view_assist_sensor", payload.entity_id);
          newly_registered = true;
        }
        // Mimic device flag
        if (payload.is_mimic != localStorage.getItem("view_assist_mimic_device")) {
          localStorage.setItem("view_assist_mimic_device", payload.is_mimic);
        }

        this.variables.registered = true

        if (newly_registered) {
          console.log("View Assist - Newly registered device");
          // Persist identity so the reloaded page starts up as a registered device
        }

        // Setup device config
        this.process_config(event, payload);

        // Add listening overlay html from overlay.html and overlay.css files
        await this.inject_assist_listening_overlay();

        if (!payload.is_mimic) {
          // The server forgets the size when it restarts, so it is sent at each connection
          this.send_screen_size();
          // On register, go to default page
          this.hide_sections();
          setTimeout(() => this.display_browser_id(), 2000);
          if (newly_registered) setTimeout(() => window.location.reload());
          this.browser_navigate(payload.config.dashboard.home);
        }

        this.reveal_initial_load();

        break;
      }
      case "reload":
        clearInterval(this.serverTimeHandler);
        this.connected = false;
        setTimeout(() => this.connect(), 1000);
        break;
      case "unregistered":
        let newly_unregistered = localStorage.getItem("view_assist_status") === "registered";
        localStorage.removeItem("view_assist_sensor");
        localStorage.removeItem("view_assist_mimic_device");
        localStorage.setItem("view_assist_status", "unregistered");
        this.variables.config = {};
        this.variables.registered = false;
        window.dispatchEvent(new CustomEvent("viewassist-status-changed", { detail: { event } }));
        await this.hide_sections(this.variables.registered);
        setTimeout(() => this.display_browser_id(), 2000);
        if (newly_unregistered) {
          console.log("View Assist - Newly unregistered device");
          // Persist identity so the reloaded page starts up as an unregistered device
          window.location.reload();
          break;
        }
        break;
      case "status_change":
        this.process_config(event, payload);
        break;
      case "navigate":
        if (!is_mimic) {
          if (payload["variables"]) {
            this.variables.navigation = payload["variables"];
          }
          this.browser_navigate(payload["path"]);
        }
        break;
      case "assist_state_change":
        if (mirror || !is_mimic) {
          // Listening hides the volume popup
          volumePopup.setListening(payload["state"] === "listening");
          this.show_assist_listening_overlay(payload["state"], payload["style"])
        }
        break;
      case "volume_change":
        if (mirror || !is_mimic) {
          volumePopup.show(payload["volume"]);
        }
        break;
      default:
        console.log("ViewAssist - unknown event: " + event);
    }
  }

  process_config(event, payload) {

    // Set variables to payload
    this.variables.config = payload

    // Tell cards and other modules reading window.viewassist.config straight away, so they
    // don't have to poll it for changes
    window.dispatchEvent(new CustomEvent("viewassist-status-changed", { detail: { event } }));

  }

  async set_time_delta() {
    // Get this clients time delta to the server
    if (this.connected) {
      const delta = await this._hass.callWS({
        type: 'view_assist/get_server_time_delta',
        epoch: new Date().getTime()
      })
      this.variables.server_time_delta = delta;
    }
  }

  browser_navigate(path) {
    // Navigate the browser window
    if (!path) return;
    if (this.is_current_path(path)) return;
    if (this.variables.config?.config?.dashboard?.display_settings?.navigation_transition) {
      this.fade_navigate(path);
      return;
    }
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed"));
  }

  is_current_path(path) {
    // Compare only the pathname, ignoring any query string/hash
    const targetPath = path.split(/[?#]/)[0];
    return targetPath === window.location.pathname;
  }

  async fade_navigate(path) {
    // Fade out, navigate, wait for the new page to render, then fade back in
    const FADE_DURATION_MS = 250;
    const elContainer = await selectTree(
      document.body,
      "home-assistant $ home-assistant-main $ partial-panel-resolver ha-panel-lovelace $ hui-root $ div hui-view-container",
      false,
      2000
    );

    const container = elContainer ? elContainer : document.body;
    container.style.transition = `filter ${FADE_DURATION_MS}ms ease-in-out`;
    container.style.filter = "brightness(0)";

    await new Promise((r) => setTimeout(r, FADE_DURATION_MS));

    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed"));

    // hui-view-container can keep several hui-view instances mounted at once
    // (toggling visibility), so instead of inspecting a single view element,
    // wait until the container's DOM stops mutating - that reliably spans
    // the view swap regardless of which child ends up active.

    if (elContainer) {
      await this.wait_for_dom_settled(elContainer, 1000);
    } else {
      await new Promise((r) => setTimeout(r, 100));
    }

    container.style.filter = "brightness(1)";
  }

  wait_for_dom_settled(el, timeout = 2000, quiet_period = 150) {
    // Resolve once no DOM mutations have occurred on el for quiet_period ms,
    // or after timeout ms, whichever comes first
    return new Promise((resolve) => {
      let quietTimer = null;

      const finish = () => {
        observer.disconnect();
        clearTimeout(quietTimer);
        clearTimeout(maxTimer);
        resolve();
      };

      const observer = new MutationObserver(() => {
        clearTimeout(quietTimer);
        quietTimer = setTimeout(finish, quiet_period);
      });
      observer.observe(el, { childList: true, subtree: true, attributes: true });

      quietTimer = setTimeout(finish, quiet_period);
      const maxTimer = setTimeout(finish, timeout);
    });
  }

  async inject_assist_listening_overlay() {
    // If already exists, return
    if (document.querySelector("view-assist-overlays")) return;

    // Create overlay html element and add to body
    var htmlElement = document.createElement('view-assist-overlays');
    htmlElement.style.display = "block";
    htmlElement.attachShadow({ mode: "open" });
    document.body.appendChild(htmlElement);

    // Load html from url
    const html_response = await fetch("/view_assist/dashboard/overlay.html?v=" + Date.now());
    if (!html_response.ok) {
      console.error("Overlay HTML not found - no overlays will be displayed");
      return;
    }

    // Add html to shadow root
    htmlElement.shadowRoot.innerHTML = await html_response.text();

    var st = document.createElement("style");
    const css_response = await fetch("/view_assist/dashboard/overlay.css?v=" + Date.now());
    if (!css_response.ok) {
      console.error("Overlay CSS not found - no overlays will be displayed");
      return;
    }
    st.innerHTML = await css_response.text();

    // Add custom overlays html/css
    try {
      // Load custom overlays html
      const response = await fetch("/view_assist/custom_overlays/overlay.html?v=" + Date.now());
      if (response.ok) {
        const custom_html = await response.text();
        htmlElement.shadowRoot.innerHTML += custom_html;

        // Load custom css
        const custom_css = await fetch("/view_assist/custom_overlays/overlay.css?v=" + Date.now());
        if (custom_css.ok) {
          st.innerHTML += await custom_css.text();
        }
      } else {
        console.log("Custom overlays not implemented");
      }
    } catch (error) {
      // No custom html
    }

    htmlElement.shadowRoot.appendChild(st);
  }

  async hide_all_overlays() {
    try {
      let overlays = await selectTree(
        document.body,
        "view-assist-overlays $"
      );

      overlays.querySelectorAll("*").forEach((div) => {
        if (div.getAttribute("data-name") != null) {
          div.style.display = "none";
        }
      });
    } catch (e) {
      console.log("Error hiding overlays: ", e);
    }
  }

  async show_assist_listening_overlay(state, style) {
    // Display listening message
    try {
      let overlays = await selectTree(
        document.body,
        "view-assist-overlays $"
      );

      // Reset all overlays to ensure no stuck ones if style changes
      overlays.querySelectorAll("*").forEach((div) => {
        if (div.getAttribute("data-name") != null) {
          div.style.display = "none";
        }
      });

      // Get style from config if not provided
      if (!style) {
        style = this.variables.config.config.dashboard.display_settings.assist_prompt
      }


      const styleDiv = overlays.querySelector(`[id=${style}]`);
      const listeningDiv = styleDiv.querySelector(`[id="listening"]`);
      const processingDiv = styleDiv.querySelector(`[id="processing"]`);
      const respondingDiv = styleDiv.querySelector(`[id="responding"]`);

      const divs = { "listening": listeningDiv, "processing": processingDiv, "responding": respondingDiv };

      if (state in divs && divs[state] != null) {
        styleDiv.style.display = "block";
      } else {
        styleDiv.style.display = "none";
      }


      Object.entries(divs).forEach(([id, div]) => {
        if (div != null) {
          if (id == state) {
            div.classList.add("active");
            div.style.display = "block";
          } else {
            div.classList.remove("active");
            div.style.display = "none";
          }
        }
      });

    } catch (e) {
      console.log("Error showing overlay for style: ", style, "with action: ", state, "\n", e);
      return;
    }
  }
}


// Initialize when core web components are ready, unless embedded in a frame that is not a mirror
if (!in_frame || mirror) Promise.all([
  customElements.whenDefined("home-assistant"),
  customElements.whenDefined("hui-view"),
  //customElements.whenDefined("button-card")
]).then(() => {
  console.info(
    `%cVIEW ASSIST ${version} IS INSTALLED
      %cView Assist Entity: ${localStorage.getItem("view_assist_sensor")}
      Is Mimic Device: ${localStorage.getItem("view_assist_mimic_device")}`,
    "color: green; font-weight: bold",
    ""
  );
  window.viewassist = new ViewAssist().variables;
});