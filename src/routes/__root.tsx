import { Global, ThemeProvider } from "@emotion/react";
import { appTheme, documentStyles } from "@/ui";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import appCss from "../styles.css?url";

const APP_NAME = "AI-аудит конверсии — где сайт теряет заявки";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_NAME },
      {
        name: "description",
        content:
          "Проверьте лендинг за 10 секунд и увидьте, где сайт теряет заявки. Оценка по исследованию 600+ воронок Digital Applied. Без привязки карты.",
      },
      { name: "theme-color", content: appTheme.color.canvas },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: `${import.meta.env.BASE_URL}favicon.svg` },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: `${import.meta.env.BASE_URL}__grok/manifest.webmanifest` },
      { rel: "apple-touch-icon", href: `${import.meta.env.BASE_URL}__grok/icon-180.png` },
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
