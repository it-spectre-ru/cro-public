export function trackNiche(
  event: "niche_selected" | "audit_example_viewed" | "cta_audit_clicked",
  slug: string,
  source?: "manual" | "utm",
) {
  const host = window as Window & { dataLayer?: unknown[] };
  (host.dataLayer ??= []).push({
    event,
    niche_slug: slug,
    ...(source ? { source } : {}),
    ...(event === "cta_audit_clicked" ? { utm_content: slug + "_niche_example" } : {}),
  });
}
export function scrollBehavior() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}
