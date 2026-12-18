import type { AuditSnapshot } from "../reports/snapshot.ts";

export function snapshotView({
  meta,
  classification,
  heroAndUx: h,
  tracking,
  scoring,
}: AuditSnapshot) {
  const [offer, trust, cta, mobile, trackingCriterion] = scoring.criteria;
  const tags = tracking.signals
    .filter((t) => t.applicable)
    .map((t) => ({
      name: t.label,
      found: t.detectedPreConsent || t.detectedPostConsent,
      pre: t.detectedPreConsent,
      post: t.detectedPostConsent,
    }));
  const ru = meta.locale === "ru";
  const devices = (["desktop", "mobile"] as const).map((device) => {
    const desk = device === "desktop";
    const actions = desk ? h.heroCtasDesktop : h.heroCtasMobile;
    const markers = desk ? h.trustMarkersDesktop : h.trustMarkersMobile;
    const indirect = desk ? h.indirectDesktop : h.indirectMobile;
    return {
      device,
      coverage: desk ? 0 : h.mobileOverlapPct / 100,
      action:
        actions.map((v) => v.text).join(" · ") ||
        (ru ? "В основном блоке CTA не виден" : "No visible hero CTA"),
      trust:
        markers.join(" · ") ||
        (indirect.length
          ? (ru ? "Косвенные признаки · " : "Indirect signals · ") + indirect.join(" · ")
          : ru
            ? "Маркеров доверия до сгиба нет"
            : "No trust markers above the fold"),
    };
  });
  return {
    title: meta.pageTitle || meta.domain,
    geoProfile: classification.geoProfile,
    stages: classification.funnelStages,
    score: scoring.finalTotal,
    cap: scoring.capReason,
    summary: scoring.verifiedIssues[0]?.fact ?? "",
    verifiedIssues: scoring.verifiedIssues.map((i) => i.id),
    criteria: { offer, trust, cta, mobile, tracking: trackingCriterion },
    hero: {
      h1: h.h1,
      subheadline: h.subheadline,
      visibleHeroCtas: h.heroCtasDesktop.map((v) => v.text),
    },
    devices,
    tags,
    hasConsentBanner: h.hasConsentBanner,
    consentMeasured: tracking.consentClicked,
    addedAfterConsent: tags.filter((t) => t.post && !t.pre).map((t) => t.name),
    callMissing:
      classification.geoProfile === "RU_CIS" &&
      h.headerPhone &&
      !tracking.signals.some(
        (t) => t.category === "calltracking" && (t.detectedPreConsent || t.detectedPostConsent),
      ),
  };
}
