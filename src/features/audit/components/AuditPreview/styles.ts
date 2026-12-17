import styled from "@emotion/styled";
import { Panel } from "@/ui";

export const Preview = styled(Panel.withComponent("section"))`
  display: grid;
  gap: ${({ theme }) => theme.space.md}px;
  margin-top: ${({ theme }) => theme.space.xl}px;
`;

export const PreviewHeader = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  column-gap: ${({ theme }) => theme.space.md}px;
  row-gap: ${({ theme }) => theme.space.xs}px;

  & h2 {
    font-size: ${({ theme }) => theme.font.control}px;
    font-weight: 800;
  }

  & p {
    color: ${({ theme }) => theme.color.muted};
    font-size: ${({ theme }) => theme.font.caption}px;
  }
`;

export const Screenshot = styled.figure`
  margin: 0;
  display: grid;
  gap: ${({ theme }) => theme.space.sm}px;
  font-size: ${({ theme }) => theme.font.body}px;

  & img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: ${({ theme }) => theme.radius.md}px;
  }
`;

export const Finding = styled.figcaption`
  padding: ${({ theme }) => theme.space.sm}px ${({ theme }) => theme.space.md}px;
  border-left: 2px solid ${({ theme }) => theme.tone.low.ink};
  border-radius: ${({ theme }) => theme.radius.sm}px;
  background: ${({ theme }) => theme.tone.low.surface};
  color: ${({ theme }) => theme.tone.low.ink};
  font-size: ${({ theme }) => theme.font.body}px;
  font-weight: 600;
  line-height: 1.5;
`;

export const Summary = styled.dl`
  margin: 0;
  font-size: ${({ theme }) => theme.font.body}px;
  line-height: 1.55;

  & dt {
    font-weight: 800;
  }

  & dd {
    margin: ${({ theme }) => theme.space.xs}px 0 0;
    color: ${({ theme }) => theme.color.muted};
  }

  & dd + dt {
    margin-top: ${({ theme }) => theme.space.md}px;
  }

  & q {
    display: block;
    padding: ${({ theme }) => theme.space.md}px;
    border-radius: ${({ theme }) => theme.radius.sm}px;
    color: ${({ theme }) => theme.tone.high.ink};
    background: ${({ theme }) => theme.tone.high.surface};
    font-weight: 700;
  }

  & p {
    margin-top: ${({ theme }) => theme.space.sm}px;
  }
`;
