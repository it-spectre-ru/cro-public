import {
  checkVocabulary,
  editorialCopy,
  sameAction,
  promiseMatches,
  normalize,
  unsupportedExperiment,
} from "./guards.ts";
import { makeSnapshot, snapshotFacts, metric } from "./snapshot.ts";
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

function copySchema(issues: readonly CriterionId[], actions: string[]) {
  return z.strictObject({
    category: z.string(),
    goal: z.string(),
    segment: z.string(),
    variants: z.array(
      z.strictObject({
        headline: z.string(),
        subtitle: z.string(),
        cta: actions.length >= 2 ? z.enum(actions) : z.string(),
        evidence: z.string(),
      }),
    ),
    experiments: z.array(
      z.strictObject({
        issue: z.enum(issues),
        hypothesis: z.string(),
        effort: z.enum(["low", "medium", "high"]),
      }),
    ),
  });
}

export const ReportCopySchema = copySchema(keys, []);
export function generationSchema(a: Assessment) {
  return copySchema(a.verifiedIssues, /^(ru|en)$/.test(a.language) ? availableActions(a) : []);
}
export type ReportCopy = z.infer<typeof ReportCopySchema>;
export { sameAction } from "./guards.ts";
function existing(a: Assessment) {
  return [...a.hero.existingHeroCtas, ...a.devices.flatMap((d) => d.headerCtas)];
}
export function availableActions(a: Assessment) {
  return a.actions.filter((cta) => !existing(a).some((old) => sameAction(old, cta)));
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
    ...snapshotFacts(a),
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
function benefitText(value: string) {
  return normalize(value)
    .replace(/гаранти(?:я|ю|ей|и) (?:от )?производителя/gu, "гарантия производителя")
    .replace(/веломастерск(?:ая|ую|ой)/gu, "веломастерская");
}

function mentionsBenefit(hypothesis: string, benefits: string[]) {
  const text = " " + benefitText(hypothesis) + " ";
  return benefits.some((benefit) => {
    const phrase = benefitText(benefit).replace(/^(?:более|свыше|уже|своя|собственная|наша) /u, "");
    return phrase && text.includes(" " + phrase + " ");
  });
}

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
  checkVocabulary(a.forbidden, text);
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
    if (editorialCopy(variant.headline + " " + variant.subtitle))
      fail("Remove editorial instructions from hero text");
    if (Object.values(variant).some((s) => !s.trim() || s.length > 240) || variant.cta.length > 55)
      fail("Invalid variant");
    if (existing(a).some((old) => sameAction(variant.cta, old))) fail("Existing CTA");
    if (allowed.length >= 2 && /^(ru|en)$/.test(a.language) && !allowed.includes(variant.cta))
      fail("Unknown CTA");
  }
  const [first, second] = copy.variants;
  if (sameAction(first.cta, second.cta)) fail("Duplicate CTA");
  if (!promiseMatches(second.subtitle, second.cta, a.businessModel)) fail("CTA B promise mismatch");
  if (new Set(copy.experiments.map((e) => normalize(e.hypothesis))).size !== 4)
    fail("Duplicate experiment");
  for (const [index, e] of copy.experiments.entries()) {
    if (!a.verifiedIssues.includes(e.issue)) fail("Unknown issue");
    if (/(?:cookie|куки)/iu.test(e.hypothesis) && !a.hasConsentBanner)
      fail("Unobserved cookie banner");
    const field = "experiments[" + index + "].hypothesis";
    if (e.hypothesis.length > 140 || unsupportedExperiment(e.hypothesis))
      fail("Unsupported experiment: " + field + " must be short and avoid forms and fields");
    if (
      !topics[e.issue].test(e.hypothesis) &&
      !(e.issue === "trust" && mentionsBenefit(e.hypothesis, a.pageBenefits ?? []))
    )
      fail("Unsupported experiment: " + field + " must explicitly mention " + e.issue);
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
  return metric(a.stages, id);
}

function publicAssessment(a: Assessment, category: string) {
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
    category_label: category,
    summary,
    readiness_score: a.score,
    band: a.score >= 80 ? "high" : a.score >= 60 ? "medium" : "low",
    zones,
    paywall_hook: ru
      ? "Какие изменения проверить в первую очередь?"
      : "Which changes should you test first?",
  };
  return { public_report, names };
}

export function assessmentOnly(a: Assessment) {
  const { public_report } = publicAssessment(
    a,
    a.locale === "ru" ? "Диагностика страницы" : "Page assessment",
  );
  return {
    public_report: { ...public_report, paywall_hook: "" },
    gated: null,
    internal_reasoning: [],
  };
}

export function buildForecast(a: Assessment, copy: ReportCopy, screens: Screen[]) {
  const { public_report, names } = publicAssessment(a, copy.category);
  const ru = a.locale === "ru";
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
  const { variants } = copy;
  const extended: ExtendedAudit = {
    snapshot: makeSnapshot(a, copy),
    variants,
    screens: reviewed,
    comparison: "",
    brief: {
      goal: copy.goal,
      metric: a.stages.join(" → "),
      finding: public_report.summary,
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
