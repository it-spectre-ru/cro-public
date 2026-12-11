import styled from "@emotion/styled";
import { rgba } from "polished";
import {
  Badge,
  Button,
  Field,
  Panel,
  color,
  font,
  iconWell,
  layout,
  radius,
  sectionTitle,
  shadow,
  space,
  tone,
} from "@/ui";

export const ReportSection = styled.section({
  display: "grid",
  gap: space.lg,
  "&:focus": { outline: "none" },
});

export const Toolbar = styled.div({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: space.md,
  "& > span": { textAlign: "right", overflowWrap: "anywhere" },
});

export const Summary = styled.section({
  overflow: "hidden",
  borderRadius: radius.xl,
  background: color.night,
  boxShadow: shadow.panel,
  color: color.onNight,
  "& > img": {
    width: "100%",
    height: "clamp(112px, 42vw, 190px)",
    objectFit: "cover",
    objectPosition: "top",
    borderBottom: "1px solid " + rgba(color.nightMuted, 0.3),
  },
});

export const SummaryBody = styled.div({
  display: "grid",
  gap: space.md,
  padding: "20px clamp(16px, 5vw, 24px)",
  "& > h1": {
    fontSize: font.control,
    lineHeight: 1.4,
    fontWeight: 800,
    overflowWrap: "anywhere",
  },
  "& > p": { fontSize: font.body, lineHeight: 1.55, color: color.nightMuted },
});

export const Metrics = styled.dl({
  display: "grid",
  gap: space.sm,
  gridTemplateColumns: "repeat(auto-fit, minmax(84px, 1fr))",
  "& > div": {
    minWidth: 0,
    padding: "10px 9px",
    background: color.nightRaised,
    borderRadius: radius.md,
  },
  "& dt": { color: color.nightMuted, fontSize: font.caption, overflowWrap: "anywhere" },
  "& dd": {
    marginTop: space.xs,
    fontSize: "clamp(14px, 3.8vw, 20px)",
    fontWeight: 800,
    fontVariantNumeric: "tabular-nums",
    overflowWrap: "anywhere",
  },
  '& [data-band="low"]': { color: tone.low.onNight },
  '& [data-band="medium"]': { color: tone.mid.onNight },
  '& [data-band="high"]': { color: tone.high.onNight },
});

export const SectionTitle = styled.h2(sectionTitle);
export const Group = styled.section({ display: "grid", gap: space.sm });
export const ZoneList = styled(Panel)({ paddingBlock: 0 });
export const Zone = styled.article({
  display: "grid",
  gap: space.xs,
  paddingBlock: space.md,
  "& + article": { borderTop: "1px solid " + color.line },
  "& p": { color: color.muted, fontSize: font.body, lineHeight: 1.55 },
});

export const Row = styled.div({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: space.sm,
  "& > h3": { fontSize: font.body, fontWeight: 800 },
});

export const TrafficPanel = styled(Panel)({
  display: "grid",
  gap: space.lg,
  padding: "16px clamp(12px, 4vw, 20px) 20px",
});
export const TrafficTitle = styled.div({
  display: "flex",
  alignItems: "center",
  gap: space.md,
});
export const TrafficIcon = styled.span(iconWell);
export const TrafficControls = styled.div({
  display: "grid",
  gap: space.sm,
  "& label": { fontSize: font.body, fontWeight: 800 },
});
export const VisitField = styled(Field)({ fontWeight: 800, fontVariantNumeric: "tabular-nums" });
export const Options = styled.div({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: space.xs,
});
export const OptionButton = styled(Button)({
  fontSize: font.caption,
  paddingInline: 9,
  fontVariantNumeric: "tabular-nums",
});

export const Loss = styled.div({
  display: "grid",
  gap: space.xs,
  borderRadius: radius.md,
  background: tone.low.surface,
  color: tone.low.ink,
  padding: space.md,
  "& > p": { fontSize: font.caption, lineHeight: 1.55 },
  "& > strong": { fontSize: font.control, lineHeight: 1.45, fontVariantNumeric: "tabular-nums" },
});

export const ProPlan = styled.div({
  display: "grid",
  gap: space.md,
  "& > h3": { fontSize: font.control, fontWeight: 800 },
});
export const FeatureList = styled.ul({
  display: "grid",
  gap: space.sm,
  color: color.muted,
  fontSize: font.body,
  lineHeight: 1.5,
  "& > li": { display: "flex", gap: space.sm },
  "& svg": { flexShrink: 0, marginTop: 2, color: color.accent },
});

export const PaymentPanel = styled.div({
  display: "grid",
  gap: space.sm,
  padding: space.md,
  border: "1px solid " + color.line,
  borderRadius: radius.md,
  background: color.canvas,
});
export const TransferDetails = styled.div({
  display: "grid",
  gap: space.sm,
  "& > div": {
    display: "grid",
    gap: space.xs,
    padding: space.sm,
    borderRadius: radius.sm,
    background: color.surface,
  },
  "& p": { fontSize: font.caption, color: color.muted },
  "& code": {
    minWidth: 0,
    overflowWrap: "anywhere",
    fontFamily: font.mono,
    fontSize: font.caption,
  },
});

export const PayHint = styled.p({
  color: color.muted,
  fontSize: font.caption,
  lineHeight: 1.55,
  textAlign: "center",
});

export const ProActions = styled.div({
  display: "grid",
  gap: space.sm,
  "@media print": { display: "none" },
});
export const ProItem = styled.div({
  display: "grid",
  gap: space.xs,
  padding: space.md,
  borderRadius: radius.md,
  background: color.canvas,
  fontSize: font.body,
  lineHeight: 1.55,
  "& h4": { fontWeight: 800, color: color.ink },
  "& p": { color: color.muted },
  "& strong": { color: color.accent, fontWeight: 800 },
  "& ul": { listStyle: "disc", paddingLeft: space.lg },
});

export const BottomBar = styled.div({
  position: "fixed",
  zIndex: 5,
  inset: "auto 0 calc(10px + env(safe-area-inset-bottom, 0px))",
  display: "grid",
  gap: space.sm,
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "center",
  marginInline: "auto",
  width: "calc(100% - " + layout.gutter * 2 + "px)",
  maxWidth: layout.maxWidth - layout.gutter * 2,
  padding: "10px 12px",
  borderRadius: radius.lg,
  border: "1px solid " + color.line,
  background: color.glass,
  boxShadow: shadow.floating,
  backdropFilter: "blur(14px)",
  "& > div": { minWidth: 0, fontSize: font.caption, fontWeight: 700, color: color.muted },
  "& > div > strong": {
    display: "block",
    color: color.ink,
    fontSize: 24,
    lineHeight: 1.1,
    fontWeight: 800,
  },
  "@media print": { display: "none" },
});

export const Category = styled(Badge)({ maxWidth: "66%" });
