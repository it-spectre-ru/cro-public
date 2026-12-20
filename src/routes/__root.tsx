import { Global, ThemeProvider } from "@emotion/react";
import { appTheme, documentStyles } from "@/ui";
import { resolveAudience } from "@/lib/audience";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { APP_NAME } from "@/constants";
import { getLocaleInstance, parseLocale, resolveLocale } from "@/i18n";
import { I18nextProvider } from "react-i18next";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  validateSearch: (search: Record<string, unknown>) => ({
    ...search,
    utm_audience: resolveAudience(search.utm_audience),
    niche: typeof search.niche === "string" ? search.niche : undefined,
    audit_id: typeof search.audit_id === "string" ? search.audit_id : undefined,
    order_id: typeof search.order_id === "string" ? search.order_id : undefined,
    payment: typeof search.payment === "string" ? search.payment : undefined,
    lang: parseLocale(search.lang),
  }),
  head: ({ match }) => {
    const locale = resolveLocale(match.search.lang);
    const t = getLocaleInstance(locale).getFixedT(locale, "common");
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: t("title", { appName: APP_NAME }) },
        { name: "application-name", content: APP_NAME },
        {
          name: "description",
          content: t("description", { appName: APP_NAME }),
        },
        { name: "theme-color", content: appTheme.color.canvas },
      ],
      links: [
        { rel: "icon", type: "image/svg+xml", href: `${import.meta.env.BASE_URL}favicon.svg` },
        { rel: "stylesheet", href: appCss },
        { rel: "manifest", href: `${import.meta.env.BASE_URL}manifest.webmanifest` },
        {
          rel: "alternate",
          type: "application/manifest+json",
          href: `${import.meta.env.BASE_URL}__grok/manifest.webmanifest`,
        },
        { rel: "apple-touch-icon", href: `${import.meta.env.BASE_URL}__grok/icon-180.png` },
        {
          rel: "apple-touch-icon",
          sizes: "180x180",
          href: `${import.meta.env.BASE_URL}convertly-180.png`,
        },
      ],
    };
  },
  component: RootDocument,
});

function RootDocument() {
  const lang = Route.useSearch({ select: (search) => resolveLocale(search.lang) });
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <meta name="pst-verify" content="6NrBVwGbcXe1cHlY" />
        <HeadContent />
      </head>
      <body>
        <ThemeProvider theme={appTheme}>
          <Global styles={documentStyles} />
          <PreviewHostBridge />
          <I18nextProvider i18n={getLocaleInstance(lang)}>
            <AuthProvider>
              <Outlet />
            </AuthProvider>
          </I18nextProvider>
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  );
}
