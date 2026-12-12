import { darken, rgba } from "polished";

const ink = "#16213c";
const accent = "#294edb";
const surface = "#ffffff";

const color = {
  canvas: "#f0f3f9",
  surface,
  ink,
  muted: "#546279",
  subtle: "#606f87",
  line: "#dce3ef",
  accent,
  accentHover: darken(0.06, accent),
  accentSoft: "#eaf0ff",
  focus: "#4567ef",
  glass: rgba(surface, 0.96),
  night: "#172344",
  nightRaised: "#223156",
  onNight: "#f7f9ff",
  nightMuted: "#c5d0ed",
  signal: "#9ce5d2",
};

const tone = {
  low: { ink: "#982d3c", surface: "#fcebef", onNight: "#ffc4ce" },
  mid: { ink: "#80510e", surface: "#fff2d9", onNight: "#ffda98" },
  high: { ink: "#196454", surface: "#e0f6ee", onNight: color.signal },
  muted: { ink: color.muted, surface: "#edf1f8" },
  violet: { ink: "#5b4797", surface: "#f0ebff" },
};

const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 };
const layout = { maxWidth: 520, gutter: 16, touchTarget: 44 };
const font = {
  family: '"Manrope Variable", system-ui, sans-serif',
  mono: 'ui-monospace, "SF Mono", Consolas, monospace',
  caption: 12,
  body: 14,
  control: 16,
  title: 22,
};

const shadow = {
  panel: "0 6px 24px " + rgba(ink, 0.045),
  floating: "0 8px 32px " + rgba(ink, 0.15),
  button: "0 4px 10px " + rgba(accent, 0.18),
};

export const appTheme = { color, tone, space, radius, layout, font, shadow };

declare module "@emotion/react" {
  export interface Theme {
    color: typeof color;
    tone: typeof tone;
    space: typeof space;
    radius: typeof radius;
    layout: typeof layout;
    font: typeof font;
    shadow: typeof shadow;
  }
}
