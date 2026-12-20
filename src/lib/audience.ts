import { audienceSlugs } from "./constants.ts";

export function resolveAudience(value: unknown) {
  return audienceSlugs.find((slug) => slug === value);
}

export function auditQuery(locale: string, niche: string | null | undefined, audience: unknown) {
  const params = new URLSearchParams({ lang: locale });
  if (niche) params.set("niche", niche);
  const slug = resolveAudience(audience);
  if (slug) params.set("utm_audience", slug);
  return "?" + params.toString();
}
