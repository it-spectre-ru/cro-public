import * as ReUI from "./reui";
import styled from "@emotion/styled";
import { css, type Theme } from "@emotion/react";

export const focusRing = ({ theme }: { theme: Theme }) => css`
  &:focus-visible {
    outline: 2px solid ${theme.color.focus};
    outline-offset: 3px;
  }
`;

export const Panel = styled.div`
  min-width: 0;
  border: 0;
  border-radius: ${({ theme }) => theme.radius.lg}px;
  background: ${({ theme }) => theme.color.surface};
  padding: clamp(20px, 3vw, 24px);
  box-shadow: ${({ theme }) => theme.shadow.panel};
`;

export const Button = styled(ReUI.Button)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.space.sm}px;
  min-height: ${({ theme }) => theme.layout.touchTarget}px;
  min-width: 0;
  border: 1px solid transparent;
  border-radius: ${({ theme }) => theme.radius.md}px;
  padding: 9px 14px;
  background: ${({ theme }) => theme.color.accent};
  color: ${({ theme }) => theme.color.surface};
  font-size: 16px;
  font-weight: 700;
  line-height: 1.35;
  text-align: center;
  cursor: pointer;
  transition:
    background-color 120ms ease,
    transform 100ms ease;
  ${focusRing};
  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.color.accentHover};
  }
  &:active:not(:disabled) {
    transform: scale(0.98);
  }
  &:disabled {
    cursor: default;
    opacity: 0.62;
  }
  &[data-variant="secondary"] {
    color: ${({ theme }) => theme.color.ink};
    background: ${({ theme }) => theme.color.canvas};
    border-color: ${({ theme }) => theme.color.line};
    &:hover:not(:disabled) {
      background: ${({ theme }) => theme.color.accentSoft};
    }
  }
  &[data-variant="ghost"] {
    color: ${({ theme }) => theme.color.accent};
    background: transparent;
    box-shadow: none;
    border-color: transparent;
    padding-inline: ${({ theme }) => theme.space.sm}px;
    &:hover:not(:disabled) {
      background: ${({ theme }) => theme.color.accentSoft};
    }
  }
  &[aria-pressed="true"] {
    color: ${({ theme }) => theme.color.accent};
    background: ${({ theme }) => theme.color.accentSoft};
    border-color: ${({ theme }) => theme.color.accent};
  }
  &[data-block] {
    width: 100%;
    min-height: 50px;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
    &:active:not(:disabled) {
      transform: none;
    }
  }
`;

export const Field = styled(ReUI.Input)`
  width: 100%;
  min-width: 0;
  min-height: 50px;
  border: 1px solid ${({ theme }) => theme.color.line};
  border-radius: ${({ theme }) => theme.radius.md}px;
  padding: 10px 12px;
  background: ${({ theme }) => theme.color.canvas};
  color: ${({ theme }) => theme.color.ink};
  font-size: ${({ theme }) => theme.font.control}px;
  line-height: 1.35;
  ${focusRing};
  border-color: #d8dfeb;
  @media (prefers-reduced-motion: no-preference) {
    transition:
      border-color 150ms,
      box-shadow 150ms;
  }
  &:hover {
    border-color: #b6c2d9;
  }
  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.color.accent};
    box-shadow: 0 0 0 3px rgb(41 78 219 / 14%);
  }
  &::placeholder {
    color: ${({ theme }) => theme.color.subtle};
  }
  &[aria-invalid="true"] {
    border-color: #c43d4e;
  }
`;

export const Badge = styled(ReUI.Badge)`
  display: inline-flex;
  align-items: center;
  width: fit-content;
  border-radius: ${({ theme }) => theme.radius.pill}px;
  padding: 4px 9px;
  background: ${({ theme }) => theme.tone.muted.surface};
  color: ${({ theme }) => theme.tone.muted.ink};
  font-size: ${({ theme }) => theme.font.caption}px;
  font-weight: 800;
  line-height: 1.4;
  &[data-tone="low"] {
    background: ${({ theme }) => theme.tone.low.surface};
    color: ${({ theme }) => theme.tone.low.ink};
  }
  &[data-tone="mid"] {
    background: ${({ theme }) => theme.tone.mid.surface};
    color: ${({ theme }) => theme.tone.mid.ink};
  }
  &[data-tone="high"] {
    background: ${({ theme }) => theme.tone.high.surface};
    color: ${({ theme }) => theme.tone.high.ink};
  }
`;

export const Status = styled.p`
  font-size: ${({ theme }) => theme.font.body}px;
  line-height: 1.55;
  color: ${({ theme }) => theme.color.muted};
  &[role="alert"] {
    color: ${({ theme }) => theme.tone.low.ink};
  }
`;

export const iconWell = ({ theme }: { theme: Theme }) => css`
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: ${theme.radius.sm}px;
  background: ${theme.color.accentSoft};
  color: ${theme.color.accent};
`;

export const sectionTitle = ({ theme }: { theme: Theme }) => css`
  color: ${theme.color.ink};
  font-size: clamp(24px, 3vw, 28px);
  font-weight: 700;
  line-height: 1.22;
  letter-spacing: -0.025em;
`;

const rangeTrack = ({ theme }: { theme: Theme }) => css`
  height: 6px;
  border-radius: ${theme.radius.pill}px;
  background: ${theme.color.line};
`;
const rangeThumb = ({ theme }: { theme: Theme }) => css`
  width: 20px;
  height: 20px;
  border: 0;
  border-radius: ${theme.radius.pill}px;
  background: ${theme.color.accent};
`;

export const Range = styled.input`
  appearance: none;
  width: 100%;
  min-height: ${({ theme }) => theme.layout.touchTarget}px;
  background: transparent;
  ${focusRing};
  &::-webkit-slider-runnable-track {
    ${rangeTrack};
  }
  &::-moz-range-track {
    ${rangeTrack};
  }
  &::-webkit-slider-thumb {
    ${rangeThumb};
    appearance: none;
    margin-top: -7px;
  }
  &::-moz-range-thumb {
    ${rangeThumb};
  }
`;
