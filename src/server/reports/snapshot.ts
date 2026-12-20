import { z } from "zod";
import { keys, speed, trackingPoints, type Assessment, type CriterionId } from "./assessment.ts";
import { models, profile, trackingProfile } from "./profiles.ts";
import { checkVocabulary, sameAction, promiseMatches, unsupportedExperiment } from "./guards.ts";
import type { ReportCopy } from "./report-copy.ts";

export const BusinessModelEnum = z.enum(models);
export const GeoProfileEnum = z.enum(["RU_CIS", "GLOBAL"]);
const text = z.string().trim().min(1);
const list = z.array(text);
const keyMap = {
  offer: "offer",
  trust: "trust",
  cta: "cta_ux",
  mobile: "mobile_lcp",
  tracking: "tracking",
} as const;
export const CriterionResultSchema = z
  .object({
    key: z.enum(["offer", "trust", "cta_ux", "mobile_lcp", "tracking"]),
    score: z.union([z.literal(0), z.literal(6), z.literal(13), z.literal(20)]),
    maxScore: z.literal(20),
    status: z.enum(["strong", "partial", "weak", "critical"]),
    evidence: list,
    caption: text,
  })
  .refine(
    (c) =>
      (!c.score || c.evidence.length > 0) &&
      c.status === ({ 0: "critical", 6: "weak", 13: "partial", 20: "strong" } as const)[c.score],
    "Invalid evidence or status",
  );
export const VerifiedIssueSchema = z.object({
  id: z.enum(keys),
  area: z.enum(["offer", "trust", "cta_ux", "mobile_ux", "tracking", "speed"]),
  severity: z.enum(["high", "medium"]),
  fact: text,
});
const buttons = z.array(z.object({ text, yPx: z.number().nonnegative() }));
const variant = z.object({ h1: text, subheadline: text, cta: text });
const schema = z.object({
  meta: z.object({
    url: z.url(),
    domain: text,
    auditedAt: z.iso.date(),
    pageTitle: z.string(),
    locale: z.enum(["ru", "en"]),
    currency: z.enum(["RUB", "USD"]),
    tripwirePriceDisplay: text,
  }),
  classification: z.object({
    businessModel: BusinessModelEnum,
    geoProfile: GeoProfileEnum,
    funnelStages: list.min(3),
    forbiddenTerms: list,
    guestCheckout: z.boolean(),
  }),
  heroAndUx: z.object({
    pageBenefits: list.optional(),
    h1: text.nullable(),
    subheadline: text.nullable(),
    headerCtas: list,
    heroCtasDesktop: buttons,
    heroCtasMobile: buttons,
    trustMarkersDesktop: list,
    trustMarkersMobile: list,
    indirectDesktop: list,
    indirectMobile: list,
    mobileOverlapPct: z.number().min(0).max(100),
    hasConsentBanner: z.boolean(),
    offerClarityGrade: z.enum(["strong", "partial", "weak", "missing"]),
    primaryClear: z.boolean(),
    headerPhone: z.boolean(),
  }),
  tracking: z.object({
    mobileLcpMs: z.number().nullable(),
    consentClicked: z.boolean(),
    signals: z.array(
      z.object({
        id: text,
        label: text,
        category: z.enum(["analytics", "ads", "calltracking", "server_side", "messenger"]),
        detectedPreConsent: z.boolean(),
        detectedPostConsent: z.boolean(),
        applicable: z.boolean(),
      }),
    ),
  }),
  scoring: z.object({
    rawTotal: z.number().min(0).max(100),
    finalTotal: z.number().min(0).max(100),
    capApplied: z.boolean(),
    capReason: text.nullable(),
    primaryRiskZone: text,
    criteria: z.array(CriterionResultSchema).length(5),
    verifiedIssues: z.array(VerifiedIssueSchema),
  }),
  generatedCopy: z.object({
    heroVariants: z.object({ coldTraffic: variant, fastStart: variant }),
    experiments: z
      .array(
        z.object({
          linkedIssueId: z.enum(keys),
          hypothesis: text,
          funnelImpact: text,
          complexity: z.enum(["Low", "Medium", "High"]),
          timeToFirstData: text,
        }),
      )
      .length(4),
    verificationFunnelChain: text,
  }),
});
export type AuditSnapshot = z.infer<typeof schema>;

export function snapshotFacts(a: Assessment) {
  const desk = a.devices.find((d) => d.device === "desktop"),
    mob = a.devices.find((d) => d.device === "mobile");
  const ru = a.geoProfile === "RU_CIS";
  const stack = trackingProfile(a.geoProfile, a.businessModel);
  const criteria = keys.map((k) => ({ key: keyMap[k], ...a.criteria[k] }));
  return {
    meta: {
      url: a.url,
      domain: new URL(a.url).hostname,
      auditedAt: a.auditedAt,
      pageTitle: a.title,
      locale: a.locale,
      currency: ru ? "RUB" : "USD",
      tripwirePriceDisplay: ru ? "790 ₽" : "$19",
    },
    classification: {
      businessModel: a.businessModel,
      geoProfile: a.geoProfile,
      funnelStages: a.stages,
      forbiddenTerms: a.forbidden,
      guestCheckout: a.guestCheckout,
    },
    heroAndUx: {
      pageBenefits: a.pageBenefits,
      h1: a.criteria.offer.score ? a.hero.h1 : null,
      subheadline: a.hero.subheadline || null,
      headerCtas: [...new Set(a.devices.flatMap((d) => d.headerCtas))],
      heroCtasDesktop: desk?.positions ?? [],
      heroCtasMobile: mob?.positions ?? [],
      trustMarkersDesktop: desk?.proof ?? [],
      trustMarkersMobile: mob?.proof ?? [],
      indirectDesktop: desk?.indirect ?? [],
      indirectMobile: mob?.indirect ?? [],
      mobileOverlapPct: Math.round((mob?.coverage ?? 0) * 10000) / 100,
      hasConsentBanner: a.hasConsentBanner,
      offerClarityGrade: a.grade,
      primaryClear: a.devices.every((d) => d.primaryClear),
      headerPhone: a.phone,
    },
    tracking: {
      mobileLcpMs: a.lcp,
      consentClicked: a.consentMeasured,
      signals: a.tags.map(({ name, pre, post }) => ({
        id: name,
        label: name,
        category: stack.pixels.includes(name)
          ? "ads"
          : name === "Server-side / CAPI"
            ? "server_side"
            : name === "Telegram / WhatsApp"
              ? "messenger"
              : stack.advanced.includes(name)
                ? "calltracking"
                : "analytics",
        detectedPreConsent: pre,
        detectedPostConsent: post,
        applicable: true,
      })),
    },
    scoring: {
      rawTotal: criteria.reduce((n, c) => n + c.score, 0),
      finalTotal: a.score,
      capApplied: !!a.cap,
      capReason: a.cap || null,
      primaryRiskZone: a.verifiedIssues[0] ?? "none",
      criteria,
      verifiedIssues: a.verifiedIssues.map((id) => ({
        id,
        area: id === "mobile" ? "speed" : keyMap[id],
        severity: a.criteria[id].score <= 6 ? "high" : "medium",
        fact: a.criteria[id].caption,
      })),
    },
  };
}

export function metric(stages: string[], id: CriterionId) {
  const start = id === "tracking" ? stages.length - 2 : 0;
  return stages[start] + " → " + stages[start + 1];
}
export function makeSnapshot(a: Assessment, copy: ReportCopy) {
  const convert = (v: ReportCopy["variants"][number]) => ({
    h1: v.headline,
    subheadline: v.subtitle,
    cta: v.cta,
  });
  return AuditSnapshotSchema.parse({
    ...snapshotFacts(a),
    generatedCopy: {
      heroVariants: {
        coldTraffic: convert(copy.variants[0]),
        fastStart: convert(copy.variants[1]),
      },
      verificationFunnelChain: a.stages.join(" → "),
      experiments: copy.experiments.map((e) => ({
        linkedIssueId: e.issue,
        hypothesis: e.hypothesis,
        funnelImpact: metric(a.stages, e.issue),
        complexity: ({ low: "Low", medium: "Medium", high: "High" } as const)[e.effort],
        timeToFirstData: e.issue === "tracking" ? "1–3" : e.effort === "high" ? "14–21" : "7–14",
      })),
    },
  });
}

export const AuditSnapshotSchema = schema.superRefine(
  ({ meta, classification: c, heroAndUx: h, tracking, scoring: s, generatedCopy: g }, ctx) => {
    const check = (ok: boolean, message: string) => {
      if (!ok) ctx.addIssue({ code: "custom", message });
    };
    const dict = profile(c.businessModel, meta.locale, meta.locale, c.guestCheckout);
    check(
      JSON.stringify(dict.stages) === JSON.stringify(c.funnelStages) &&
        JSON.stringify(dict.forbidden) === JSON.stringify(c.forbiddenTerms),
      "Profile mismatch",
    );
    const ru = c.geoProfile === "RU_CIS";
    check(
      URL.canParse(meta.url) &&
        meta.domain === new URL(meta.url).hostname &&
        meta.currency === (ru ? "RUB" : "USD") &&
        meta.tripwirePriceDisplay === (ru ? "790 ₽" : "$19"),
      "Incorrect localization",
    );
    const [offer, trust, cta, mobile, tags] = s.criteria;
    if (s.criteria.length !== 5) return;
    check(
      keys.every((id, i) => keyMap[id] === s.criteria[i].key),
      "Criterion mismatch",
    );
    const raw = s.criteria.reduce((n, k) => n + k.score, 0);
    const cap = tags.score === 0;
    check(
      s.rawTotal === raw &&
        s.finalTotal === (cap ? Math.min(raw, 65) : raw) &&
        s.capApplied === cap &&
        !!s.capReason === cap,
      "Score cap mismatch",
    );
    const d = h.trustMarkersDesktop.length,
      m = h.trustMarkersMobile.length;
    check(
      trust.score ===
        (d && m ? 20 : d || m ? 13 : h.indirectDesktop.length || h.indirectMobile.length ? 6 : 0),
      "Trust mismatch",
    );
    check(mobile.score === speed(tracking.mobileLcpMs), "LCP mismatch");
    check(
      offer.score === { strong: 20, partial: 13, weak: 6, missing: 0 }[h.offerClarityGrade] &&
        !!offer.score === !!h.h1,
      "Offer mismatch",
    );
    const desktop = h.heroCtasDesktop.length,
      mobileCtas = h.heroCtasMobile.length;
    check(
      cta.score ===
        (desktop && mobileCtas
          ? h.primaryClear && h.mobileOverlapPct <= 15
            ? 20
            : 13
          : desktop || mobileCtas || h.headerCtas.length
            ? 6
            : 0),
      "CTA mismatch",
    );
    check(
      h.heroCtasDesktop.every((v) => v.yPx < 800) && h.heroCtasMobile.every((v) => v.yPx < 600),
      "CTA below fold",
    );
    check(!tracking.consentClicked || h.hasConsentBanner, "Missing consent banner");
    const stack = trackingProfile(c.geoProfile, c.businessModel);
    const rows = tracking.signals.filter((t) => t.applicable);
    check(
      rows.length === stack.rows.length &&
        stack.rows.every((name, i) => rows[i].id === name && rows[i].label === name),
      "Tracking profile mismatch",
    );
    const detected = rows
      .filter((t) => t.detectedPreConsent || t.detectedPostConsent)
      .map((t) => t.id);
    check(
      tags.score === trackingPoints(stack, detected, h.hasConsentBanner, tracking.consentClicked),
      "Tracking mismatch",
    );
    const { coldTraffic: a, fastStart: b } = g.heroVariants;
    const old = [
      ...h.headerCtas,
      ...[...h.heroCtasDesktop, ...h.heroCtasMobile].map((v) => v.text),
    ];
    check(
      !sameAction(a.cta, b.cta) && !old.some((x) => sameAction(x, a.cta) || sameAction(x, b.cta)),
      "Existing CTA",
    );
    check(
      (c.businessModel === "ecommerce" && /каталог|catalog/i.test(b.cta)) ||
        promiseMatches(b.subheadline, b.cta),
      "CTA B promise mismatch",
    );
    check(
      g.experiments.every((e) => !unsupportedExperiment(e.hypothesis)),
      "Unsupported experiment",
    );
    check(g.verificationFunnelChain === c.funnelStages.join(" → "), "Invalid funnel");
    for (const issue of s.verifiedIssues) {
      const criterion = s.criteria[keys.indexOf(issue.id)];
      check(criterion.score < 20 && criterion.caption === issue.fact, "Unverified issue");
    }
    for (const e of g.experiments)
      check(
        s.verifiedIssues.some((v) => v.id === e.linkedIssueId) &&
          e.funnelImpact === metric(c.funnelStages, e.linkedIssueId),
        "Unverified experiment",
      );
    try {
      checkVocabulary(c.forbiddenTerms, JSON.stringify(g));
    } catch {
      check(false, "Forbidden terminology");
    }
  },
);
