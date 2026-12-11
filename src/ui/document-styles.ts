import { css } from "@emotion/react";
import { color, font } from "./tokens";

export const documentStyles = css({
  html: { background: color.canvas, color: color.ink },
  body: { minHeight: "100vh", fontFamily: font.family, WebkitFontSmoothing: "antialiased" },
  ":focus-visible": { outline: "2px solid " + color.focus, outlineOffset: 3 },
  "button:not(:disabled)": { cursor: "pointer" },
  "@media print": {
    "body *": { visibility: "hidden" },
    ".pro-print, .pro-print *": { visibility: "visible" },
    ".pro-print": { position: "absolute", inset: 0, width: "100%" },
  },
});
