import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { sectionTitle } from "@/ui";
import { TabsList, Skeleton as Loading } from "@/ui/reui";

const reveal = keyframes`from{opacity:0;transform:translateY(4px)}`;
const pulse = keyframes`50%{opacity:.48}`;

export const Preview = styled.section`
  margin-top: var(--section);
  font-size: clamp(15px, 1.5vw, 16px);
  --ink: ${(p) => p.theme.color.ink};
  --blue: ${(p) => p.theme.color.accent};
  --soft: ${(p) => p.theme.color.accentSoft};
  --paper: ${(p) => p.theme.color.surface};
  --line: ${(p) => p.theme.color.line};
  --muted: ${(p) => p.theme.color.muted};
  --pale: ${(p) => p.theme.color.canvas};
  --green: ${(p) => p.theme.tone.high.ink};
  h2 {
    ${sectionTitle}
  }
  h3,
  h4,
  label,
  strong {
    font-weight: 700;
  }
  > p {
    color: var(--muted);
    margin: 8px 0 24px;
    line-height: 1.55;
  }
  [data-slot="tabs-content"] {
    min-width: 0;
  }
  a {
    color: var(--blue);
    text-decoration: underline;
  }
  small {
    display: block;
    color: var(--muted);
    font-size: 13px;
  }
  form {
    display: grid;
    gap: 12px;
    margin: 32px auto 0;
    max-width: 760px;
    input {
      padding-right: 48px;
    }
    label {
      font-size: 14px;
    }
    > button,
    input {
      min-height: 56px;
    }
    @media (min-width: 768px) {
      grid-template-columns: minmax(0, 1fr) minmax(240px, auto);
      label,
      [role="alert"] {
        grid-column: 1/-1;
      }
      > button {
        grid-column: 2;
        grid-row: 2;
      }
    }
  }
  button svg {
    flex-shrink: 0;
  }
`;

export const Grid = styled(TabsList)`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  padding: 4px;
  border-radius: 16px;
  background: #ebeff6;
  @media (min-width: 900px) {
    grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
  }
  button,
  > span {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border-radius: 12px;
    padding: 6px 4px;
    min-height: 44px;
    font-weight: 650;
    color: var(--muted);
    font-size: clamp(13px, 1.45vw, 15px);
    white-space: normal;
    overflow-wrap: anywhere;
    line-height: 1.25;
    @media (prefers-reduced-motion: no-preference) {
      transition:
        background 180ms,
        color 180ms;
    }
  }
  button:hover {
    color: var(--blue);
  }
  button[data-state="active"] {
    background: white;
    color: var(--blue);
    box-shadow: 0 2px 6px #17234412;
  }
`;

export const GridPlaceholder = Grid.withComponent("div");
export const Skeleton = styled(Loading)`
  margin-top: 52px;
  > div:last-child {
    height: 660px;
    margin-top: 24px;
    border-radius: 20px;
    background: #edf0f6;
  }
  @media (scripting: none) {
    display: none;
  }
`;

export const Review = styled.article`
  background: var(--paper);
  margin-top: 24px;
  padding: clamp(16px, 2.4vw, 32px);
  border-radius: 20px;
  box-shadow: ${(p) => p.theme.shadow.panel};
  min-width: 0;
  @media (min-width: 900px) {
    display: grid;
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    column-gap: 32px;
    align-items: start;
    > * {
      grid-column: 2;
      min-width: 0;
    }
    .visual {
      grid-column: 1;
      grid-row: 1/9;
      position: sticky;
      top: 20px;
      align-self: start;
    }
  }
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
    color: var(--muted);
    font-weight: 600;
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
    background: #edf0f6;
    margin-bottom: 16px;
  }
  .switch button {
    flex: 1;
    min-height: 44px;
    color: var(--muted);
    font-weight: 800;
    border-radius: 10px;
  }
  .switch button[data-state="active"] {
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
    @media (prefers-reduced-motion: no-preference) {
      transition: background 200ms;
    }
  }
  li[data-active="true"] {
    background: var(--soft);
  }
  li span {
    flex: none;
    display: grid;
    place-items: center;
    background: var(--blue);
    color: var(--paper);
    width: 24px;
    height: 24px;
    border-radius: 50%;
    font-size: 13px;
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 24px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 500;
  > div:last-child {
    grid-column: 1/-1;
  }
  b,
  strong {
    display: block;
    color: var(--ink);
    margin-top: 4px;
  }
  strong {
    font-size: 15px;
  }
  b {
    font-size: clamp(28px, 3vw, 32px);
    line-height: 1.25;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.03em;
  }
  button {
    display: flex;
    align-items: center;
    text-align: left;
    gap: 4px;
    min-height: 44px;
    margin: -8px 0;
  }
  button:hover {
    color: var(--blue);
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
  @media (prefers-reduced-motion: no-preference) {
    animation: ${reveal} 180ms ease-out;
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
  button[data-active="true"] span {
    box-shadow: 0 0 0 6px #294edb55;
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
