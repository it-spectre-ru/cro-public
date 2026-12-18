import { z } from "zod";
import { keys, type Assessment, type CriterionId } from "./assessment.ts";
import { getSegment } from "../../lib/benchmarks.ts";
import type {
  ExtendedAudit,
  GatedReport,
  PublicReport,
  Screen,
  ZoneId,
  ZoneStatus,
} from "../../lib/predict-types.ts";

export const ReportCopySchema = z.strictObject({
  category: z.string(),
  goal: z.string(),
  segment: z.string(),
  variants: z.array(
    z.strictObject({
      headline: z.string(),
      subtitle: z.string(),
      cta: z.string(),
      evidence: z.string(),
    }),
  ),
  experiments: z.array(
    z.strictObject({
      issue: z.enum(keys),
      hypothesis: z.string(),
      effort: z.enum(["low", "medium", "high"]),
    }),
  ),
});
export type ReportCopy = z.infer<typeof ReportCopySchema>;
const mockup = /макет|визуализац|эскиз|mockup|preview|sketch/i;
const intents = [
  /каталог|ассортимент|коллекци|catalog|browse|collection/i,
  /консультац|проконсульт|связаться|обсудить|звонок|перезвон|позвон|consult|contact|call|discuss/i,
  /рассчит|посчитат|расч[её]т|смет|стоимост|цен[ауые]|калькулят|quote|estimat|pric/i,
  mockup,
  /образец|образц|sample/i,
  /фактур|материал|finish|texture/i,
  /корзин|cart|basket/i,
  /купить|покупк|buy|purchase/i,
  /демо|демонстрац|demo/i,
  /запис|брони|book|appointment/i,
  /попроб|триал|trial|try/i,
  /регистр|аккаунт|sign.?up|account|register/i,
  /аудит|audit/i,
  /предложени|\bproposal\b|кп/i,
  /врем|слот|time/i,
  /товар|product/i,
  /возможност|feature/i,
];
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export function sameAction(a: string, b: string) {
  return normalize(a) === normalize(b) || intents.some((re) => re.test(a) && re.test(b));
}
export function availableActions(a: Assessment) {
  return a.actions.filter((cta) => !a.hero.existingHeroCtas.some((old) => sameAction(old, cta)));
}
export function copyContext(a: Assessment) {
  return {
    business_model: a.businessModel,
    geo_profile: a.geoProfile,
    funnel_stages: a.stages,
    forbidden_terms: a.forbidden,
    hero: a.hero,
    allowed_ctas: availableActions(a),
    verified_issues: a.verifiedIssues.map((id) => ({ id, ...a.criteria[id] })),
    controls: a.verifiedIssues.length ? [] : keys,
    devices: a.devices,
  };
}
const topics: Record<CriterionId, RegExp> = {
  offer: /заголов|оффер|выгод|продукт|предложен|h1|headline|offer|benefit|product/i,
  cta: /кноп|призыв|действи|меню|баннер|перекрыт|cta|button|action|menu|banner|overlay/i,
  trust: /довер|рейтинг|отзыв|доказательств|логотип|бейдж|trust|rating|review|proof|logo|badge/i,
  mobile: /lcp|загруз|скорост|отрисов|мобильн|load|speed|mobile|render/i,
  tracking:
    /событи|трекинг|аналитик|метрик|пиксел|сч[её]тчик|звонк|вызов|тег|event|tracking|analytics|pixel|tag|ga4|gtm/i,
};
export function validateCopy(a: Assessment, raw: unknown) {
  const copy = ReportCopySchema.parse(raw);
  const fail = (msg: string): never => {
    throw new Error(msg);
  };
  const text = [
    copy.goal,
    copy.category,
    ...copy.variants.flatMap((v) => Object.values(v)),
    ...copy.experiments.map((e) => e.hypothesis),
  ].join(" ");
  if (
    a.forbidden.some((term) =>
      new RegExp(
        "(?<![\\p{L}\\p{N}])" +
          term +
          (term === "SAL" || term === "SQL" ? "(?![\\p{L}\\p{N}])" : ""),
        "iu",
      ).test(text),
    )
  )
    fail("Forbidden terminology");
  if (
    !copy.goal.trim() ||
    !copy.category.trim() ||
    copy.variants.length !== 2 ||
    copy.experiments.length !== 4
  )
    fail("Incomplete copy");
  if (
    /[%％]|лишн\S* пол|пол[еяй]\S* форм|форм[ыау]\s+(?:заявки|заказа)|form fields?|extra fields?/iu.test(
      text,
    )
  )
    fail("Unverified claim");
  const allowed = availableActions(a);
  for (const variant of copy.variants) {
    if (Object.values(variant).some((s) => !s.trim() || s.length > 240) || variant.cta.length > 55)
      fail("Invalid variant");
    if (a.hero.existingHeroCtas.some((old) => sameAction(variant.cta, old))) fail("Existing CTA");
    if (allowed.length >= 2 && /^(ru|en)$/.test(a.language) && !allowed.includes(variant.cta))
      fail("Unknown CTA");
  }
  const [first, second] = copy.variants;
  if (sameAction(first.cta, second.cta)) fail("Duplicate CTA");
  const promises = intents.filter((re) => re.test(second.subtitle));
  if (
    !(
      promises.some((re) => re.test(second.cta)) ||
      normalize(second.subtitle).includes(normalize(second.cta))
    ) ||
    (mockup.test(second.subtitle) && !mockup.test(second.cta))
  )
    fail("CTA B promise mismatch");
  if (new Set(copy.experiments.map((e) => normalize(e.hypothesis))).size !== 4)
    fail("Duplicate experiment");
  for (const e of copy.experiments) {
    if (a.verifiedIssues.length && !a.verifiedIssues.includes(e.issue)) fail("Unknown issue");
    if (/(?:cookie|куки)/iu.test(e.hypothesis) && !a.hasConsentBanner)
      fail("Unobserved cookie banner");
    if (
      !topics[e.issue].test(e.hypothesis) ||
      e.hypothesis.length > 140 ||
      /пол(?:я|ей|е)\b|\bform\b|форм[ауые]\s|форм[ауые]$/iu.test(e.hypothesis)
    )
      fail("Unsupported experiment");
  }
  const sum = keys.reduce((total, id) => {
    const c = a.criteria[id];
    if (
      ![0, 6, 13, 20].includes(c.score) ||
      c.maxScore !== 20 ||
      (c.score > 0 && !c.evidence.some((x) => x.trim()))
    )
      fail("Missing evidence");
    return total + c.score;
  }, 0);
  if (
    !!a.cap !== (a.criteria.tracking.score === 0) ||
    a.score !== Math.min(sum, a.criteria.tracking.score === 0 ? 65 : 100)
  )
    fail("Score mismatch");
  return copy;
}

export function funnelMetric(a: Assessment, id: CriterionId) {
  const last = a.stages.length - 1;
  const start = id === "tracking" ? last - 1 : 0;
  return a.stages[start] + " → " + a.stages[start + 1];
}

export function buildForecast(a: Assessment, copy: ReportCopy, screens: Screen[]) {
  const ru = a.locale === "ru";
  const names = ru
    ? {
        offer: "Оффер",
        cta: "Действие",
        trust: "Доверие",
        mobile: "Мобильная скорость",
        tracking: "Трекинг",
      }
    : {
        offer: "Offer",
        cta: "Action",
        trust: "Trust",
        mobile: "Mobile speed",
        tracking: "Tracking",
      };
  const status: Record<string, ZoneStatus> = {
    strong: "good",
    partial: "neutral",
    weak: "risk",
    critical: "bad",
  };
  const mapping: Record<ZoneId, CriterionId> = {
    hero: "offer",
    trust: "trust",
    cta: "cta",
    tech: "mobile",
  };
  const zones = (Object.keys(mapping) as ZoneId[]).map((id) => {
    const k = mapping[id],
      c = a.criteria[k];
    return {
      id,
      title: names[k],
      status: status[c.status],
      label: c.score + " / 20",
      diagnosis: c.caption,
    };
  });
  const summary = a.summary;
  const public_report: PublicReport = {
    locale: a.locale,
    category_label: copy.category,
    summary,
    readiness_score: a.score,
    band: a.score >= 80 ? "high" : a.score >= 60 ? "medium" : "low",
    zones,
    paywall_hook: ru
      ? "Какие изменения проверить в первую очередь?"
      : "Which changes should you test first?",
  };
  const reviewed = screens.map((s) => {
    const d = a.devices.find((x) => x.device === s.device)!;
    return { ...s, observation: d.action + " · " + d.trust, focus: -1 };
  });
  const blocks = copy.experiments.map((e) => ({
    title: names[e.issue],
    evidence: a.criteria[e.issue].evidence.join(" · ") || a.criteria[e.issue].caption,
    friction: a.criteria[e.issue].caption,
    example: e.hypothesis,
  }));
  const { variants, ...details } = copy;
  const extended: ExtendedAudit = {
    assessment: a,
    copy: details,
    variants,
    screens: reviewed,
    comparison: "",
    brief: {
      goal: copy.goal,
      metric: a.stages.join(" → "),
      finding: summary,
      blocks,
      segment: a.businessModel === "ecommerce" ? getSegment(copy.segment) : undefined,
    },
  };
  const gated: GatedReport = {
    extended,
    fixes: copy.experiments.map((e, i) => ({
      change: e.hypothesis,
      pattern: blocks[i].friction,
      expected_lift: "",
      do_not: "",
      priority: {
        effort: e.effort,
        impact: a.criteria[e.issue].score <= 6 ? "high" : "medium",
        owner:
          e.issue === "tracking" || e.issue === "mobile"
            ? ru
              ? "Разработка"
              : "Engineering"
            : ru
              ? "Маркетинг"
              : "Marketing",
        evidence: blocks[i].evidence,
        check: funnelMetric(a, e.issue),
      },
    })),
    antipatterns: [],
    revenue_note: "",
  };
  return { public_report, gated, internal_reasoning: [] as string[] };
}
