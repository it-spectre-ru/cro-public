import { Global, ThemeProvider } from "@emotion/react";
import { appTheme, documentStyles } from "@/ui";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { APP_NAME, APP_TITLE } from "@/constants";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_TITLE },
      { name: "application-name", content: APP_NAME },
      {
        name: "description",
        content:
          `${APP_NAME} анализирует первый экран лендинга, показывает, где сайт теряет заявки, и сравнивает конверсию с нормой вашей ниши.`,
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
      { rel: "apple-touch-icon", sizes: "180x180", href: `${import.meta.env.BASE_URL}convertly-180.png` },
    ],
  }),
  component: () => (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <meta name="pst-verify" content="6NrBVwGbcXe1cHlY" />
        <HeadContent />
      </head>
      <body>
        <ThemeProvider theme={appTheme}>
          <Global styles={documentStyles} />
          <PreviewHostBridge />
          <AuthProvider>
            <Outlet />
          </AuthProvider>
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  ),
});
