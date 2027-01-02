// The screen of a game, over everything else on the display. The server sends the HTML of
// the plugin, which marks what can be touched and where the time is shown:
//   data-action="answer" data-value="1"  a button
//   data-countdown                       the seconds that are left
//   data-countdown-bar                   a bar that gets shorter
//   data-scroll="genres"                 keeps its place when the screen is drawn again
//   data-center="50"                     glides to the middle of its data-scroll when the value changes
//   data-slide="genres" data-by="-0.8"   a button that slides a data-scroll by a part of its size

const LAST_SECONDS = 5;

class GameScreen {
  constructor() {
    this.isVisible = false;
    this._timer = null;
    this._host = null;
    this._hideTimer = null;
  }

  // onAction gets the name and value of a button that was touched
  setup(onAction) {
    this._onAction = onAction;
  }

  update({ visible, html, remaining, seconds }) {
    clearInterval(this._timer);
    clearTimeout(this._hideTimer);
    this.isVisible = visible;
    if (!visible) {
      this._host?.remove();
      this._host = null;
      return;
    }

    const content = this._getContent();
    // A countdown that starts must not draw the same screen again
    if (content.html !== html) {
      content.html = html;
      const places = new Map();
      content.querySelectorAll("[data-scroll]").forEach((element) => {
        const center = element.querySelector("[data-center]")?.dataset.center;
        places.set(element.dataset.scroll, { left: element.scrollLeft, top: element.scrollTop, center });
      });
      content.innerHTML = html;
      content.querySelectorAll("[data-scroll]").forEach((element) => {
        const place = places.get(element.dataset.scroll);
        element.scrollLeft = place?.left ?? 0;
        element.scrollTop = place?.top ?? 0;
        const target = element.querySelector("[data-center]");
        // Not again for the same one, as it may have been moved by hand since
        if (target && target.dataset.center !== place?.center) this._center(element, target, place ? "smooth" : "instant");
      });
    }
    this._startCountdown(content, remaining, seconds);
  }

  _getContent() {
    if (!this._host) {
      this._host = document.createElement("view-assist-game");
      // Under the listening bar and the volume popup
      this._host.style.cssText = "position: fixed; inset: 0; z-index: 9000; background: #0b1020; color: white;";
      const root = this._host.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = `
        #content { position: absolute; inset: 0; overflow: hidden; font-family: Roboto, sans-serif;
          user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
        #content.touched [data-action] { pointer-events: none; }
      `;
      const content = document.createElement("div");
      content.id = "content";
      content.addEventListener("click", (event) => this._handleClick(event, content));
      root.append(style, content);
      document.body.append(this._host);
    }
    return this._host.shadowRoot.getElementById("content");
  }

  _center(element, target, behavior) {
    const outer = element.getBoundingClientRect();
    const inner = target.getBoundingClientRect();
    element.scrollBy({
      left: inner.left + inner.width / 2 - outer.left - outer.width / 2,
      top: inner.top + inner.height / 2 - outer.top - outer.height / 2,
      behavior,
    });
  }

  _handleClick(event, content) {
    // The view under it must not get the tap
    event.stopPropagation();
    const slider = event.target.closest("[data-slide]");
    if (slider) {
      const element = content.querySelector(`[data-scroll="${slider.dataset.slide}"]`);
      const by = Number(slider.dataset.by);
      element?.scrollBy({ left: by * element.clientWidth, top: by * element.clientHeight, behavior: "smooth" });
      return;
    }
    const button = event.target.closest("[data-action]");
    if (!button || content.classList.contains("touched")) return;
    const { action, value = "" } = button.dataset;
    button.classList.add("touched");
    // One answer per question. The next screen can be touched again
    content.classList.add("touched");
    setTimeout(() => {
      button.classList.remove("touched");
      content.classList.remove("touched");
    }, 400);
    this._onAction?.(action, value);
  }

  _startCountdown(content, remaining, seconds) {
    const numbers = content.querySelectorAll("[data-countdown]");
    const bars = content.querySelectorAll("[data-countdown-bar]");
    const isRunning = remaining != null;
    const end = performance.now() + (remaining ?? seconds) * 1000;

    const show = () => {
      const left = isRunning ? Math.max(0, (end - performance.now()) / 1000) : seconds;
      numbers.forEach((element) => {
        element.textContent = Math.ceil(left);
        element.classList.toggle("last", isRunning && left <= LAST_SECONDS);
      });
      if (left <= 0) clearInterval(this._timer);
    };
    show();
    if (isRunning && numbers.length) this._timer = setInterval(show, 200);

    bars.forEach((bar) => {
      bar.getAnimations().forEach((animation) => animation.cancel());
      bar.style.transformOrigin = "left";
      const share = isRunning ? Math.min(1, remaining / seconds) : 1;
      bar.style.transform = `scaleX(${share})`;
      if (!isRunning) return;
      bar.animate([{ transform: `scaleX(${share})` }, { transform: "scaleX(0)" }], {
        duration: remaining * 1000,
        fill: "forwards",
      });
    });
  }
}

export const gameScreen = new GameScreen();
