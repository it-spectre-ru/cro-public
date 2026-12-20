import styled from "@emotion/styled";
import { Button } from "@/ui";

export const ClearButton = styled(Button)`
  position: absolute;
  inset-block: 0;
  margin-block: auto;
  height: 44px;
  right: 4px;
  min-height: 44px;
  width: 44px;
  padding: 0;
  color: ${(p) => p.theme.color.muted};
`;
