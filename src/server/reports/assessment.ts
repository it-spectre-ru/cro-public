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
      : lcp < 2500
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
  f: FeatureVector,
  screens: Screen[],
  raw: unknown,
  sourceSignals: string[],
  locale: Locale,
) {
  const vision = VisionSchema.parse(raw);
  const t = (ru: string, en: string) => (locale === "ru" ? ru : en);
  const model = vision.businessModel;
  const before = new Set([
    ...sourceSignals,
    ...screens.flatMap((s) => s.observationData?.signals ?? []),
  ]);
  const after = screens.flatMap((s) => s.observationData?.afterConsent ?? []);
  const signals = new Set([...before, ...after]);
  const inferred = geoFor(
    f.final_url,
    [f.title, f.text_excerpt, ...screens.map((s) => s.observationData?.hero.text)].join(" "),
    [...signals],
  );
  const geo =
    inferred === "RU_CIS" || (screens.length && vision.geoProfile === "RU_CIS")
      ? "RU_CIS"
      : "GLOBAL";
  const dict = profile(model, locale, f.language, vision.guestCheckout);
  const devices = screens.map((s) => {
    const d = s.observationData;
    const v = vision[s.device];
    const relevant = (x: string) => !d?.cookieBanner.buttons.includes(x);
    const inHeader = (label: string) =>
      d?.header.ctas.includes(label) && !d.hero.ctas.includes(label);
    const heroCtas = compact(v.heroCtas).filter((x) => relevant(x) && !inHeader(x));
    const headerCtas = compact([...v.headerCtas, ...v.heroCtas.filter(inHeader)]).filter(relevant);
    const proof = compact(v.trust);
    const indirect = compact([
      ...v.indirectTrust,
      ...(d?.header.phone ? [t("Телефон", "Phone")] : []),
    ]);
    const coverage = Math.max(d?.coverage ?? 0, Math.min(1, Math.max(0, v.coverage)));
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
      heroCtas,
      headerCtas,
      proof,
      indirect,
      coverage,
      primaryClear: v.primaryClear,
      h1Visible: v.h1Visible,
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
  const offer = !headlineVisible
    ? 0
    : !product
      ? 6
      : benefit && specifics && subheadline && new Set([product, benefit, specifics]).size === 3
        ? 20
        : 13;
  const proof = devices.filter((d) => d.proof.length);
  const trust =
    proof.length === 2 ? 20 : proof.length ? 13 : devices.some((d) => d.indirect.length) ? 6 : 0;
  const actions = devices.filter((d) => d.heroCtas.length);
  const cta =
    actions.length === 2
      ? mobile && mobile.coverage < 0.15 && actions.every((d) => d.primaryClear)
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
  const tags = tracking.rows.map((name) => ({ name, found: signals.has(name) }));
  const consentMeasured = screens.some((s) => s.observationData?.consentClicked);
  const addedAfterConsent = tracking.rows.filter((name) => signals.has(name) && !before.has(name));
  const detected = tags.filter((r) => r.found).map((r) => r.name);
  const base = signals.has(tracking.analytics);
  const ads = tracking.pixels.some((name) => signals.has(name));
  const phone = screens.some((s) => s.observationData?.header.phone);
  const callMissing =
    geo === "RU_CIS" &&
    phone &&
    !signals.has("Calltouch / Roistat") &&
    !signals.has("Mango / CoMagic");
  const advanced = tracking.advanced.some((name) => signals.has(name));
  const points =
    base && ads
      ? advanced && signals.has("GTM") && !callMissing
        ? 20
        : 13
      : detected.length || hasConsentBanner
        ? 6
        : 0;
  const missing = t("Нет снимков для проверки", "No captures available");
  const criteria = {
    offer: criterion(
      offer,
      headlineVisible ? [h1, ...[product, benefit, specifics].filter(Boolean)] : [],
      !devices.length
        ? missing
        : !offer
          ? t("H1 не виден до сгиба", "No visible H1")
          : offer === 6
            ? t("Заголовок не объясняет продукт", "Product unclear")
            : offer === 13
              ? t("Продукт понятен, выгоду стоит уточнить", "Product clear, benefit needs detail")
              : t("Есть продукт, выгода и конкретика", "Product, benefit and specifics visible"),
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
              : t("Нет маркеров до сгиба", "No markers above the fold"),
    ),
    cta: criterion(
      cta,
      devices.flatMap((d) => [...d.heroCtas, ...d.headerCtas].map((x) => d.device + " · " + x)),
      !devices.length
        ? missing
        : cta === 20
          ? t("Главное действие видно на обоих экранах", "Clear on both screens")
          : cta === 13
            ? mobile && mobile.coverage >= 0.15
              ? t("Перекрыто на телефоне", "Mobile overlay") +
                " · " +
                Math.round(mobile.coverage * 100) +
                "%"
              : t("Главное действие не выделено", "No clear primary action")
            : cta === 6
              ? t("Только шапка или одно устройство", "Header only or one device")
              : t("До сгиба нет целевого действия", "No action above the fold"),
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
        ? t("База, реклама и расширенный трекинг", "Analytics, ads and advanced signals")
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
          "Потолок оценки 65/100: без измеримых конверсий масштабировать трафик небезопасно.",
          "Score capped at 65/100. Scaling traffic without measurable conversions is unsafe.",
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
    version: 2 as const,
    title: f.title,
    language: f.language,
    locale,
    businessModel: model,
    geoProfile: geo,
    guestCheckout: vision.guestCheckout,
    ...dict,
    hero: { h1, subheadline, existingHeroCtas, visibleHeroCtas },
    devices,
    hasConsentBanner,
    consentMeasured,
    addedAfterConsent,
    tags,
    callMissing,
    criteria,
    score,
    cap,
    verifiedIssues,
  };
}
export type Assessment = ReturnType<typeof assess>;
