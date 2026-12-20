import styled from "@emotion/styled";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LOCALES } from "@/i18n";
import { focusRing } from "@/ui";

const LanguageNav = styled.nav`
  display: flex;
  margin-inline-start: auto;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: normal;

  a {
    ${focusRing}
    display: grid;
    min-width: 44px;
    min-height: 44px;
    place-items: center;
    border-radius: ${({ theme }) => theme.radius.md}px;
    color: inherit;
    text-decoration: none;

    &[aria-current="page"],
    &:hover {
      text-decoration: underline;
    }
  }
`;

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation("common");

  return (
    <LanguageNav aria-label={t("language")}>
      {LOCALES.map((lang) => (
        <Link
          key={lang}
          to="."
          search={(search) => ({ ...search, lang })}
          aria-current={lang === i18n.language ? "page" : undefined}
          activeProps={{ "aria-current": lang === i18n.language ? "page" : undefined }}
          hrefLang={lang}
          lang={lang}
          replace
          resetScroll={false}
        >
          {lang.toUpperCase()}
        </Link>
      ))}
    </LanguageNav>
  );
}
