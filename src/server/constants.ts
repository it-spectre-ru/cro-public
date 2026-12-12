import type { ZoneId, ZoneStatus } from "@/lib/predict-types";

export const CACHE_MS = 10 * 60 * 1000;
export const RATE_WINDOW_MS = 10 * 60 * 1000;
export const RATE_LIMIT = 8;

export const STEP_MESSAGES = [
  "Загрузка страницы",
  "Разбор первого экрана",
  "Расчёт вероятностей",
] as const;

export const FETCH_BUDGET_MS = 12_000;
export const MAX_REDIRECTS = 3;
export const MAX_BYTES = 1_500_000;
export const MIN_PAGE_TEXT_LENGTH = 80;
export const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

export const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.internal",
]);

export const CTA_RE =
  /(купить|заказать|оставить заявк|получить консультац|получить предлож|попробовать|бесплатн|записаться|регистрац|скачать|узнать цен|рассчитать|отправить|начать|запросить|связ|demo|start free trial|free trial|get started|get a quote|contact us|buy now|sign up|book a|request a|try free|watch demo|schedule|talk to)/i;

export const FIELD_TYPES = new Set([
  "text",
  "email",
  "tel",
  "number",
  "url",
  "search",
  "password",
  "date",
  "",
]);

export const CHAT_RULES: { name: string; re: RegExp }[] = [
  { name: "Intercom", re: /intercom/i },
  { name: "Drift", re: /drift\.com|js\.driftt/i },
  { name: "Jivo", re: /jivo/i },
  { name: "Tidio", re: /tidio/i },
  { name: "Crisp", re: /crisp\.chat/i },
  { name: "HubSpot", re: /hubspot|hs-script/i },
  { name: "Carrot quest", re: /carrotquest/i },
  { name: "Usedesk", re: /usedesk/i },
];

export const MODEL = "grok-4.5";
export const ENDPOINT = "https://api.x.ai/v1/chat/completions";

export const ZONE_TITLES: Record<ZoneId, string> = {
  hero: "Первый экран",
  trust: "Доверие",
  cta: "Конверсионный путь",
  tech: "Технические параметры",
};

export const ZONE_ORDER: ZoneId[] = ["hero", "trust", "cta", "tech"];

export const STATUS_LABEL: Record<ZoneStatus, string> = {
  good: "Отлично",
  risk: "Зона риска",
  bad: "Слабо",
  neutral: "В норме",
};

export const JARGON_SENTENCE = /\b(TTFB|LCP|HTML|CSS|DOM|CLS|INP|FCP)\b|\d+\s*мс|[×]|дисконт\s*0[,.]6/i;

export const PRO_AMOUNT_CENTS = 1900;
export const PRO_CURRENCY = "usd";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const PST_SIGNATURE_VALUE = /^sha256=([0-9a-f]{64})$/i;
export const PST_ACCEPTED_CURRENCIES = new Set(["usd", "usdt", "usdc"]);

export const PST_API_BASE_DEFAULT = "https://api.pst.net";

export const REPORT_VAULT_TTL_MS = 2 * 60 * 60 * 1000;
