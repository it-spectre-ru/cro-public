import styled from "@emotion/styled";
import { Button, Panel } from "@/ui";

export const SavePanel = styled(Panel)`
  display: grid;
  gap: ${({ theme }) => theme.space.sm}px;
  font-size: ${({ theme }) => theme.font.body}px;
  & > p {
    color: ${({ theme }) => theme.color.muted};
  }
  @media print {
    display: none;
  }
`;

export const Heading = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.sm}px;
  font-weight: 800;
  & svg {
    color: ${({ theme }) => theme.color.accent};
    flex: none;
  }
`;

export const EmailForm = styled.form`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: stretch;
  gap: ${({ theme }) => theme.space.sm}px;
  & > label,
  & > [role="status"] {
    grid-column: 1 / -1;
  }
  & > label {
    font-weight: 700;
  }
  @media (max-width: 430px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export const Reminder = styled.label`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.sm}px;
  min-height: ${({ theme }) => theme.layout.touchTarget}px;
  cursor: pointer;
  & > input {
    accent-color: ${({ theme }) => theme.color.accent};
    height: 1rem;
    width: 1rem;
    flex: none;
  }
`;

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.space.sm}px;
`;

export const ChannelLink = Button.withComponent("a");
