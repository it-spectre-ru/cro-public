import styled from "@emotion/styled";
import { useTranslation } from "react-i18next";
import { APP_NAME } from "@/constants";
import { focusRing } from "@/ui";
import { LanguageSwitcher } from "./LanguageSwitcher";

const Brand = styled.header`
  height: 64px;
  display: flex;
  align-items: center;
  gap: 8px;
  letter-spacing: -0.055em;
  font-size: 24px;
  font-weight: 800;
  @media (min-width: 768px) {
    height: 72px;
    font-size: 26px;
  }
  > a {
    ${focusRing}
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    color: inherit;
    text-decoration: none;
    border-radius: 8px;
    &:hover {
      color: ${(p) => p.theme.color.accent};
    }
  }
  nav {
    display: flex;
    gap: 2px;
    padding: 2px;
    background: #edf0f6;
    border-radius: 12px;
  }
  nav a {
    border-radius: 10px;
    text-decoration: none;
  }
  nav a[aria-current="page"] {
    color: ${(p) => p.theme.color.accent};
    background: white;
    box-shadow: 0 1px 4px #17234412;
  }
`;

export function SiteHeader({ home }: { home: string }) {
  const { t } = useTranslation("audit");
  return (
    <Brand>
      <a href={home} aria-label={`${APP_NAME} — ${t("home")}`}>
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={38} height={38} />
        {APP_NAME}
      </a>
      <LanguageSwitcher />
    </Brand>
  );
}
