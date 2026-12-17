import styled from "@emotion/styled";
import { Panel } from "@/ui";

export const Comparison = styled(Panel.withComponent("section"))`
  display: grid;
  gap: ${({ theme }) => theme.space.md}px;
  margin-top: ${({ theme }) => theme.space.lg}px;
  font-size: ${({ theme }) => theme.font.body}px;
  line-height: 1.45;

  & h2 {
    font-size: ${({ theme }) => theme.font.control}px;
    font-weight: 800;
    text-wrap: balance;
  }
  & dt {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: ${({ theme }) => theme.space.xs}px;
    font-weight: 800;
  }
  & dt span {
    color: ${({ theme }) => theme.tone.high.ink};
  }
  & dd {
    margin: ${({ theme }) => theme.space.xs}px 0 0;
    color: ${({ theme }) => theme.color.muted};
  }
  & dd + dt {
    margin-top: ${({ theme }) => theme.space.md}px;
    padding-top: ${({ theme }) => theme.space.md}px;
    border-top: 1px solid ${({ theme }) => theme.color.line};
  }
  & small {
    display: block;
    margin-top: ${({ theme }) => theme.space.xs}px;
    font-size: ${({ theme }) => theme.font.caption}px;
  }
`;

export const Example = styled.a`
  display:grid;
  gap:4px;
  &:hover strong {text-decoration:underline;}
  padding: ${({ theme }) => theme.space.sm}px ${({ theme }) => theme.space.md}px;
  background: ${({ theme }) => theme.color.accentSoft};
  border-radius: ${({ theme }) => theme.radius.sm}px;
  & > span {
    font-size: ${({ theme }) => theme.font.caption}px;
    color: ${({ theme }) => theme.color.muted};
    font-weight: 700;
  }
  & strong {
    color: ${({ theme }) => theme.color.accent};
    font-weight: 800;
  }
`;
