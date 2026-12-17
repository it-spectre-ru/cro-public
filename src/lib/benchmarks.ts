// Fixed December 2026 snapshot. Store-wide sessions with ≥1 add-to-cart.
// https://www.littledata.io/benchmarks/{segment} — industry FAQ, cart cohort.
export const benchmarks = {
  fashion: { ru: "Одежда и обувь", en: "Fashion & apparel", median: 6.2, p90: 15, stores: 88 },
  home: { ru: "Дом и мебель", en: "Home & furniture", median: 6, p90: 12, stores: 78 },
  beauty: { ru: "Красота и уход", en: "Beauty & skincare", median: 11, p90: 24, stores: 45 },
  supplements: {
    ru: "Здоровье и добавки",
    en: "Health & supplements",
    median: 9.9,
    p90: 21,
    stores: 41,
  },
  "food-and-beverage": {
    ru: "Еда и напитки",
    en: "Food & beverage",
    median: 12,
    p90: 39,
    stores: 39,
  },
  jewelry: {
    ru: "Украшения и аксессуары",
    en: "Jewelry & accessories",
    median: 5.9,
    p90: 16,
    stores: 33,
  },
};
export type Segment = keyof typeof benchmarks;
export function getSegment(value: unknown): Segment | undefined {
  return typeof value === "string" && Object.hasOwn(benchmarks, value)
    ? (value as Segment)
    : undefined;
}
