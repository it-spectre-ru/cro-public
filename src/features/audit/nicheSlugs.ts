export const nicheSlugs = [
  "e-commerce",
  "fintech",
  "healthcare",
  "edtech",
  "travel",
  "real-estate",
  "auto",
  "manufacturing",
  "building-industry",
  "service-sector",
  "tech",
  "green-industry",
  "media-and-entertainment",
  "agritech",
  "mobile-apps",
  "logistics",
] as const;

// Keep the full catalog above for existing campaign links.
export const featuredNicheSlugs = [
  "tech",
  "travel",
  "e-commerce",
  "fintech",
  "auto",
  "media-and-entertainment",
] as const satisfies readonly (typeof nicheSlugs)[number][];
