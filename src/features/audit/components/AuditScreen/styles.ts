import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { mix, rgba } from "polished";
import {
  Button,
  Field,
  Panel,
  color,
  focusRing,
  font,
  iconWell,
  layout,
  radius,
  reducedMotion,
  shadow,
  space,
  tone,
} from "@/ui";

const pulse = keyframes({
  "50%": { opacity: 0.48, transform: "scale(0.8)" },
});

export const Page = styled.main({
  width: "100%",
  maxWidth: layout.maxWidth,
  minHeight: "100svh",
  marginInline: "auto",
  padding: "20px " + layout.gutter + "px 36px",
  color: color.ink,
  '&[data-floating="true"]': {
    paddingBottom: "calc(110px + env(safe-area-inset-bottom, 0px))",
  },
  "@media (min-width: 560px)": { paddingTop: 32 },
});

export const Brand = styled.header({
  display: "flex",
  alignItems: "center",
  gap: space.md,
  letterSpacing: "-0.025em",
  fontSize: font.control,
  fontWeight: 800,
  marginBottom: 18,
});

export const BrandMark = styled.span({
  ...iconWell,
  width: 40,
  height: 40,
  borderRadius: radius.md,
  color: color.surface,
  background: color.accent,
  boxShadow: shadow.button,
});

export const Intro = styled.section({
  position: "relative",
  isolation: "isolate",
  overflow: "hidden",
  borderRadius: radius.xl,
  padding: "26px clamp(19px, 5vw, 29px) 25px",
  background: color.night,
  color: color.onNight,
  boxShadow: shadow.panel,
});

export const Headline = styled.h1({
  maxWidth: "11em",
  fontSize: "clamp(32px, 8.6vw, 43px)",
  fontWeight: 800,
  lineHeight: 1.03,
  letterSpacing: "-0.05em",
  textWrap: "balance",
});

export const Lead = styled.p({
  maxWidth: "31ch",
  marginTop: space.md,
  color: color.nightMuted,
  fontSize: font.body,
  lineHeight: 1.58,
});

export const ScanGraphic = styled.div({
  position: "absolute",
  zIndex: -1,
  inset: "0 0 0 auto",
  width: "48%",
  overflow: "hidden",
  pointerEvents: "none",
  backgroundImage:
    "linear-gradient(to right, " +
    rgba(color.nightMuted, 0.14) +
    " 1px, transparent 1px), " +
    "linear-gradient(to bottom, " +
    rgba(color.nightMuted, 0.14) +
    " 1px, transparent 1px)",
  backgroundSize: "21px 21px",
  maskImage: "linear-gradient(115deg, transparent 20%, #000 84%)",
  "&::before, &::after": {
    content: '""',
    position: "absolute",
    inset: "auto -34px 14px auto",
    width: 155,
    aspectRatio: "1",
    border: "1px solid " + rgba(color.signal, 0.5),
    borderRadius: "50%",
  },
  "&::after": {
    inset: "auto -14px 34px auto",
    width: 115,
    background: rgba(color.signal, 0.055),
    boxShadow: "0 0 26px " + rgba(color.signal, 0.1),
  },
});

export const Form = styled.form({ marginTop: space.xl });
export const FormFields = styled.div({ display: "grid", gap: space.sm });
export const FieldLabel = styled.label({ fontSize: font.body, fontWeight: 800 });
export const InputWrap = styled.div({
  position: "relative",
  "& > svg": {
    position: "absolute",
    pointerEvents: "none",
    top: "50%",
    left: 13,
    transform: "translateY(-50%)",
    color: color.subtle,
  },
});
export const UrlField = styled(Field)({
  paddingLeft: 41,
  background: color.surface,
  borderColor: mix(0.35, color.subtle, color.line),
});

export const Submit = styled(Button)({
  marginTop: space.xs,
  minHeight: 50,
  width: "100%",
  "& > svg": { flexShrink: 0 },
});

export const Examples = styled.section({
  marginTop: space.xl,
  "& > h2": {
    fontSize: font.body,
    fontWeight: 800,
    marginBottom: space.sm,
  },
});

export const ExampleGrid = styled.div({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: space.sm,
});

export const ExampleButton = styled.button({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  alignItems: "center",
  minWidth: 0,
  minHeight: 72,
  gap: space.md,
  border: "1px solid " + color.line,
  borderRadius: radius.md,
  padding: "10px " + space.md + "px",
  textAlign: "left",
  color: color.ink,
  background: color.surface,
  ...focusRing,
  "&:hover": { borderColor: color.focus },
  "& > span": { overflowWrap: "break-word" },
  "& strong": { display: "block", fontSize: 13, fontWeight: 800, lineHeight: 1.35 },
  "& small": {
    display: "block",
    marginTop: 2,
    color: color.muted,
    fontSize: font.caption,
    lineHeight: 1.4,
  },
  "@media (max-width: 360px)": { gap: space.sm },
});

export const ExampleIcon = styled.span({
  ...iconWell,
  width: 32,
  height: 32,
  "@media (max-width: 360px)": { width: 28, height: 28 },
  '&[data-tone="high"]': { color: tone.high.ink, background: tone.high.surface },
  '&[data-tone="mid"]': { color: tone.mid.ink, background: tone.mid.surface },
  '&[data-tone="violet"]': { color: "#5b4797", background: "#f0ebff" },
});

export const Progress = styled(Panel)({ display: "grid", gap: space.md });
export const ProgressHeading = styled.div({
  display: "flex",
  alignItems: "center",
  gap: space.sm,
  fontSize: font.body,
  lineHeight: 1.45,
  fontWeight: 700,
  "& strong": { marginLeft: "auto", color: color.accent, fontVariantNumeric: "tabular-nums" },
  "&::before": {
    content: '""',
    flexShrink: 0,
    width: 8,
    height: 8,
    background: color.accent,
    borderRadius: radius.pill,
    animation: pulse + " 1.2s ease-in-out infinite",
    [reducedMotion]: { animation: "none" },
  },
});

export const ProgressTrack = styled.div({
  height: 8,
  overflow: "hidden",
  borderRadius: radius.pill,
  background: color.accentSoft,
  "& > span": {
    display: "block",
    height: "100%",
    borderRadius: radius.pill,
    background: color.accent,
    transition: "width 180ms ease-out",
    [reducedMotion]: { transition: "none" },
  },
});

export const Message = styled(Panel)({
  display: "flex",
  alignItems: "flex-start",
  gap: space.sm,
  marginTop: space.md,
  color: color.muted,
  fontSize: font.body,
  lineHeight: 1.55,
  '&[role="alert"]': { color: tone.low.ink, background: tone.low.surface },
  "& > svg": { flexShrink: 0, marginTop: 2 },
});

export const ScreenFooter = styled.footer({
  marginTop: space.xl,
  paddingTop: space.md,
  borderTop: "1px solid " + color.line,
  color: color.muted,
  fontSize: font.caption,
  lineHeight: 1.55,
});
