import type { Screen, PreAudit } from "../../lib/predict-types.ts";
import type { FeatureVector } from "./extract.server.ts";

const tags = {
  GA4: /\bG-[A-Z0-9]{10}\b|gtag(?:\.js|\/js\?[^"'\s]*id=G-)/i,
  GTM: /\bGTM-[A-Z0-9]{4,}\b/i,
  "Meta Pixel": /fbevents\.js|fbq\s*\(\s*["']init["']/i,
  "Google Ads": /\bgoogle_conversion_id\b|\bAW-\d{6,}\b/i,
  LinkedIn: /snap\.licdn\.com|linkedin_partner_id|insight\.min\.js/i,
  TikTok: /analytics\.tiktok\.com|ttq\.load\s*\(/i,
  Hotjar: /static\.hotjar\.com|hotjar-\d+\.js|_hjSettings/i,
  "Server-side / CAPI":
    /facebook[ _-]*capi|conversions?[ _-]*api\b|\/\/(metrics|sgtm|tracking|collect)\.[\w.-]+\./i,
};

export function detectTracking(html: string) {
  return Object.entries(tags).map(([name, re]) => ({ name, found: re.test(html) }));
}

export function siteLanguage(lang: string | null, text: string) {
  const code = lang?.trim().toLowerCase().split(/[-_]/)[0];
  if (code && /^[a-z]{2,3}$/.test(code) && code !== "und") return code;
  const count = (re: RegExp) => text.match(re)?.length ?? 0;
  if (count(/[а-яё]/gi) > count(/[a-z]/gi)) return "ru";
  if (/\b(und|für|mit|jetzt|ihre)\b/i.test(text)) return "de";
  if (/\b(pour|votre|avec|les|nous)\b/i.test(text)) return "fr";
  if (/\b(para|los|una|comenzar|prueba)\b/i.test(text)) return "es";
  return /[a-z]/i.test(text) ? "en" : "und";
}

export function readiness(f: FeatureVector, screens: Screen[]): PreAudit {
  const mobile = screens.find((s) => s.device === "mobile");
  const desktop = screens.find((s) => s.device === "desktop");
  const lcp = mobile?.lcpMs;
  const tracking = f.tracking_status.filter(
    (tag) => tag.found && ["GA4", "Meta Pixel", "Google Ads"].includes(tag.name),
  );
  const folds = [desktop?.fold, mobile?.fold];
  const checks = {
    offer: Boolean(f.h1[0] && f.subtitle),
    trust: f.social_proof,
    cta: folds.some((fold) => fold && !fold.above) ? false : folds.every(Boolean) ? true : null,
    mobile: lcp == null ? null : lcp < 2500,
    tracking: tracking.length >= 2,
  };
  return {
    checks,
    score: Object.values(checks).filter(Boolean).length * 20,
    url: f.final_url,
    title: f.title,
    language: f.language,
    tracking_status: f.tracking_status,
    current: {
      headline: f.h1[0] ?? "",
      subtitle: f.subtitle,
      cta: desktop?.fold?.cta || mobile?.fold?.cta || f.hero.cta_texts[0] || f.ctas[0]?.text || "",
    },
    fields: Math.max(0, ...f.forms.map((form) => form.fields)),
  };
}
