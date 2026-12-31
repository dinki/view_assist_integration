// How a status icon that a user made looks, on a display and in the settings panel

// The size of an icon in the header of the card
const BOX = "min(var(--va-header-icon-size), var(--va-header-height, var(--va-header-icon-size)))";

// The names can also be used in own CSS. button-card has blink too
const animations = new CSSStyleSheet();
animations.replaceSync(`
  @keyframes blink { 0%, 100% { opacity: 0; } 50% { opacity: 1; } }
  @keyframes pulse { 0%, 100% { transform: scale(0.75); } 50% { transform: scale(1); } }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes shake { 0%, 40%, 100% { transform: none; } 5%, 15%, 25%, 35% { transform: rotate(-12deg); } 10%, 20%, 30% { transform: rotate(12deg); } }
`);

export function addAnimations(root) {
  if (!root.adoptedStyleSheets.includes(animations)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, animations];
}

// A name is a color of the theme, as in the color picker of Home Assistant
const toColor = (color) => (color.startsWith("#") ? color : `var(--${color}-color, ${color})`);

// The lines of own CSS as [name, value], also if they were copied from the styles of button-card
export function readCss(css) {
  return css
    .split(/[\n;]/)
    .map((line) => line.trim().replace(/^-\s+/, ""))
    .filter((line) => line && !/^[\w-]+:$/.test(line))
    .map((line) => {
      const [name, ...value] = line.split(":");
      return [name.trim(), value.join(":").trim().replace(/^(["'])(.*)\1$/, "$2")];
    });
}

export function styleIcon(icon, look) {
  const { color = "", background = "", radius = 0, border = 0, border_color: borderColor = "", size = 100, animation = "", speed = 3, css = "" } = look;
  const styles = [];
  if (color) styles.push(["color", toColor(color)]);
  if (background || border || size !== 100 || css) {
    styles.push(["box-sizing", "border-box"], ["width", BOX], ["height", BOX], ["--mdc-icon-size", `calc(${BOX} * ${size / 100})`]);
  }
  if (background) styles.push(["background-color", toColor(background)]);
  if (radius) styles.push(["border-radius", `${radius}%`]);
  if (border) styles.push(["border", `calc(${BOX} * ${border / 100}) solid ${borderColor ? toColor(borderColor) : "currentcolor"}`]);
  if (animation) styles.push(["animation", `${animation} ${speed}s ${animation === "spin" ? "linear" : "ease"} infinite`]);
  icon.style.cssText = "";
  [...styles, ...readCss(css)].forEach(([name, value]) => icon.style.setProperty(name, value));
  // Icons with the same speed move together
  icon.getAnimations().forEach((item) => (item.startTime = 0));
}
