import { z } from "zod";
const patterns = {
  "Яндекс.Метрика": /mc\.yandex\.(?:ru|com)|\bym\s*\(\s*\d+\s*,\s*['"]init|Ya\.Metrika/i,
  "Яндекс.Директ": /an\.yandex\.ru/i,
  "VK / Top.Mail.Ru":
    /top-fwz1\.mail\.ru|vk\.com\/(?:js\/api\/openapi|rtrg)|VK\.Retargeting|_tmr\.push/i,
  "Calltouch / Roistat": /calltouch\.|roistat\.|roistatProjectId/i,
  "Mango / CoMagic": /mango-office\.|mangocalltracking|comagic\.|uiscom\./i,
  "Telegram / WhatsApp":
    /(?:reachGoal|gtag\s*\(\s*['"]event['"]|dataLayer\.push)[^;\n]{0,100}(?:telegram|whatsapp|tg_click|wa_click)/i,
  GA4: /\bG-[A-Z0-9]{6,}\b|google-analytics\.com\/(?:g\/collect|analytics\.js)|gtag\s*\(\s*["']config["']\s*,\s*["']G-/i,
  GTM: /\bGTM-[A-Z0-9]{4,}|googletagmanager\.com\/gtm\.js/i,
  "Meta Pixel": /fbevents\.js|fbq\s*\(\s*['"]init/i,
  "Google Ads": /\bAW-\d+|google_conversion_id|googleadservices\.com/i,
  LinkedIn: /snap\.licdn\.com|linkedin_partner_id|px\.ads\.linkedin\.com/i,
  TikTok: /analytics\.tiktok\.com|ttq\.load/i,
  "Server-side / CAPI":
    /facebook[ _-]*capi|conversions?[ _-]*api\b|\/\/sgtm\.|server_container_url|transport_url/i,
};

export type Signal = keyof typeof patterns;
export function signalNames(source: string, site?: string) {
  const detected: string[] = (Object.keys(patterns) as Signal[]).filter((name) =>
    patterns[name].test(source),
  );
  if (/yandex\.(ru|by|kz|com)\/(?:maps|sprav|map-widget)/i.test(source))
    detected.push("Yandex Maps");
  if (site && /^https?:/.test(source)) {
    const url = new URL(source);
    const domain = new URL(site).hostname.replace(/^www\./, "");
    if (
      (url.hostname === domain || url.hostname.endsWith("." + domain)) &&
      /^(?:\/g\/collect|\/gtm\.js|\/capi)(?:\/|$)/.test(url.pathname)
    )
      detected.push("Server-side / CAPI");
  }
  return detected;
}

const labels = z.array(z.string().max(160)).max(20);
export const observationSchema = z.strictObject({
  pageBenefits: labels.optional(),
  store: z
    .object({
      search: z.boolean(),
      cart: z.boolean(),
      purchase: z.object({ text: z.string(), yPx: z.number() }).optional(),
    })
    .optional(),
  header: z.strictObject({ text: z.string().optional(), ctas: labels, phone: z.boolean() }),
  hero: z.strictObject({
    positions: z.array(z.object({ text: z.string(), yPx: z.number() })).optional(),
    h1: z.string().max(160),
    subheadline: z.string().max(160),
    text: z.string().max(1600),
    ctas: labels,
  }),
  cookieBanner: z.strictObject({ visible: z.boolean(), buttons: labels }),
  coverage: z.number().min(0).max(1),
  signals: labels,
  afterConsent: labels,
  consentClicked: z.boolean(),
});
export type Observation = z.infer<typeof observationSchema>;

// Serialized into the isolated browser. Do not reference module state.
export function observeZones(limit = innerHeight) {
  const clean = (s?: string | null) => s?.replace(/\s+/g, " ").trim().slice(0, 160) || "";
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    if (
      r.width < 1 ||
      r.height < 1 ||
      r.top >= innerHeight ||
      r.bottom <= 0 ||
      r.left >= innerWidth ||
      r.right <= 0 ||
      !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      return false;
    return el.contains(
      document.elementFromPoint(
        (Math.max(0, r.left) + Math.min(innerWidth, r.right)) / 2,
        (Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2,
      ),
    );
  };
  const header = [
    ...document.querySelectorAll<HTMLElement>(
      "body > header, [role=banner],header:not(main header),.header",
    ),
  ].find(visible);
  const main = document.querySelector("main,[role=main]") ?? document.body;
  const banner = [
    ...document.querySelectorAll<HTMLElement>(
      '[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],[role=dialog],aside,footer',
    ),
  ].find(
    (el) =>
      /cookies?|куки|куки-файл|файл[а-я]* cookie/i.test(el.innerText) &&
      visible(el) &&
      el.offsetHeight < innerHeight,
  );
  const excluded = (el: Element) => header?.contains(el) || banner?.contains(el);
  const hero =
    [
      ...main.querySelectorAll<HTMLElement>(
        ":scope > section,:scope > div,section,[class*=hero i],article",
      ),
    ].find(
      (el) =>
        !excluded(el) &&
        !el.matches("nav,[role=navigation]") &&
        el.innerText.trim() &&
        (el.querySelector("h1,h2,p,button") || el.innerText.length > 60) &&
        el.getBoundingClientRect().bottom > 0 &&
        el.getBoundingClientRect().top < limit &&
        el.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
    ) ?? main;
  const positioned = (root: Element | null | undefined, filter = false) =>
    [...(root?.querySelectorAll("button,a,input[type=submit],[role=button]") ?? [])]
      .filter(
        (el) =>
          (!filter || !excluded(el)) &&
          el.getBoundingClientRect().top >= 0 &&
          visible(el) &&
          el.getBoundingClientRect().bottom <= (root === banner ? innerHeight : limit),
      )
      .map((el) => ({
        yPx: Math.round(el.getBoundingClientRect().top),
        text: clean(
          el instanceof HTMLInputElement
            ? el.value
            : el.textContent || el.getAttribute("aria-label"),
        ),
      }))
      .filter((v) => v.text)
      .slice(0, 20);
  const actions = (root: Element | null | undefined) => positioned(root).map((v) => v.text);
  const positions = positioned(hero, true).filter(
    ({ text }) => !/^(?:пауза|pause|play|next|prev)$/i.test(text),
  );
  const above = (el: Element) => {
    const rect = el.getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= limit && !banner?.contains(el) && visible(el);
  };
  const hasControl = (selector: string) => [...document.querySelectorAll(selector)].some(above);
  const store: NonNullable<Observation["store"]> = {
    search: hasControl(
      'input[type=search],input[name=q],input[name=keyword],[role=searchbox],[aria-label*="поиск" i],[aria-label*="Поиск"],[aria-label*="search" i],input[placeholder*="Поиск"]',
    ),
    cart: hasControl(
      'header [href*="cart" i],header [href*="basket" i],a[href$="/cart/"],a[href$="/basket/"],a[href$="/basket.html"],[aria-label="Корзина"],[aria-label="Cart" i]',
    ),
  };
  for (const button of main.querySelectorAll("button,a,[role=button],input[type=submit]")) {
    if (excluded(button)) continue;
    const label =
      clean(button.textContent) ||
      clean(
        button.getAttribute("aria-label") ||
          button.getAttribute("title") ||
          button.getAttribute("value"),
      );
    if (
      !/^(?:в корзину|добавить в корзину|купить|add to cart|buy now)/i.test(label) &&
      !button.matches('[class*="add-to-cart"],[data-action="add2basket"],[class*="add2basket"]')
    )
      continue;
    if (!above(button)) continue;
    const card = button.closest(
      'article,li,.item-price-basket,[itemtype$="/Product"],[class*="product-card"],[class*="catalog-item"],[class*="catalog_item"],[class*="product-item"],[class*="product_card"]',
    );
    if (!card) continue;
    const price = [
      ...card.querySelectorAll("[itemprop=price],[class*=price i],span,strong,b"),
    ].some((el) => {
      const value = clean(el.textContent);
      return (
        /\d/.test(value) &&
        (el.matches("[itemprop=price],[class*=price i]") || /₽|руб|\$|€|USD/.test(value)) &&
        above(el)
      );
    });
    if (price) {
      store.purchase = {
        text:
          label || (document.documentElement.lang.startsWith("en") ? "Add to cart" : "В корзину"),
        yPx: Math.floor(button.getBoundingClientRect().top),
      };
      break;
    }
  }
  const text = (selector: string) =>
    clean(
      [...hero.querySelectorAll(selector)].find(
        (el) => !excluded(el) && visible(el) && el.getBoundingClientRect().bottom <= limit,
      )?.textContent,
    );
  const overlays = [
    ...document.querySelectorAll(
      "nav,footer,[role=navigation],[class*=bottom i],[class*=sticky i],[class*=menu i],[class*=chat i],iframe,[role=dialog]",
    ),
  ].filter(
    (el) =>
      /fixed|sticky/.test(getComputedStyle(el).position) &&
      el.getBoundingClientRect().bottom >= innerHeight - 120,
  );
  if (banner) overlays.push(banner);
  let covered = 0;
  if (overlays.length) {
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < 40; j++) {
        const target = document.elementFromPoint(
          ((i + 0.5) * innerWidth) / 20,
          ((j + 0.5) * innerHeight) / 40,
        );
        if (target && overlays.some((el) => el.contains(target))) covered++;
      }
  }
  const heroText = [...hero.querySelectorAll("h1,h2,h3,p,button,a,li,span")]
    .filter((el) => !excluded(el) && visible(el))
    .slice(0, 40)
    .map((el) => clean(el.textContent))
    .join(" ")
    .slice(0, 1600);
  return {
    store,
    header: {
      text: header?.innerText.replace(/\s+/g, " ").trim().slice(0, 800) ?? "",
      ctas: actions(header),
      phone:
        !!header &&
        [...header.querySelectorAll("a,span,p,div")].some(
          (el) =>
            visible(el) &&
            (el.matches('a[href^="tel:"]') ||
              /\+7|8[\s(-]*800/.test((el as HTMLElement).innerText ?? "")),
        ),
    },
    hero: {
      h1: text("h1"),
      subheadline: text("p,h2,[class*=subtitle i]"),
      text: heroText,
      positions,
      ctas: positions.map((v) => v.text),
    },
    cookieBanner: { visible: !!banner, buttons: actions(banner) },
    coverage: covered / 800,
  };
}

export function browserSignals() {
  const w = window as unknown as Record<string, unknown>;
  const tags: string[] = [];
  if (w.ym || (w.Ya && "Metrika" in Object(w.Ya))) tags.push("Яндекс.Метрика");
  if (w._tmr || (w.VK && "Retargeting" in Object(w.VK))) tags.push("VK / Top.Mail.Ru");
  if (w.roistat || w.ct_site_id) tags.push("Calltouch / Roistat");
  if (w.Comagic || w.mangooffice) tags.push("Mango / CoMagic");
  if (w.google_tag_manager && Object.keys(w.google_tag_manager).some((k) => k.startsWith("GTM-")))
    tags.push("GTM");
  if (w.gtag) tags.push("GA4");
  if (w.fbq) tags.push("Meta Pixel");
  if (w.ttq) tags.push("TikTok");
  if (w.lintrk) tags.push("LinkedIn");
  if (w.google_conversion_id) tags.push("Google Ads");
  return tags;
}
