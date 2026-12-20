import styled from "@emotion/styled";
import { sectionTitle } from "@/ui";

export const Comparison = styled.section`
  margin-top: var(--section);
  h2 {
    ${sectionTitle}
  }
  dl {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    padding: clamp(20px, 3vw, 32px);
    background: white;
    margin-top: 24px;
    border-radius: 20px;
    box-shadow: ${(p) => p.theme.shadow.panel};
    @media (min-width: 768px) {
      grid-template-columns: 1fr 1fr;
      grid-auto-flow: column;
      grid-template-rows: auto 1fr;
      column-gap: 40px;
    }
  }
  dt {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    font-weight: 700;
    font-size: 17px;
  }
  dt span {
    font-size: 13px;
    color: ${(p) => p.theme.color.accent};
    background: ${(p) => p.theme.color.accentSoft};
    border-radius: 20px;
    padding: 4px 10px;
  }
  dd {
    color: ${(p) => p.theme.color.muted};
    margin-top: 12px;
    line-height: 1.6;
  }
  @media (max-width: 767px) {
    dd + dt {
      margin-top: 20px;
      padding-top: 20px;
      border-top: 1px solid ${(p) => p.theme.color.line};
    }
  }
  small {
    display: block;
    margin-top: 8px;
    font-size: 13px;
  }
`;

export const Example = styled.a`
  margin-top: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 44px;
  span {
    color: ${(p) => p.theme.color.muted};
    font-size: 14px;
  }
  strong {
    color: ${(p) => p.theme.color.accent};
  }
  &:hover strong {
    text-decoration: underline;
  }
`;
