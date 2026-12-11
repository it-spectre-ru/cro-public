import styled from "@emotion/styled";
import { color, font, layout, radius, reducedMotion, shadow, space, tone } from "./tokens";

export const focusRing = {
  "&:focus-visible": { outline: "2px solid " + color.focus, outlineOffset: 3 },
};

export const Panel = styled.div({
  minWidth: 0,
  border: "1px solid " + color.line,
  borderRadius: radius.lg,
  background: color.surface,
  padding: space.lg,
  boxShadow: shadow.panel,
});

export const Button = styled.button({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: space.sm,
  minHeight: layout.touchTarget,
  minWidth: 0,
  border: "1px solid transparent",
  borderRadius: radius.md,
  padding: "9px 14px",
  background: color.accent,
  color: color.surface,
  fontSize: font.body,
  fontWeight: 800,
  lineHeight: 1.35,
  textAlign: "center",
  cursor: "pointer",
  transition: "background-color 160ms ease, transform 160ms ease",
  ...focusRing,
  "&:hover:not(:disabled)": { background: color.accentHover },
  "&:active:not(:disabled)": { transform: "translateY(1px)" },
  "&:disabled": { cursor: "default", opacity: 0.62 },
  '&[data-variant="secondary"]': {
    color: color.ink,
    background: color.canvas,
    borderColor: color.line,
    "&:hover:not(:disabled)": { background: color.accentSoft },
  },
  '&[data-variant="text"]': {
    color: color.accent,
    background: "transparent",
    boxShadow: "none",
    borderColor: "transparent",
    paddingInline: space.sm,
    "&:hover:not(:disabled)": { background: color.accentSoft },
  },
  '&[aria-pressed="true"]': {
    color: color.accent,
    background: color.accentSoft,
    borderColor: color.accent,
  },
  "&[data-block]": { width: "100%", minHeight: 50 },
  [reducedMotion]: { transition: "none" },
});

export const Field = styled.input({
  width: "100%",
  minWidth: 0,
  minHeight: 50,
  border: "1px solid " + color.line,
  borderRadius: radius.md,
  padding: "10px 12px",
  background: color.canvas,
  color: color.ink,
  fontSize: font.control,
  lineHeight: 1.35,
  ...focusRing,
  "&::placeholder": { color: color.subtle },
  '&[aria-invalid="true"]': { borderColor: tone.low.ink },
});

export const Badge = styled.span({
  display: "inline-flex",
  alignItems: "center",
  width: "fit-content",
  borderRadius: radius.pill,
  padding: "4px 9px",
  background: tone.muted.surface,
  color: tone.muted.ink,
  fontSize: font.caption,
  fontWeight: 800,
  lineHeight: 1.4,
  '&[data-tone="low"]': { background: tone.low.surface, color: tone.low.ink },
  '&[data-tone="mid"]': { background: tone.mid.surface, color: tone.mid.ink },
  '&[data-tone="high"]': { background: tone.high.surface, color: tone.high.ink },
});

export const Status = styled.p({
  fontSize: font.body,
  lineHeight: 1.55,
  color: color.muted,
  '&[role="alert"]': { color: tone.low.ink },
});

export const iconWell = {
  display: "inline-grid",
  placeItems: "center",
  flexShrink: 0,
  width: 36,
  height: 36,
  borderRadius: radius.sm,
  background: color.accentSoft,
  color: color.accent,
};

export const sectionTitle = {
  color: color.ink,
  fontSize: font.title,
  fontWeight: 800,
  lineHeight: 1.22,
  letterSpacing: "-0.035em",
};

const rangeTrack = { height: 6, borderRadius: radius.pill, background: color.line };
const rangeThumb = {
  width: 20,
  height: 20,
  border: 0,
  borderRadius: radius.pill,
  background: color.accent,
};

export const Range = styled.input({
  appearance: "none",
  width: "100%",
  minHeight: layout.touchTarget,
  background: "transparent",
  ...focusRing,
  "&::-webkit-slider-runnable-track": rangeTrack,
  "&::-moz-range-track": rangeTrack,
  "&::-webkit-slider-thumb": { ...rangeThumb, appearance: "none", marginTop: -7 },
  "&::-moz-range-thumb": rangeThumb,
});
