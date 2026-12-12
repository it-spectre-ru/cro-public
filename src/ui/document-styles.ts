import { css, type Theme } from "@emotion/react";

export const documentStyles = ({ color, font }: Theme) => css`
  html {
    background: ${color.canvas};
    color: ${color.ink};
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
