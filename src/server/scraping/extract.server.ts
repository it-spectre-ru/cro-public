import { reportV2Enabled } from "../reports/version.ts";
import { detectTracking, siteLanguage } from "./readiness.ts";
import * as cheerio from "cheerio";
import type { PageCapture } from "./scrape.server.ts";
import { CHAT_RULES, CTA_RE, FIELD_TYPES, MIN_PAGE_TEXT_LENGTH } from "../constants.ts";

export type FormSnapshot = {
  fields: number;
  labels: string[];
  submit: string | null;
  in_hero: boolean;
};

export type FeatureVector = {
  staticZones?: {
    headerCtas: string[];
    heroCtas: string[];
    heroText: string;
    hasConsentBanner: boolean;
  };
  requested_url: string;
  final_url: string;
  redirect_count: number;
  http_status: number;
  ttfb_ms: number;
  html_download_ms: number;
  html_bytes: number;
  title: string;
  meta_description: string;
  language: string;
  subtitle: string;
  social_proof: boolean;
  tracking_status: ReturnType<typeof detectTracking>;
  viewport: string | null;
  viewport_present: boolean;
  h1: string[];
  h2: string[];
  hero: {
    text_excerpt: string;
    h1: string[];
    cta_texts: string[];
    has_h1: boolean;
    has_cta: boolean;
    image_alts: string[];
    has_video: boolean;
    has_form: boolean;
    form_fields: number | null;
  };
  ctas: { text: string; in_hero: boolean }[];
  cta_count: number;
  hero_cta_count: number;
  forms: FormSnapshot[];
  trust: {
    has_phone: boolean;
    has_email: boolean;
    has_legal_entity: boolean;
    review_mentions: boolean;
    logo_images: number;
    rating_hint: boolean;
    g2_or_capterra: boolean;
    press_hint: boolean;
  };
  chat_widget_hints: string[];
  sticky_hint: boolean;
  popup_hint: boolean;
  preview_image: string | null;
  copy: {
    word_count: number;
    em_dash_per_100_words: number;
    ai_phrase_hits: string[];
    generic_adjective_hits: string[];
  };
  text_excerpt: string;
  thin_html: boolean;
  lcp: "не наблюдаемо";
  text_contrast: "не наблюдаемо";
  notes: string[];
};

function clean(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function stripNonContentAndReadText($: cheerio.CheerioAPI): string {
  $("script, style, noscript, template").remove();
  return clean($("body").text()).slice(0, 7000);
}

export function findNoscriptRedirect(html: string, current: URL): URL | null {
  if (!/http-equiv\s*=\s*["']?refresh\b/i.test(html)) return null;

  const $ = cheerio.load(html, { scriptingEnabled: false });
  const content = $('noscript meta[http-equiv="refresh" i]').first().attr("content");
  const match = content?.match(/^\s*0\s*;\s*url\s*=\s*(.+)$/i);
  if (!match || stripNonContentAndReadText($).length >= MIN_PAGE_TEXT_LENGTH) return null;

  const destination = match[1].trim().replace(/^(["'])(.*)\1$/, "$2");
  const next = URL.parse(destination, current);
  if (!next || next.protocol !== "https:" || next.origin !== current.origin) return null;
  if (next.username || next.password) return null;
  if (next.pathname === current.pathname && next.search === current.search) return null;
  next.hash = "";
  return next;
}

function unique(values: string[], limit: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const text = clean(value);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text.slice(0, 160));
    if (out.length >= limit) break;
  }
  return out;
}

type WithParent = { parent?: WithParent | null };
type FieldNode = { tagName?: string; attribs?: Record<string, string | undefined> };

function within(root: { get: (index: number) => unknown }, el: WithParent): boolean {
  const rootNode = root.get(0);
  if (!rootNode) return false;
  let current: WithParent | null = el;
  while (current) {
    if (current === rootNode) return true;
    current = current.parent ?? null;
  }
  return false;
}

function isField(el: FieldNode): boolean {
  const tag = el.tagName?.toLowerCase();
  if (tag === "textarea" || tag === "select") return true;
  if (tag !== "input") return false;
  const type = (el.attribs?.type ?? "text").toLowerCase();
  return FIELD_TYPES.has(type);
}

function absoluteHttps(base: string, raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  try {
    const url = new URL(raw.trim(), base);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function extractFeatures(
  page: PageCapture,
  renderedText?: string,
  originalHtml?: string,
): FeatureVector {
  const $ = cheerio.load(page.html);
  const scriptSrcs = $("script[src]")
    .map((_, el) => $(el).attr("src") ?? "")
    .get();
  const iframeSrcs = $("iframe")
    .map((_, el) => $(el).attr("src") ?? "")
    .get();
  const inlineScripts = $("script:not([src])")
    .map((_, el) => $(el).html()?.slice(0, 500) ?? "")
    .get()
    .slice(0, 20);
  const probe = [...scriptSrcs, ...iframeSrcs, ...inlineScripts].join("\n");

  const classHero = $("[class*='hero' i], [id*='hero' i]")
    .filter((_, el) => clean($(el).text()).length > 40)
    .first();
  const header = $("header").first();
  const mainFirst = $("main section, main > div, body > section").first();
  const heroRoot = classHero.length
    ? classHero
    : header.find("h1").length
      ? header
      : mainFirst.length
        ? mainFirst
        : header.length
          ? header
          : $("body");

  const videoInHero = heroRoot.find("video").length > 0;
  const heroImages = unique(
    heroRoot
      .find("img")
      .map((_, el) => $(el).attr("alt") ?? "")
      .get(),
    8,
  );

  const pageText = stripNonContentAndReadText($);

  const heading = $("h1").first();
  const subtitleSelector = "p,h2,[class*=subtitle i],[class*=subhead i]";
  const sibling = heading.nextAll(subtitleSelector).first();
  const subtitle = clean(
    (sibling.length ? sibling : heading.parent().find(subtitleSelector).first()).text(),
  ).slice(0, 260);
  const h1 = unique(
    $("h1")
      .map((_, el) => $(el).text())
      .get(),
    4,
  );
  const h2 = unique(
    $("h2")
      .map((_, el) => $(el).text())
      .get(),
    8,
  );
  const heroH1 = unique(
    heroRoot
      .find("h1")
      .map((_, el) => $(el).text())
      .get(),
    3,
  );

  const ctaNodes = $("a, button, input[type='submit'], [role='button']");
  const ctas: { text: string; in_hero: boolean }[] = [];
  ctaNodes.each((_, el) => {
    const node = $(el);
    const text = clean(node.attr("value") || node.attr("aria-label") || node.text());
    if (!text || text.length > 80) return;
    if (!CTA_RE.test(text)) return;
    const inHero = within(heroRoot, el);
    ctas.push({ text, in_hero: inHero });
  });
  const dedupedCtas = unique(
    ctas.map((item) => `${item.in_hero ? "1" : "0"}|${item.text}`),
    16,
  ).map((packed) => {
    const [flag, ...rest] = packed.split("|");
    return { text: rest.join("|"), in_hero: flag === "1" };
  });

  const forms: FormSnapshot[] = [];
  $("form").each((_, el) => {
    const form = $(el);
    const fields = form
      .find("input, select, textarea")
      .toArray()
      .filter((field) => isField(field));
    const labels = unique(
      fields.map((field) => {
        const node = $(field);
        const id = node.attr("id");
        const fromLabel = id
          ? clean(
              $("label")
                .filter((_, label) => $(label).attr("for") === id)
                .first()
                .text(),
            )
          : "";
        return (
          fromLabel ||
          node.attr("placeholder") ||
          node.attr("aria-label") ||
          node.attr("name") ||
          ""
        );
      }),
      8,
    );
    const submit = clean(
      form.find("button, input[type='submit']").first().attr("value") ||
        form.find("button").first().text() ||
        "",
    );
    forms.push({
      fields: fields.length,
      labels,
      submit: submit || null,
      in_hero: within(heroRoot, el),
    });
  });

  const heroText = clean(heroRoot.text()).slice(0, 1800);
  const words = pageText.split(" ").filter(Boolean);
  const emDashes = (pageText.match(/—/g) ?? []).length;
  const lower = pageText.toLowerCase();
  const aiPhrases = ["delve", "leverage", "synergize", "optimize your experience"].filter(
    (phrase) => lower.includes(phrase),
  );
  const genericAdjectives = [
    "amazing",
    "innovative",
    "cutting-edge",
    "уникальн",
    "инновацион",
  ].filter((phrase) => lower.includes(phrase));

  const digits = (value: string) => value.replace(/\D/g, "");
  const phones = (pageText.match(/\+?\d[\d\s().-]{8,}\d/g) ?? []).filter(
    (item) => digits(item).length >= 10,
  );
  const emails = pageText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? [];
  const logoImages = $("img").filter((_, el) => {
    const hint = `${$(el).attr("class") ?? ""} ${$(el).attr("alt") ?? ""} ${$(el).attr("src") ?? ""}`;
    return /logo|brand|клиент|partner/i.test(hint);
  }).length;

  const chat = CHAT_RULES.filter((rule) => rule.re.test(probe)).map((rule) => rule.name);
  const stickyHint =
    /position\s*:\s*(sticky|fixed)|class="[^"]*(sticky|fixed-bottom|bottom-bar)/i.test(
      page.html.slice(0, 200_000),
    );
  const popupHint = /exit-intent|pop-?up|modal-dialog/i.test(page.html.slice(0, 200_000));
  const thin = (renderedText ?? pageText).length < MIN_PAGE_TEXT_LENGTH;

  const notes = [
    "LCP не измерялся: нет браузерного рендера. Есть только TTFB и время скачивания HTML. Не подставляй абсолютный CR из таблицы LCP как факт скорости.",
    "Контраст текста не наблюдаем без отрисовки.",
    "Подсказки (логотипы, sticky, popup, чат) — эвристики по HTML. Если в тексте и разметке паттерна нет, слот «не наблюдаемо», без штрафа.",
  ];
  if (page.redirectCount > 0) {
    notes.push(`Был редирект. Исходный URL сохранён, фактический: ${page.finalUrl}`);
  }
  if (page.usedNoscript) {
    notes.push(
      "Сайт предложил версию без JavaScript. Оцени только её содержимое. Обычная версия может отличаться.",
    );
  }
  if (thin)
    notes.push("Видимого текста почти нет: вероятна страница, которую рисует только JavaScript.");
  if (!heroH1.length && h1.length)
    notes.push("H1 есть на странице, но не внутри первого блока-кандидата на hero.");

  const heroForm = forms.find((form) => form.in_hero) ?? null;
  // For pages where Chromium is unavailable, keep candidates separate from visibility evidence.
  let staticZones: FeatureVector["staticZones"];
  if (reportV2Enabled()) {
    const consent = $(
      '[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[role="dialog"]',
    ).filter((_, el) => /cookie|куки/i.test($(el).text()) && $(el).find("button").length > 0);
    const top = $("header,[role=banner],.header").first();
    const first = $("main > section, main > div, main article, body > section, [class~=hero]")
      .filter((_, el) => !within(top, el) && !within(consent, el) && !!clean($(el).text()))
      .first();
    const root = first.length ? first : $("main").first();
    const labels = (zone: typeof top) =>
      unique(
        zone
          .find("a,button,[role=button],input[type=submit]")
          .filter((_, el) => !within(consent, el))
          .map((_, el) => clean($(el).attr("value") || $(el).text()).slice(0, 100))
          .get(),
        20,
      );
    const content = root.clone();
    content
      .find('header,[role=banner],[id*="cookie" i],[class*="cookie" i],[id*="consent" i]')
      .remove();
    staticZones = {
      headerCtas: labels(top),
      heroCtas: labels(content),
      heroText: clean(content.text()).slice(0, 1600),
      hasConsentBanner: !!consent.length,
    };
  }
  const previewRaw =
    $('meta[property="og:image"]').attr("content") ||
    $('meta[name="og:image"]').attr("content") ||
    $('meta[name="twitter:image"]').attr("content");

  return {
    ...(staticZones && { staticZones }),
    requested_url: page.requestedUrl,
    final_url: page.finalUrl,
    redirect_count: page.redirectCount,
    http_status: page.status,
    ttfb_ms: page.ttfbMs,
    html_download_ms: page.downloadMs,
    html_bytes: page.htmlBytes,
    title: clean($("title").first().text()).slice(0, 180),
    meta_description: clean($('meta[name="description"]').attr("content")).slice(0, 300),
    language: siteLanguage($("html").attr("lang") ?? null, renderedText || pageText),
    subtitle,
    social_proof:
      /\b(logos|reviews|companies|trusted|testimonials)\b|отзыв|доверяют|логотипы|компаний/i.test(
        [
          renderedText,
          ...$("body, body *")
            .contents()
            .filter((_, node) => node.type === "text")
            .map((_, node) => $(node).text())
            .get(),
          ...heroImages,
        ].join(" "),
      ),
    tracking_status: detectTracking(page.html + "\n" + (originalHtml ?? "")),
    viewport: $('meta[name="viewport"]').attr("content") ?? null,
    viewport_present: $('meta[name="viewport"]').length > 0,
    h1,
    h2,
    hero: {
      text_excerpt: heroText,
      h1: heroH1,
      cta_texts: dedupedCtas.filter((item) => item.in_hero).map((item) => item.text),
      has_h1: heroH1.length > 0,
      has_cta: dedupedCtas.some((item) => item.in_hero),
      image_alts: heroImages,
      has_video: videoInHero || /youtube|vimeo|wistia/i.test(iframeSrcs.join(" ")),
      has_form: Boolean(heroForm),
      form_fields: heroForm ? heroForm.fields : null,
    },
    ctas: dedupedCtas,
    cta_count: dedupedCtas.length,
    hero_cta_count: dedupedCtas.filter((item) => item.in_hero).length,
    forms: forms.slice(0, 4),
    trust: {
      has_phone: phones.length > 0 || $("a[href^='tel:']").length > 0,
      has_email: emails.length > 0 || $("a[href^='mailto:']").length > 0,
      has_legal_entity:
        /(?:^|[^\p{L}\p{N}])(?:ооо|оао|пао|зао|ао|ип|инн|огрн|llc|inc)(?=[^\p{L}\p{N}]|$)/iu.test(
          pageText,
        ),
      review_mentions: /отзыв|testimonial|review|кейс клиент/i.test(pageText),
      logo_images: logoImages,
      rating_hint: /★|⭐|рейтинг|stars?|trustpilot/i.test(pageText),
      g2_or_capterra: /g2\.com|capterra|g2 crowd/i.test(`${pageText}\n${probe}`),
      press_hint: /as seen|сми|forbes|vc\.ru|рбк|коммерсант/i.test(pageText),
    },
    chat_widget_hints: chat,
    sticky_hint: stickyHint,
    popup_hint: popupHint,
    preview_image: absoluteHttps(page.finalUrl, previewRaw),
    copy: {
      word_count: words.length,
      em_dash_per_100_words: words.length ? Math.round((emDashes / words.length) * 1000) / 10 : 0,
      ai_phrase_hits: aiPhrases,
      generic_adjective_hits: genericAdjectives,
    },
    text_excerpt: renderedText ?? pageText,
    thin_html: thin,
    lcp: "не наблюдаемо",
    text_contrast: "не наблюдаемо",
    notes,
  };
}

export function signalsFromFeatures(features: FeatureVector) {
  const trust: string[] = [];
  if (features.trust.has_phone) trust.push("телефон");
  if (features.trust.has_email) trust.push("почта");
  if (features.trust.has_legal_entity) trust.push("юр. лицо");
  if (features.trust.review_mentions) trust.push("отзывы");
  if (features.trust.logo_images >= 4) trust.push("полоска логотипов");
  if (features.trust.rating_hint) trust.push("рейтинг");
  if (features.trust.g2_or_capterra) trust.push("G2 или Capterra");
  if (features.trust.press_hint) trust.push("упоминания СМИ");

  return {
    final_url: features.final_url,
    redirected: features.redirect_count > 0,
    ttfb_ms: features.ttfb_ms,
    download_ms: features.html_download_ms,
    html_bytes: features.html_bytes,
    viewport: features.viewport_present,
    h1: features.h1[0] ?? null,
    cta_above_fold: features.cta_count === 0 ? null : features.hero_cta_count > 0,
    cta_count: features.cta_count,
    hero_cta_count: features.hero_cta_count,
    form_fields: features.forms.map((form) => form.fields),
    trust,
    chat_widgets: features.chat_widget_hints,
    thin_html: features.thin_html,
  };
}
