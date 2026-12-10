import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import appCss from "../styles.css?url";

const APP_NAME = "AI-аудит конверсии — где сайт теряет заявки";
const appBase = import.meta.env.BASE_URL;

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_NAME },
      {
        name: "description",
        content:
          "Проверьте первый экран лендинга, сравните прогноз конверсии с медианой вашей ниши и узнайте, что мешает посетителям оставить заявку. Бесплатно, без привязки карты.",
      },
      { name: "theme-color", content: "#fafaf6" },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: `${appBase}favicon.svg` },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: `${appBase}__grok/manifest.webmanifest` },
      { rel: "apple-touch-icon", href: `${appBase}__grok/icon-180.png` },
    ],
  }),
  component: () => (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <meta name="pst-verify" content="6NrBVwGbcXe1cHlY" />
        <HeadContent />
      </head>
      <body className="bg-bg font-sans text-fg antialiased">
        <PreviewHostBridge />
        <AuthProvider>
          <Outlet />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
