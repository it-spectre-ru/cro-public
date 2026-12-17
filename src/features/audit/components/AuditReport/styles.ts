import styled from "@emotion/styled";
import { rgba } from "polished";
import { Badge, Button, Field, Panel, iconWell, sectionTitle } from "@/ui";

export const ReportSection = styled.section`
  display: grid;
  gap: ${({ theme }) => theme.space.lg}px;
  &:focus {
    outline: none;
  }
`;

export const Toolbar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space.md}px;
  & > span {
    text-align: right;
    overflow-wrap: anywhere;
  }
`;

export const Summary = styled.section`
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radius.xl}px;
  background: ${({ theme }) => theme.color.night};
  box-shadow: ${({ theme }) => theme.shadow.panel};
  color: ${({ theme }) => theme.color.onNight};
  & > img {
    width: 100%;
    height: clamp(112px, 42vw, 190px);
    object-fit: cover;
    object-position: top;
    border-bottom: 1px solid ${({ theme }) => rgba(theme.color.nightMuted, 0.3)};
  }
`;

export const SummaryBody = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.space.md}px;
  padding: 20px clamp(16px, 5vw, 24px);
  & > h1 {
    font-size: ${({ theme }) => theme.font.control}px;
    line-height: 1.4;
    font-weight: 800;
    overflow-wrap: anywhere;
  }
  & > p {
    font-size: ${({ theme }) => theme.font.body}px;
    line-height: 1.55;
    color: ${({ theme }) => theme.color.nightMuted};
  }
`;

export const Metrics = styled.dl`
  display: grid;
  gap: ${({ theme }) => theme.space.sm}px;
  grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
  & > div {
    min-width: 0;
    padding: 10px 9px;
    background: ${({ theme }) => theme.color.nightRaised};
    border-radius: ${({ theme }) => theme.radius.md}px;
  }
  & dt {
    color: ${({ theme }) => theme.color.nightMuted};
    font-size: ${({ theme }) => theme.font.caption}px;
    overflow-wrap: anywhere;
  }
  & dd {
    margin-top: ${({ theme }) => theme.space.xs}px;
    font-size: clamp(14px, 3.8vw, 20px);
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  & [data-band="low"] {
    color: ${({ theme }) => theme.tone.low.onNight};
  }
  & [data-band="medium"] {
    color: ${({ theme }) => theme.tone.mid.onNight};
  }
  & [data-band="high"] {
    color: ${({ theme }) => theme.tone.high.onNight};
  }
`;

export const SectionTitle = styled.h2`
  ${sectionTitle};
`;
export const Group = styled.section`
  display: grid;
  gap: ${({ theme }) => theme.space.sm}px;
`;
export const ZoneList = styled(Panel)`
  padding-block: 0;
`;
export const Zone = styled.article`
  display: grid;
  gap: ${({ theme }) => theme.space.xs}px;
  padding-block: ${({ theme }) => theme.space.md}px;
  & + article {
    border-top: 1px solid ${({ theme }) => theme.color.line};
  }
  & p {
    color: ${({ theme }) => theme.color.muted};
    font-size: ${({ theme }) => theme.font.body}px;
    line-height: 1.55;
  }
`;

export const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space.sm}px;
  & > h3 {
    font-size: ${({ theme }) => theme.font.body}px;
    font-weight: 800;
  }
`;

export const TrafficPanel = styled(Panel)`
  display: grid;
  gap: ${({ theme }) => theme.space.lg}px;
  padding: 16px clamp(12px, 4vw, 20px) 20px;
`;
export const TrafficTitle = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.md}px;
`;
export const TrafficIcon = styled.span`
  ${iconWell};
`;
export const TrafficControls = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.space.sm}px;
  & label {
    font-size: ${({ theme }) => theme.font.body}px;
    font-weight: 800;
  }
`;
export const VisitField = styled(Field)`
  font-weight: 800;
  font-variant-numeric: tabular-nums;
`;
export const Options = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.space.xs}px;
`;
export const OptionButton = styled(Button)`
  font-size: ${({ theme }) => theme.font.caption}px;
  padding-inline: 9px;
  font-variant-numeric: tabular-nums;
`;

export const Loss = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.space.xs}px;
  border-radius: ${({ theme }) => theme.radius.md}px;
  background: ${({ theme }) => theme.tone.low.surface};
  color: ${({ theme }) => theme.tone.low.ink};
  padding: ${({ theme }) => theme.space.md}px;
  & > p {
    font-size: ${({ theme }) => theme.font.caption}px;
    line-height: 1.55;
  }
  & > strong {
    font-size: ${({ theme }) => theme.font.control}px;
    line-height: 1.45;
    font-variant-numeric: tabular-nums;
  }
`;

export const ProPlan = styled.div`
  min-width: 0;
  grid-template-columns: minmax(0, 1fr);
  display: grid;
  gap: ${({ theme }) => theme.space.md}px;
  & > h3 {
    font-size: ${({ theme }) => theme.font.control}px;
    font-weight: 800;
  }
`;
export const FeatureList = styled.ul`
  display: grid;
  gap: ${({ theme }) => theme.space.sm}px;
  color: ${({ theme }) => theme.color.muted};
  font-size: ${({ theme }) => theme.font.body}px;
  line-height: 1.5;
  & > li {
    display: flex;
    gap: ${({ theme }) => theme.space.sm}px;
  }
  & svg {
    flex-shrink: 0;
    margin-top: 2px;
    color: ${({ theme }) => theme.color.accent};
  }
`;

export const PaymentPanel = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.space.sm}px;
  padding: ${({ theme }) => theme.space.md}px;
  border: 1px solid ${({ theme }) => theme.color.line};
  border-radius: ${({ theme }) => theme.radius.md}px;
  background: ${({ theme }) => theme.color.canvas};
`;
export const TransferDetails = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.space.sm}px;
  & > div {
    display: grid;
    gap: ${({ theme }) => theme.space.xs}px;
    padding: ${({ theme }) => theme.space.sm}px;
    border-radius: ${({ theme }) => theme.radius.sm}px;
    background: ${({ theme }) => theme.color.surface};
  }
  & p {
    font-size: ${({ theme }) => theme.font.caption}px;
    color: ${({ theme }) => theme.color.muted};
  }
  & code {
    min-width: 0;
    overflow-wrap: anywhere;
    font-family: ${({ theme }) => theme.font.mono};
    font-size: ${({ theme }) => theme.font.caption}px;
  }
`;

export const PayHint = styled.p`
  color: ${({ theme }) => theme.color.muted};
  font-size: ${({ theme }) => theme.font.caption}px;
  line-height: 1.55;
  text-align: center;
`;

export const ProActions = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.space.sm}px;
  @media print {
    display: none;
  }
`;

export const DownloadButton = Button.withComponent("a");

export const ProItem = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.space.xs}px;
  padding: ${({ theme }) => theme.space.md}px;
  border-radius: ${({ theme }) => theme.radius.md}px;
  background: ${({ theme }) => theme.color.canvas};
  font-size: ${({ theme }) => theme.font.body}px;
  line-height: 1.55;
  & h4 {
    font-weight: 800;
    color: ${({ theme }) => theme.color.ink};
  }
  & p {
    color: ${({ theme }) => theme.color.muted};
  }
  & strong {
    color: ${({ theme }) => theme.color.accent};
    font-weight: 800;
  }
  & ul {
    list-style: disc;
    padding-left: ${({ theme }) => theme.space.lg}px;
  }
`;

export const BottomBar = styled.div`
  position: fixed;
  z-index: 5;
  inset: auto 0 calc(10px + env(safe-area-inset-bottom, 0px));
  display: grid;
  gap: ${({ theme }) => theme.space.sm}px;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  margin-inline: auto;
  width: calc(100% - ${({ theme }) => theme.layout.gutter * 2}px);
  max-width: ${({ theme }) => theme.layout.maxWidth - theme.layout.gutter * 2}px;
  padding: 10px 12px;
  border-radius: ${({ theme }) => theme.radius.lg}px;
  border: 1px solid ${({ theme }) => theme.color.line};
  background: ${({ theme }) => theme.color.glass};
  box-shadow: ${({ theme }) => theme.shadow.floating};
  backdrop-filter: blur(14px);
  & > div {
    min-width: 0;
    font-size: ${({ theme }) => theme.font.caption}px;
    font-weight: 700;
    color: ${({ theme }) => theme.color.muted};
  }
  & > div > strong {
    display: block;
    color: ${({ theme }) => theme.color.ink};
    font-size: 24px;
    line-height: 1.1;
    font-weight: 800;
  }
  @media print {
    display: none;
  }
`;

export const Category = styled(Badge)`
  max-width: 66%;
`;
