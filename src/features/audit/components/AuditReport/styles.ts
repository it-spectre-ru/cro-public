import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { Badge, Button, ButtonLink, Field, Panel, iconWell, sectionTitle } from "@/ui";

const enter = keyframes`from {opacity:0; transform:translateY(8px)}`;
const expand = keyframes`from {height:0;} to {height:var(--radix-accordion-content-height);}`;
const grow = keyframes`from {transform:translateX(-100%)}`;

export const ReportSection = styled.section`
  max-width: 1040px;
  margin: 16px auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  > * {
    min-width: 0;
  }
  h1 {
    font-size: clamp(28px, 4vw, 36px);
    line-height: 1.22;
    letter-spacing: -0.035em;
    font-weight: 750;
    overflow-wrap: anywhere;
  }
  @media screen and (prefers-reduced-motion: no-preference) {
    > section,
    > h1 {
      animation: ${enter} 280ms ease-out backwards;
    }
    > section:nth-of-type(2) {
      animation-delay: 80ms;
    }
    > section:nth-of-type(n + 3) {
      animation-delay: 160ms;
    }
  }
  &:focus {
    outline: none;
  }
`;

export const Toolbar = styled.div`
  flex-wrap: wrap;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space.md}px;
  & > span {
    text-align: right;
    overflow-wrap: anywhere;
  }
`;

export const Summary = styled(Panel.withComponent("section"))`
  display: grid;
  gap: 24px;
  align-items: center;
  @media (min-width: 768px) {
    grid-template-columns: 2fr 3fr;
    padding: 32px;
    gap: 40px;
  }
`;
export const SummaryBody = styled.div`
  h2 {
    font-size: 14px;
    font-weight: 650;
    color: ${(p) => p.theme.color.muted};
  }
  p {
    margin-top: 8px;
    line-height: 1.55;
    font-size: clamp(16px, 2vw, 18px);
    overflow-wrap: anywhere;
    max-width: 65ch;
  }
`;
export const Metrics = styled.dl`
  dt {
    font-size: 14px;
    font-weight: 650;
    color: ${(p) => p.theme.color.muted};
  }
  dd {
    font-size: clamp(44px, 6vw, 56px);
    font-weight: 800;
    letter-spacing: -0.045em;
    line-height: 1.1;
    margin: 8px 0 16px;
    font-variant-numeric: tabular-nums;
  }
  small {
    font-size: 20px;
    letter-spacing: normal;
    color: ${(p) => p.theme.color.muted};
    font-weight: 500;
  }
  [data-slot="progress"] {
    height: 8px;
    border-radius: 8px;
    background: ${(p) => p.theme.color.accentSoft};
  }
  [data-slot="progress-indicator"] {
    background: ${(p) => p.theme.color.accent};
    border-radius: 8px;
  }
  @media (prefers-reduced-motion: no-preference) {
    [data-slot="progress-indicator"] {
      animation: ${grow} 450ms ease-out;
    }
  }
`;

export const SectionTitle = styled.h2`
  ${sectionTitle};
`;
export const Group = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  margin-top: 16px;
`;
export const Diagnosis = styled.div`
  display: grid;
  gap: 24px;
  align-items: start;
  grid-template-columns: minmax(0, 1fr);
  img {
    width: 100%;
    border-radius: 16px;
    box-shadow: ${(p) => p.theme.shadow.panel};
  }
  @media (min-width: 900px) {
    &[data-preview="true"] {
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    }
  }
`;
export const ZoneList = styled(Panel)`
  padding-block: 4px;
  [data-slot="accordion-item"] + [data-slot="accordion-item"] {
    border-top: 1px solid ${(p) => p.theme.color.line};
  }
  button {
    display: flex;
    gap: 10px;
    width: 100%;
    align-items: center;
    text-align: left;
    min-height: 64px;
    padding: 12px 0;
    font-size: 16px;
    font-weight: 700;
  }
  button > span:first-child {
    margin-right: auto;
    overflow-wrap: anywhere;
  }
  button > span:nth-child(2) {
    max-width: 45%;
    overflow-wrap: anywhere;
    flex-shrink: 1;
  }
  button svg {
    flex: none;
    color: ${(p) => p.theme.color.muted};
  }
  button[data-state="open"] svg {
    transform: rotate(180deg);
  }
  [data-slot="accordion-content"] {
    overflow: hidden;
  }
  @media (prefers-reduced-motion: no-preference) {
    button svg {
      transition: transform 200ms;
    }
    [data-slot="accordion-content"][data-state="open"] {
      animation: ${expand} 200ms ease-out;
    }
    [data-slot="accordion-content"][data-state="closed"] {
      animation: ${expand} 200ms ease-in reverse;
    }
  }
  p {
    color: ${(p) => p.theme.color.muted};
    line-height: 1.55;
    font-size: 15px;
    max-width: 65ch;
    padding-bottom: 20px;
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
  padding: clamp(16px, 3vw, 32px);
  grid-template-columns: minmax(0, 1fr);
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
  scroll-margin-top: 24px;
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

export const DownloadButton = ButtonLink;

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
  max-width: 760px;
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
  @media (min-width: 768px) {
    position: static;
    width: auto;
    padding: 0;
    margin: 0;
    box-shadow: none;
    border: none;
    background: transparent;
    backdrop-filter: none;
    gap: 16px;
    & > div > strong {
      font-size: 16px;
    }
  }
  @media (max-width: 359px) {
    width: calc(100% - 24px);
    & > div > strong {
      font-size: 17px;
    }
    button,
    a {
      font-size: 14px;
      padding-inline: 8px;
    }
  }
  @media print {
    display: none;
  }
`;

export const Category = styled(Badge)`
  @media (min-width: 768px) {
    margin-right: auto;
    max-width: 38%;
  }
  max-width: 66%;
`;
