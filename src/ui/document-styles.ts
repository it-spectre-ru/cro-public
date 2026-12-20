import { css, type Theme } from "@emotion/react";

export const documentStyles = ({ color, font }: Theme) => css`
  html {
    background: ${color.canvas};
    color: ${color.ink};
  }

  @media (max-width: 767px) {
    html {
      scroll-padding-bottom: calc(110px + env(safe-area-inset-bottom, 0px));
    }
  }
  body {
    min-height: 100vh;
    font-family: ${font.family};
    -webkit-font-smoothing: antialiased;
  }

  :focus-visible {
    outline: 2px solid ${color.focus};
    outline-offset: 3px;
  }

  button:not(:disabled) {
    cursor: pointer;
  }

  [data-slot="explanation"],
  [data-slot="notice"] {
    padding: 16px;
    background: ${color.surface};
    border-radius: 14px;
    box-shadow: 0 12px 40px rgb(23 27 38 / 16%);
    font-size: 14px;
    line-height: 1.55;
    color: ${color.ink};
    z-index: 20;
  }
  [data-slot="explanation"] {
    max-width: min(280px, calc(100vw - 32px));
  }
  [data-slot="explanation"] a {
    color: ${color.accent};
    display: flex;
    align-items: center;
    min-height: 44px;
    text-decoration: underline;
  }
  [data-slot="notices"] {
    position: fixed;
    top: 16px;
    right: 16px;
    z-index: 25;
    max-width: calc(100vw - 32px);
  }
  [data-slot="notice"] {
    display: flex;
    gap: 8px;
    align-items: center;
  }
  [data-slot="notice"] svg {
    color: #196454;
  }
  @media (prefers-reduced-motion: no-preference) {
    @keyframes noticeIn {
      from {
        opacity: 0;
        transform: translateY(6px);
      }
    }
    [data-slot="notice"] {
      animation: noticeIn 180ms ease-out;
    }
    [data-slot="explanation"] {
      animation: noticeIn 120ms ease-out;
    }
  }

  @media print {
    body * {
      visibility: hidden;
    }

    .pro-print,
    .pro-print * {
      visibility: visible;
    }

    .pro-print {
      position: absolute;
      inset: 0;
      width: 100%;
    }
  }
`;
