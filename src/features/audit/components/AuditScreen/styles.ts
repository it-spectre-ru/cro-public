import { Progress as ReUIProgress } from "@/ui/reui";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { rgba } from "polished";
import { Button, Field, Panel, focusRing, iconWell, sectionTitle } from "@/ui";

const pulse = keyframes`
  50% {
    opacity: 0.48;
    transform: scale(0.8);
  }
`;

export const Page = styled.main`
  --gutter: 16px;
  --section: 40px;
  @media (min-width: 360px) {
    --gutter: 20px;
  }
  @media (min-width: 768px) {
    --gutter: 32px;
    --section: 56px;
  }
  @media (min-width: 1024px) {
    --gutter: 48px;
    --section: 72px;
  }
  width: min(calc(100% - 2 * var(--gutter)), ${(p) => p.theme.layout.maxWidth}px);
  min-height: 100svh;
  margin: auto;
  padding-bottom: var(--section);
  @media (max-width: 767px) {
    &[data-floating="true"] {
      padding-bottom: calc(120px + env(safe-area-inset-bottom, 0px));
    }
  }
`;

export const Brand = styled.header`
  height: 64px;
  display: flex;
  align-items: center;
  gap: 8px;
  letter-spacing: -0.055em;
  font-size: 24px;
  font-weight: 800;
  @media (min-width: 768px) {
    height: 72px;
    font-size: 26px;
  }
  nav {
    display: flex;
    gap: 2px;
    padding: 2px;
    background: #edf0f6;
    border-radius: 12px;
  }
  nav a {
    border-radius: 10px;
    text-decoration: none;
  }
  nav a[aria-current="page"] {
    color: ${(p) => p.theme.color.accent};
    background: white;
    box-shadow: 0 1px 4px #17234412;
  }
`;

export const Intro = styled.section`
  position: relative;
  isolation: isolate;
  text-align: center;
  padding-top: 40px;
  @media (min-width: 768px) {
    padding-top: 64px;
  }
`;

export const Headline = styled.h1`
  margin-inline: auto;
  font-size: clamp(34px, 9.25vw, 36px);
  font-weight: 800;
  line-height: 1.11;
  letter-spacing: -0.045em;
  text-wrap: balance;
  span {
    color: ${(p) => p.theme.color.accent};
  }
  @media (min-width: 410px) {
    max-width: 78vw;
  }
  @media (min-width: 768px) {
    max-width: min(65vw, 740px);
    font-size: clamp(44px, 5vw, 56px);
  }
`;

export const Lead = styled.p`
  margin: 12px auto 0;
  max-width: 560px;
  text-wrap: balance;
  font-size: 16px;
  line-height: 24px;
  color: ${(p) => p.theme.color.muted};
  @media (min-width: 768px) {
    font-size: 18px;
    line-height: 28px;
    margin-top: 16px;
  }
`;

export const ScanGraphic = styled.canvas`
  position: absolute;
  z-index: -1;
  pointer-events: none;
  width: clamp(112px, 30vw, 200px);
  aspect-ratio: 4 / 3;
  height: auto;
  right: calc(-1 * var(--gutter));
  top: 36px;
  transform: translateY(-50%);
  color: ${(p) => p.theme.color.accent};
  mask-image: radial-gradient(ellipse 30% 48% at 70% 50%, black 12%, transparent 100%);
  @media (min-width: 768px) {
    width: min(32vw, 444px);
    top: 110px;
  }
`;

export const Form = styled.form`
  margin: 24px auto 0;
  max-width: 640px;
  @media (min-width: 768px) {
    margin-top: 32px;
  }
  @media (min-width: 1024px) {
    max-width: 760px;
  }
`;
export const FormFields = styled.div`
  display: grid;
  gap: 12px;
  align-items: start;
  grid-template-columns: minmax(0, 1fr);
  [role="alert"] {
    color: ${(p) => p.theme.tone.low.ink};
  }
  @media (min-width: 768px) {
    grid-template-columns: minmax(0, 1fr) 240px;
    button {
      grid-column: 2;
      grid-row: 1;
    }
    [role="alert"] {
      grid-column: 1/-1;
    }
  }
`;
export const FieldLabel = styled.label`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
`;
export const InputWrap = styled.div`
  position: relative;
  & > svg {
    position: absolute;
    pointer-events: none;
    top: 50%;
    left: 18px;
    transform: translateY(-50%);
    color: ${(p) => p.theme.color.subtle};
  }
`;
export const UrlField = styled(Field)`
  padding-left: 50px;
  background: white;
  box-shadow: 0 3px 8px #17234408;
  height: 56px;
  @media (min-width: 768px) {
    height: 60px;
    font-size: 17px;
  }
`;

export const Submit = styled(Button)`
  min-height: 56px;
  width: 100%;
  box-shadow: ${(p) => p.theme.shadow.button};
  @media (min-width: 768px) {
    min-height: 60px;
  }
`;
export const SubmitNote = styled.div`
  grid-column: 1/-1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0 20px;
  flex-wrap: wrap;
  font-size: 13px;
  line-height: 20px;
  color: ${(p) => p.theme.color.muted};
  span,
  a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  a {
    min-height: 44px;
    font-weight: 650;
    color: ${(p) => p.theme.color.accent};
  }
  a:hover {
    text-decoration: underline;
  }
`;

export const Examples = styled.section`
  margin-top: var(--section);
  h2 {
    ${sectionTitle}
  }
  p {
    margin: 8px 0 24px;
    color: ${(p) => p.theme.color.muted};
  }
  > a {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    gap: 8px;
    margin: 24px auto 0;
    color: ${(p) => p.theme.color.accent};
    font-weight: 700;
    width: fit-content;
  }
`;

export const ExampleGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  @media (min-width: 900px) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
  }
  @media (max-width: 359px) {
    grid-template-columns: 1fr;
  }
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
  transition:
    box-shadow 180ms ease-out,
    transform 180ms ease-out;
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
    &,
    &:hover,
    &:active {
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
  @media (max-width: 480px) {
    padding-inline: 10px;
    gap: ${({ theme }) => theme.space.sm}px;
  }
`;

export const ExampleIcon = styled.span`
  ${iconWell};
  width: 32px;
  height: 32px;
  overflow: hidden;
  &::before,
  & > svg {
    grid-area: 1 / 1;
    transition:
      transform 230ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 150ms ease-out;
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

export const ProgressTrack = styled(ReUIProgress)`
  height: 8px;
  border-radius: ${({ theme }) => theme.radius.pill}px;
  background: ${({ theme }) => theme.color.accentSoft};
  & [data-slot="progress-indicator"] {
    border-radius: inherit;
    background: ${({ theme }) => theme.color.accent};
  }
`;

export const Message = styled(Panel)`
  max-width: 760px;
  margin-inline: auto;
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
