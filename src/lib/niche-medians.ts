export const NICHE_MEDIANS = {
  shop: 2.3,
  saas: 4.1,
  services: 3.6,
  leads: 6.8,
  webinar: 11.4,
} as const;

export type BenchmarkNiche = keyof typeof NICHE_MEDIANS;

const numberFormat = new Intl.NumberFormat("ru-RU");

export function formatMedian(niche: BenchmarkNiche) {
  return numberFormat.format(NICHE_MEDIANS[niche]);
}
