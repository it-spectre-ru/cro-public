import { sellingPoints } from "./constants.ts";
import { z } from "zod";
import type { Locale } from "../../i18n/constants.ts";
import type { Screen } from "../../lib/predict-types.ts";
import type { FeatureVector } from "../scraping/extract.server.ts";
import { geoFor, models, profile, trackingProfile } from "./profiles.ts";

const observations = z.strictObject({
  h1Visible: z.boolean(),
  heroCtas: z.array(z.string()),
  headerCtas: z.array(z.string()),
  trust: z.array(z.string()),
  indirectTrust: z.array(z.string()),
  primaryClear: z.boolean(),
  coverage: z.number().min(0).max(1),
});
export const VisionSchema = z.strictObject({
  businessModel: z.enum(models),
  geoProfile: z.enum(["RU_CIS", "GLOBAL"]),
  guestCheckout: z.boolean(),
  offerClarityGrade: z.enum(["strong", "partial", "weak", "missing"]),
  product: z.string(),
  benefit: z.string(),
  specifics: z.string(),
  desktop: observations,
  mobile: observations,
});
export type Vision = z.infer<typeof VisionSchema>;
export const keys = ["offer", "trust", "cta", "mobile", "tracking"] as const;
export type CriterionId = (typeof keys)[number];
type Points = 0 | 6 | 13 | 20;
export function speed(lcp: number | null): Points {
  return lcp === null || !Number.isFinite(lcp) || lcp <= 0 || lcp > 4000
    ? 0
    : lcp < 2000
      ? 20
      : lcp <= 2500
        ? 13
        : 6;
}
function criterion(score: Points, evidence: string[], caption: string) {
  const status = ({ 0: "critical", 6: "weak", 13: "partial", 20: "strong" } as const)[score];
  return { score, maxScore: 20 as const, status, evidence, caption };
}
const compact = (v: string[]) => [
  ...new Set(v.map((x) => x.trim()).filter((x) => x && x.length <= 160)),
];
export function assess(
  f: Pick<
    FeatureVector,
    "final_url" | "title" | "language" | "h1" | "subtitle" | "text_excerpt" | "staticZones"
  > & { hero: Pick<FeatureVector["hero"], "h1" | "cta_texts"> },
  screens: Screen[],
  raw: unknown,
  sourceSignals: string[],
  locale: Locale,
) {
  const vision = VisionSchema.parse(raw);
  const t = (ru: string, en: string) => (locale === "ru" ? ru : en);
  const model = vision.businessModel;
  const pageText = [
    f.text_excerpt,
    ...screens.flatMap((s) => s.observationData?.pageBenefits ?? []),
  ]
    .join(" ")
    .replace(/\s+/g, " ");
  const pageBenefits = sellingPoints
    .flatMap((pattern) => pageText.match(pattern)?.[0] ?? [])
    .filter((point) => model !== "b2b_saas" || !/доставка|delivery/i.test(point));
  const before = new Set([
    ...sourceSignals,
    ...screens.flatMap((s) => s.observationData?.signals ?? []),
  ]);
  const after = screens.flatMap((s) => s.observationData?.afterConsent ?? []);
  const signals = new Set([...before, ...after]);
  const geo = geoFor(
    f.final_url,
    [
      f.title,
      f.text_excerpt,
      ...screens.map((s) =>
        [s.observationData?.header.text, s.observationData?.hero.text].join(" "),
      ),
    ].join(" "),
    [...signals],
  );
  const dict = profile(model, locale, f.language, vision.guestCheckout);
  const cardPurchase =
    model === "ecommerce" && screens.some((s) => s.observationData?.store?.purchase);
  const devices = screens.map((s) => {
    const d = s.observationData;
    const v = vision[s.device];
    const matches = (list: string[], x: string) =>
      list.some((v) => v.trim().toLowerCase() === x.trim().toLowerCase());
    const relevant = (x: string) => !d || !matches(d.cookieBanner.buttons, x);
    const inHeader = (label: string) =>
      d && matches(d.header.ctas, label) && !matches(d.hero.ctas, label);
    const store = model === "ecommerce" ? d?.store : undefined;
    const purchase = store?.purchase;
    const heroCtas = compact([
      ...(purchase ? [purchase.text] : []),
      ...compact(v.heroCtas).filter(
        (x) => relevant(x) && !inHeader(x) && (!d?.hero.positions || matches(d.hero.ctas, x)),
      ),
    ]);
    const headerCtas = compact([
      ...(store?.search ? [t("Поиск", "Search")] : []),
      ...(store?.cart ? [t("Корзина", "Cart")] : []),
      ...v.headerCtas,
      ...v.heroCtas.filter(inHeader),
      ...(d?.header.ctas.filter((x) =>
        /звонок|перезвон|call.?back|request a quote|обсудить проект/i.test(x),
      ) ?? []),
    ]).filter(relevant);
    const badges =
      d?.header.ctas.filter((x) =>
        /\d[.,]\d.*(?:Яндекс Карты|Google Reviews|2ГИС|Trustpilot)/i.test(x),
      ) ?? [];
    const proof = compact(v.trust.length ? v.trust : badges);
    const indirect = compact([
      ...v.indirectTrust,
      ...(d?.header.phone && /8[\s(-]*800/.test(d.header.text ?? "")
        ? [t("Телефон", "Phone")]
        : []),
    ]);
    const coverage = Math.round(Math.max(d?.coverage ?? 0, v.coverage) * 10000) / 10000;
    const action = heroCtas.length
      ? heroCtas.join(" · ")
      : headerCtas.length
        ? t("Только шапка", "Header only") + " · " + headerCtas.join(" · ")
        : t("Целевое действие не видно", "No visible action");
    const trust = proof.length
      ? proof.join(" · ")
      : indirect.length
        ? t("Косвенные признаки", "Indirect signals") + " · " + indirect.join(" · ")
        : t("Видимых маркеров доверия нет", "No visible trust markers");
    return {
      device: s.device,
      positions: heroCtas.map((text) => ({
        text,
        yPx:
          (purchase?.text === text ? purchase.yPx : undefined) ??
          d?.hero.positions?.find((v) => matches([v.text], text))?.yPx ??
          Math.round((s.regions.find((r) => matches([r.text], text))?.y ?? 0) * s.height),
      })),
      heroCtas,
      headerCtas,
      proof,
      indirect,
      coverage,
      primaryClear: cardPurchase ? !!purchase && !!store?.search && !!store.cart : v.primaryClear,
      h1Visible: v.h1Visible && (!d || !!d.hero.h1),
      action,
      trust,
    };
  });
  const mobile = devices.find((d) => d.device === "mobile");
  const available = screens.map((s) => s.observationData?.hero).filter((h) => !!h);
  const h1 = available.find((h) => h.h1)?.h1 || f.hero.h1[0] || f.h1[0] || "";
  const subheadline =
    available.find((h) => h.subheadline)?.subheadline || (!available.length ? f.subtitle : "");
  const headlineVisible = !!h1 && devices.some((d) => d.h1Visible);
  const existingHeroCtas = compact([
    ...devices.flatMap((d) => d.heroCtas),
    ...available.flatMap((h) => h.ctas),
    ...(!available.length ? (f.staticZones?.heroCtas ?? f.hero.cta_texts) : []),
  ]);
  const visibleHeroCtas = compact(devices.flatMap((d) => d.heroCtas));
  const heroText = [h1, subheadline, ...available.map((h) => h.text)]
    .join(" ")
    .toLowerCase()
    .replace(/\s+/g, " ");
  const quote = (s: string) =>
    s.trim() && heroText.includes(s.trim().toLowerCase()) ? s.trim() : "";
  const product = quote(vision.product),
    benefit = quote(vision.benefit),
    specifics = quote(vision.specifics);
  const grade = !headlineVisible
    ? "missing"
    : !product || vision.offerClarityGrade === "weak"
      ? "weak"
      : benefit && product !== benefit && vision.offerClarityGrade === "strong"
        ? "strong"
        : "partial";
  const offer = ({ missing: 0, weak: 6, partial: 13, strong: 20 } as const)[grade];
  const proof = devices.filter((d) => d.proof.length);
  const trust =
    proof.length === 2 ? 20 : proof.length ? 13 : devices.some((d) => d.indirect.length) ? 6 : 0;

  const actions = devices.filter((d) => d.heroCtas.length);
  const cta =
    actions.length === 2
      ? mobile && mobile.coverage <= 0.15 && actions.every((d) => d.primaryClear)
        ? 20
        : 13
      : devices.some((d) => d.heroCtas.length || d.headerCtas.length)
        ? 6
        : 0;
  const lcp = screens.find((s) => s.device === "mobile")?.lcpMs ?? null;
  const hasConsentBanner =
    screens.some((s) => s.observationData?.cookieBanner.visible) ||
    (!available.length && !!f.staticZones?.hasConsentBanner);
  const tracking = trackingProfile(geo, model);
  const tags = tracking.rows.map((name) => ({
    name,
    found: signals.has(name),
    pre: before.has(name),
    post: after.includes(name),
  }));
  const consentMeasured = screens.some((s) => s.observationData?.consentClicked);
  const addedAfterConsent = tracking.rows.filter((name) => signals.has(name) && !before.has(name));
  const detected = tags.filter((r) => r.found).map((r) => r.name);
  const phone = screens.some((s) => s.observationData?.header.phone);
  const callMissing =
    geo === "RU_CIS" &&
    phone &&
    !signals.has("Calltouch / Roistat") &&
    !signals.has("Mango / CoMagic");
  const points = trackingPoints(tracking, detected, hasConsentBanner, consentMeasured);
  const missing = t("Нет снимков для проверки", "No captures available");
  const criteria = {
    offer: criterion(
      offer,
      headlineVisible ? [h1, ...[product, benefit, specifics].filter(Boolean)] : [],
      !devices.length
        ? missing
        : !offer
          ? t("На первом экране не видно главного заголовка", "No visible H1")
          : offer === 6
            ? t("Заголовок не объясняет продукт", "Product unclear")
            : offer === 13
              ? t("Продукт понятен, выгоду стоит уточнить", "Product clear, benefit needs detail")
              : t("Есть продукт и конкретная выгода", "Product and benefit visible"),
    ),
    trust: criterion(
      trust,
      devices.flatMap((d) =>
        (d.proof.length ? d.proof : d.indirect).map((x) => d.device + " · " + x),
      ),
      !devices.length
        ? missing
        : trust === 20
          ? t("На обоих устройствах", "Visible on both devices")
          : trust === 13
            ? t(
                proof[0].device === "desktop" ? "Подтверждено на ПК" : "Подтверждено на телефоне",
                "Confirmed on " + proof[0].device,
              )
            : trust === 6
              ? t("Только косвенные признаки", "Indirect signals only")
              : t("До прокрутки не распознаны отзывы или рейтинг", "No markers above the fold"),
    ),
    cta: criterion(
      cta,
      devices.flatMap((d) => [...d.heroCtas, ...d.headerCtas].map((x) => d.device + " · " + x)),
      !devices.length
        ? missing
        : cardPurchase
          ? cta === 20
            ? t(
                "Цена и покупка видны на обоих экранах",
                "Price and purchase visible on both screens",
              )
            : t(
                "Можно купить из карточки. Проверьте поиск, корзину и видимость кнопки",
                "Product action found. Check search and cart on both screens",
              )
          : cta === 20
            ? t("Главное действие видно на обоих экранах", "Clear on both screens")
            : cta === 13
              ? mobile && mobile.coverage > 0.15
                ? t("Перекрыто на телефоне", "Mobile overlay") +
                  " · " +
                  Math.round(mobile.coverage * 100) +
                  "%"
                : t("Главное действие не выделено", "No clear primary action")
              : cta === 6
                ? t(
                    "Кнопка видна только в шапке или на одном устройстве",
                    "Header only or one device",
                  )
                : t("До прокрутки не распознана целевая кнопка", "No action above the fold"),
    ),
    mobile: criterion(
      speed(lcp),
      lcp && lcp > 0 ? [lcp + " ms"] : [],
      !lcp ? t("Нет данных о загрузке", "Measurement unavailable") : lcp + " " + t("мс", "ms"),
    ),
    tracking: criterion(
      points,
      [...detected, ...(hasConsentBanner ? [t("Баннер cookies", "Consent banner")] : [])],
      points === 20
        ? t("Найдены инструменты аналитики и учёта рекламы", "Analytics, ads and advanced signals")
        : points === 13
          ? t("Аналитика и рекламный пиксель", "Analytics and ad pixel")
          : points === 6
            ? hasConsentBanner && !detected.length
              ? t("Теги могут зависеть от согласия", "Tags may require consent")
              : t("Неполный набор сигналов", "Incomplete signals")
            : t("Сигналы не обнаружены", "No tracking signals detected"),
    ),
  };
  const sum = keys.reduce((total, k) => total + criteria[k].score, 0);
  const score = points === 0 ? Math.min(65, sum) : sum;
  const cap =
    points === 0
      ? t(
          "Максимальная оценка в этом случае — 65/100. На странице не обнаружены признаки аналитики. Перед увеличением расходов на рекламу проверьте, фиксируются ли обращения",
          "Score capped at 65/100. No tracking signals were detected. Check that inquiries are recorded before increasing ad spend.",
        )
      : "";
  const verifiedIssues = keys
    .filter(
      (k) =>
        criteria[k].score < 20 &&
        (k === "tracking" || (k === "mobile" ? !!mobile : devices.length > 0)),
    )
    .sort((a, b) => criteria[a].score - criteria[b].score);
  const primary = verifiedIssues[0];
  const summary =
    cap ||
    (primary
      ? criteria[primary].caption
      : sum === 100
        ? t("Все пять критериев подтверждены.", "All five checks passed.")
        : t("Часть измерений недоступна.", "Some measurements are unavailable."));
  return {
    summary,
    pageBenefits,
    version: 2 as const,
    auditedAt: new Date().toISOString().slice(0, 10),
    url: f.final_url,
    title: f.title,
    lcp,
    language: f.language,
    locale,
    businessModel: model,
    geoProfile: geo,
    grade,
    guestCheckout: vision.guestCheckout,
    ...dict,
    hero: { h1, subheadline, existingHeroCtas, visibleHeroCtas },
    devices,
    hasConsentBanner,
    consentMeasured,
    addedAfterConsent,
    tags,
    phone,
    callMissing,
    criteria,
    score,
    cap,
    verifiedIssues,
  };
}
export type Assessment = ReturnType<typeof assess>;

export function trackingPoints(
  stack: ReturnType<typeof trackingProfile>,
  detected: string[],
  banner: boolean,
  clicked: boolean,
): Points {
  if (detected.includes(stack.analytics) && stack.pixels.some((name) => detected.includes(name)))
    return stack.advanced.some((name) => detected.includes(name)) ? 20 : 13;
  return detected.length || (banner && !clicked) ? 6 : 0;
}
