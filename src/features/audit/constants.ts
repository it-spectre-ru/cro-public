export const NUMBER_FORMATTERS = {
  ru: new Intl.NumberFormat("ru"),
  en: new Intl.NumberFormat("en"),
};

export const POINT_FORMATTERS = {
  ru: new Intl.NumberFormat("ru", { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  en: new Intl.NumberFormat("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
};
export const PRIVATE_HOST_RE =
  /^(localhost|127\.0\.0\.1|0\.0\.0\.0|10\..*|192\.168\..*|172\.16\..*)$|\.(?:local|internal)$/;
export const HOST_BRACKET_START_RE = /^\[/;
export const HOST_BRACKET_END_RE = /\]$/;
export const SENTENCE_SPLIT_RE = /(?<=[.!?])\s+/;
export const JARGON_SENTENCE_RE = /\b(TTFB|LCP|HTML|CSS|DOM|CLS|INP|FCP)\b|\d+\s*мс/i;
export const UNMEASURED_TECH_RE =
  /не сним|не измерен|не наблюд|штраф не став|замер не провод|not (?:measured|observed)|no speed measurements/i;
export const MUTED_ZONE_RE = /не измерен|не наблюд|нейтрал/;
export const LOW_ZONE_RE = /слаб|критич/;
export const MID_ZONE_RE = /риск|вниман/;
export const HIGH_ZONE_RE = /норме|отлич|выше/;
export const RATE_NUMBER_RE = /(\d+(?:\.\d+)?)/;
export const DIGITS_ONLY_RE = /^\d+$/;
export const SHOP_CATEGORY_RE = /корзин|товар|магазин|витрин|ecom|dtc|покуп|shop|cart|retail|store/;
export const SAAS_CATEGORY_RE = /\bsaas\b|триал|подписк|trial|subscription/;
export const SIGNUP_CATEGORY_RE = /регистрац|sign[ -]?up|registration/;
export const LEAD_CATEGORY_RE = /заявк|лид|квот|услуг|сервис|контакт|lead|quote|service|contact/;

export const READER_REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\babove the fold\b/gi, "на первом экране"],
  [/\bbelow the fold\b/gi, "ниже первого экрана"],
  [/\bCTA\b/g, "призыв"],
  [/\bsticky(?:-bottom|-cta)?\b/gi, "кнопка при прокрутке"],
  [/\baggregate[-\s]?stat\b/gi, "сводная цифра"],
  [/\blead-gen\s*\/\s*quote\b/gi, "сбор заявок"],
  [/\blead-gen\b/gi, "сбор заявок"],
  [/\s*\/\s*quote\b/gi, ""],
  [/\bB2B agency\s*\/\s*services\b/gi, "B2B-услуги"],
  [/\bStub\b/g, "заглушка"],
  [/recжет/gi, "режет"],
  [/медианн\w*\s+перенос\w*/gi, "сравнение с рынком"],
  [/около медианы/gi, "на уровне рынка"],
  [/сидит около/gi, "держится на уровне"],
  [/[—–]/g, ", "],
  [/\(\s*\)/g, ""],
  [/\s{2,}/g, " "],
  [/\s+([,.;])/g, "$1"],
];

export const vortex = {
  spokes: 32,
  rings: 18,
  flows: 6,
  circle: Math.PI * 2,
  frameMs: 1000 / 30,
  core: "#030406",
  radius: 19,
  rim: "#ffffff",
  halo: "rgba(23,27,38,0.22)",
  edge: "rgba(23,27,38,0)",
} as const;
