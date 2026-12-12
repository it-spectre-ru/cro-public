import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { mix, rgba } from "polished";
import { Button, Field, Panel, focusRing, iconWell } from "@/ui";

const pulse = keyframes`
  50% {
    opacity: 0.48;
    transform: scale(0.8);
  }
`;

export const Page = styled.main`
  width: 100%;
  max-width: ${({ theme }) => theme.layout.maxWidth}px;
  min-height: 100svh;
  margin-inline: auto;
  padding: 20px ${({ theme }) => theme.layout.gutter}px 36px;
  color: ${({ theme }) => theme.color.ink};
  &[data-floating="true"] {
    padding-bottom: calc(110px + env(safe-area-inset-bottom, 0px));
  }
  @media (min-width: 560px) {
    padding-top: 32px;
  }
`;

export const Brand = styled.header`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.md}px;
  letter-spacing: -0.025em;
  font-size: ${({ theme }) => theme.font.control}px;
  font-weight: 800;
  margin-bottom: 18px;
`;

export const BrandMark = styled.span`
  ${iconWell};
  width: 40px;
  height: 40px;
  border-radius: ${({ theme }) => theme.radius.md}px;
  color: ${({ theme }) => theme.color.surface};
  background: ${({ theme }) => theme.color.accent};
  box-shadow: ${({ theme }) => theme.shadow.button};
`;

export const Intro = styled.section`
  position: relative;
  isolation: isolate;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radius.xl}px;
  padding: 26px clamp(19px, 5vw, 29px) 25px;
  background: ${({ theme }) => theme.color.night};
  color: ${({ theme }) => theme.color.onNight};
  box-shadow: ${({ theme }) => theme.shadow.panel};
`;

export const Headline = styled.h1`
  max-width: 11em;
  font-size: clamp(32px, 8.6vw, 43px);
  font-weight: 800;
  line-height: 1.03;
  letter-spacing: -0.05em;
  text-wrap: balance;
`;

export const Lead = styled.p`
  max-width: min(31ch, 84%);
  margin-top: ${({ theme }) => theme.space.md}px;
  color: ${({ theme }) => theme.color.nightMuted};
  font-size: ${({ theme }) => theme.font.body}px;
  line-height: 1.58;
`;

export const ScanGraphic = styled.canvas`
  position: absolute;
  z-index: -1;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  color: ${({ theme }) => theme.color.signal};
  mask-image: linear-gradient(105deg, transparent 16%, #0002 50%, #000 79%);
  @media (max-width: 430px) {
    mask-image: linear-gradient(115deg, transparent 28%, #0002 60%, #000 84%);
  }
`;

export const Form = styled.form`
  margin-top: ${({ theme }) => theme.space.xl}px;
`;
export const FormFields = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.space.sm}px;
`;
export const FieldLabel = styled.label`
  font-size: ${({ theme }) => theme.font.body}px;
  font-weight: 800;
`;
export const InputWrap = styled.div`
  position: relative;
  & > svg {
    position: absolute;
    pointer-events: none;
    top: 50%;
    left: 13px;
    transform: translateY(-50%);
    color: ${({ theme }) => theme.color.subtle};
  }
`;
export const UrlField = styled(Field)`
  padding-left: 41px;
  background: ${({ theme }) => theme.color.surface};
  border-color: ${({ theme }) => mix(0.35, theme.color.subtle, theme.color.line)};
`;

export const Submit = styled(Button)`
  margin-top: ${({ theme }) => theme.space.xs}px;
  min-height: 50px;
  width: 100%;
  & > svg {
    flex-shrink: 0;
  }
`;

export const Examples = styled.section`
  margin-top: ${({ theme }) => theme.space.xl}px;
  & > h2 {
    font-size: ${({ theme }) => theme.font.body}px;
    font-weight: 800;
    margin-bottom: ${({ theme }) => theme.space.sm}px;
  }
`;

export const ExampleGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.space.sm}px;
`;

export const ExampleButton = styled.button`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  min-width: 0;
  min-height: 72px;
  gap: ${({ theme }) => theme.space.md}px;
  border: 1px solid ${({ theme }) => theme.color.line};
  border-radius: ${({ theme }) => theme.radius.md}px;
  padding: 10px ${({ theme }) => theme.space.md}px;
  text-align: left;
  color: ${({ theme }) => theme.color.ink};
  background: ${({ theme }) => theme.color.surface};
  ${focusRing};
  transition: box-shadow 180ms ease-out, transform 180ms ease-out;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      box-shadow: 0 5px 14px ${({ theme }) => rgba(theme.color.ink, 0.08)};
      transform: translateY(-1px);
    }
    &:hover [data-tone]::before {
      transform: scale(1);
    }
    &:hover svg:first-child {
      opacity: 0;
      transform: translate(-12px, -12px);
    }
    &:hover svg:last-child {
      opacity: 1;
      transform: translate(0, 0);
    }
  }
  &:active {
    transform: scale(0.985);
    transition-duration: 90ms;
  }
  @media (prefers-reduced-motion: reduce) {
    &, &:hover, &:active {
      transform: none;
      transition: none;
    }
  }
  & > span {
    overflow-wrap: break-word;
  }
  & strong {
    display: block;
    font-size: 13px;
    font-weight: 800;
    line-height: 1.35;
  }
  & small {
    display: block;
    margin-top: 2px;
    color: ${({ theme }) => theme.color.muted};
    font-size: ${({ theme }) => theme.font.caption}px;
    line-height: 1.4;
  }
  @media (max-width: 360px) {
    gap: ${({ theme }) => theme.space.sm}px;
  }
`;

export const ExampleIcon = styled.span`
  ${iconWell};
  width: 32px;
  height: 32px;
  overflow: hidden;
  &::before, & > svg {
    grid-area: 1 / 1;
    transition: transform 230ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms ease-out;
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }
  &::before {
    content: "";
    width: 100%;
    height: 100%;
    background: currentColor;
    transform: scale(0);
    transform-origin: bottom right;
    border-radius: inherit;
  }
  & > svg:last-child {
    color: ${({ theme }) => theme.color.surface};
    opacity: 0;
    transform: translate(12px, 12px);
  }
  @media (max-width: 360px) {
    width: 28px;
    height: 28px;
  }
  &[data-tone="high"] {
    color: ${({ theme }) => theme.tone.high.ink};
    background: ${({ theme }) => theme.tone.high.surface};
  }
  &[data-tone="mid"] {
    color: ${({ theme }) => theme.tone.mid.ink};
    background: ${({ theme }) => theme.tone.mid.surface};
  }
  &[data-tone="violet"] {
    color: ${({ theme }) => theme.tone.violet.ink};
    background: ${({ theme }) => theme.tone.violet.surface};
  }
`;

export const Progress = styled(Panel)`
  display: grid;
  gap: ${({ theme }) => theme.space.md}px;
`;
export const ProgressHeading = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.sm}px;
  font-size: ${({ theme }) => theme.font.body}px;
  line-height: 1.45;
  font-weight: 700;
  & strong {
    margin-left: auto;
    color: ${({ theme }) => theme.color.accent};
    font-variant-numeric: tabular-nums;
  }
  &::before {
    content: "";
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    background: ${({ theme }) => theme.color.accent};
    border-radius: ${({ theme }) => theme.radius.pill}px;
    animation: ${pulse} 1.2s ease-in-out infinite;
    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }
`;

export const ProgressTrack = styled.div`
  height: 8px;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radius.pill}px;
  background: ${({ theme }) => theme.color.accentSoft};
  & > span {
    display: block;
    height: 100%;
    border-radius: ${({ theme }) => theme.radius.pill}px;
    background: ${({ theme }) => theme.color.accent};
    transition: width 180ms ease-out;
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }
`;

export const Message = styled(Panel)`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.space.sm}px;
  margin-top: ${({ theme }) => theme.space.md}px;
  color: ${({ theme }) => theme.color.muted};
  font-size: ${({ theme }) => theme.font.body}px;
  line-height: 1.55;
  &[role="alert"] {
    color: ${({ theme }) => theme.tone.low.ink};
    background: ${({ theme }) => theme.tone.low.surface};
  }
  & > svg {
    flex-shrink: 0;
    margin-top: 2px;
  }
`;

export const ScreenFooter = styled.footer`
  margin-top: ${({ theme }) => theme.space.xl}px;
  padding-top: ${({ theme }) => theme.space.md}px;
  border-top: 1px solid ${({ theme }) => theme.color.line};
  color: ${({ theme }) => theme.color.muted};
  font-size: ${({ theme }) => theme.font.caption}px;
  line-height: 1.55;
`;
