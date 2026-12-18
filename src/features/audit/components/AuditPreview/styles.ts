import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { Panel } from "@/ui";

const reveal = keyframes`from{opacity:0;transform:translateY(4px)}`;
const pulse = keyframes`50%{opacity:.48}`;

export const Preview = styled(Panel.withComponent("section"))`
  margin-top: 24px;
  font-size: 14px;
  --ink: ${(p) => p.theme.color.ink};
  --blue: ${(p) => p.theme.color.accent};
  --soft: ${(p) => p.theme.color.accentSoft};
  --paper: ${(p) => p.theme.color.surface};
  --line: ${(p) => p.theme.color.line};
  --muted: ${(p) => p.theme.color.muted};
  --pale: ${(p) => p.theme.color.canvas};
  --green: ${(p) => p.theme.tone.high.ink};
  h2,
  h3,
  h4,
  label,
  strong {
    font-weight: 800;
  }
  h2 {
    font-size: 22px;
    letter-spacing: -0.04em;
  }
  > p {
    color: var(--muted);
    margin: 4px 0 12px;
  }
  a {
    color: var(--blue);
    text-decoration: underline;
  }
  small {
    display: block;
    color: var(--muted);
    font-size: 12px;
  }
  form {
    display: grid;
    gap: 8px;
    margin-top: 20px;
  }
  form button {
    min-height: 50px;
  }
  button svg {
    flex-shrink: 0;
  }
  @media (max-width: 365px) {
    padding: 12px;
  }
`;

export const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
  button,
  > span {
    display: flex;
    align-items: center;
    gap: 8px;
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 6px 10px;
    min-height: 44px;
    font-weight: 700;
    font-size: 13px;
    transition:
      background 160ms,
      border-color 160ms;
    scroll-margin-bottom: 96px;
  }
  button:hover {
    border-color: var(--blue);
  }
  button[aria-selected="true"] {
    background: var(--soft);
    color: var(--blue);
    border-color: var(--blue);
    box-shadow: inset 0 0 0 1px var(--blue);
  }
  small {
    font-variant-numeric: tabular-nums;
    font-size: 11px;
  }
  img {
    flex: none;
  }
  @media (max-width: 400px) {
    button {
      gap: 5px;
      font-size: 12px;
      padding: 4px 6px;
    }
  }
  @media (max-width: 352px) {
    button {
      font-size: 11px;
      gap: 4px;
      padding: 3px;
    }
    img {
      width: 16px;
    }
  }
`;
export const Skeleton = styled.div`
  margin-top: 36px;
  span,
  > div:last-child {
    background: var(--pale);
  }
  > div:last-child {
    height: 740px;
    margin-top: 20px;
    border-radius: 14px;
  }
  @media (prefers-reduced-motion: no-preference) {
    animation: ${pulse} 1.4s infinite;
  }
  @media (scripting: none) {
    display: none;
  }
`;

export const Review = styled.article`
  margin-top: 20px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
  @media (prefers-reduced-motion: no-preference) {
    animation: ${reveal} 180ms ease-out;
  }
  header,
  header button,
  h4,
  li strong {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  header {
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0;
  }
  header strong {
    font-size: 16px;
  }
  header button {
    font-size: 13px;
    font-weight: 700;
    color: var(--blue);
    min-height: 44px;
  }
  > small {
    color: var(--green);
    font-weight: 700;
  }
  h3 {
    font-size: 20px;
    letter-spacing: -0.03em;
    line-height: 1.24;
    margin: 6px 0 16px;
  }
  .switch {
    display: flex;
    padding: 4px;
    border-radius: 14px;
    background: var(--pale);
    margin-bottom: 10px;
  }
  .switch button {
    flex: 1;
    min-height: 44px;
    color: var(--muted);
    font-weight: 800;
    border-radius: 10px;
  }
  .switch button[aria-pressed="true"] {
    color: var(--blue);
    background: var(--paper);
    box-shadow: ${(p) => p.theme.shadow.panel};
  }
  div > small {
    text-align: center;
    margin: 8px 0 20px;
  }
  h4 {
    font-size: 16px;
  }
  li {
    margin: 8px -8px;
    padding: 10px 8px;
    border-radius: 12px;
    transition: background 180ms;
  }
  li[data-active="true"] {
    background: var(--soft);
  }
  li span {
    display: grid;
    place-items: center;
    background: var(--blue);
    color: var(--paper);
    width: 24px;
    height: 24px;
    border-radius: 50%;
    font-size: 12px;
  }
  p {
    margin-top: 7px;
    color: var(--muted);
    line-height: 1.55;
  }
  li p:last-child {
    display: flex;
    gap: 6px;
    color: var(--green);
    font-weight: 700;
  }
  li svg {
    flex: none;
    margin-top: 3px;
  }
  footer {
    background: var(--pale);
    padding: 14px;
    border-radius: 14px;
  }
  footer p:last-child {
    color: var(--ink);
    font-weight: 700;
  }
`;
export const Metrics = styled.div`
  display: grid;
  grid-template-columns: auto auto 1fr;
  position: relative;
  background: ${(p) => p.theme.color.night};
  color: ${(p) => p.theme.color.nightMuted};
  padding: 14px 0;
  border-radius: 14px;
  margin-bottom: 16px;
  font-size: 12px;
  > div {
    padding: 0 12px;
  }
  > div + div {
    border-left: 1px solid ${(p) => p.theme.color.nightRaised};
  }
  b,
  strong {
    display: block;
    color: var(--paper);
    margin-top: 4px;
  }
  b {
    font-size: 22px;
    line-height: 1.25;
    color: ${(p) => p.theme.color.signal};
  }
  button {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 44px;
    margin: -13px 0;
  }
  aside {
    position: absolute;
    z-index: 2;
    left: 8px;
    top: 44px;
    width: min(280px, 94%);
    padding: 14px;
    background: var(--paper);
    color: var(--ink);
    border-radius: 10px;
    box-shadow: ${(p) => p.theme.shadow.floating};
    font-size: 14px;
  }
  @media (max-width: 460px) {
    grid-template-columns: 1fr 1fr;
    > div:last-child {
      grid-column: span 2;
      margin-top: 10px;
      border: 0;
    }
  }
`;
export const Stage = styled.figure`
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  margin: auto;
  border-radius: 14px;
  background: var(--pale);
  box-shadow: 0 0 0 1px var(--line);
  touch-action: pan-y;
  &[data-portrait="true"] {
    max-width: 230px;
  }
  img {
    width: 100%;
    height: 100%;
    position: absolute;
    border-radius: inherit;
  }
  &[aria-busy="true"] img {
    opacity: 0;
  }
  @media (prefers-reduced-motion: no-preference) {
    &[aria-busy="true"] {
      animation: ${pulse} 1.4s infinite;
    }
    img {
      transition: opacity 180ms;
    }
  }
  button {
    position: absolute;
    transform: translate(-50%, -50%);
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
  }
  span {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    background: var(--blue);
    border: 2px solid var(--paper);
    border-radius: 50%;
    color: var(--paper);
    font-weight: 800;
    box-shadow: 0 0 0 4px #294edb33;
  }
  button:hover span {
    transform: scale(1.1);
  }
`;
export const Sticky = styled.div`
  display: none;
  @media (max-width: 560px) {
    display: grid;
    position: fixed;
    inset: auto 0 0;
    z-index: 5;
    padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
    background: var(--paper);
    border-top: 1px solid var(--line);
    box-shadow: ${(p) => p.theme.shadow.floating};
  }
`;
