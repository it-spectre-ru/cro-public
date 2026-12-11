import type { ZoneStatus } from "@/lib/predict-types";

type ZoneTone = "low" | "mid" | "high" | "muted";

const RU_NUMBER_FORMATTER = new Intl.NumberFormat("ru-RU");
const PRIVATE_HOST_RE =
  /^(localhost|127\.0\.0\.1|0\.0\.0\.0|10\..*|192\.168\..*|172\.16\..*)$|\.(?:local|internal)$/;
const HOST_BRACKET_START_RE = /^\[/;
const HOST_BRACKET_END_RE = /\]$/;
const SENTENCE_SPLIT_RE = /(?<=[.!?])\s+/;
const JARGON_SENTENCE_RE = /\b(TTFB|LCP|HTML|CSS|DOM|CLS|INP|FCP)\b|\d+\s*мс/i;
const UNMEASURED_TECH_RE = /не сним|не измерен|не наблюд|штраф не став|замер не провод/i;
const MUTED_ZONE_RE = /не измерен|не наблюд|нейтрал/;
const LOW_ZONE_RE = /слаб|критич/;
const MID_ZONE_RE = /риск|вниман/;
const HIGH_ZONE_RE = /норме|отлич|выше/;
const RATE_NUMBER_RE = /(\d+(?:\.\d+)?)/;
const DIGITS_ONLY_RE = /^\d+$/;
const SHOP_CATEGORY_RE = /корзин|товар|магазин|витрин|ecom|dtc|покуп/;
const SAAS_CATEGORY_RE = /\bsaas\b|триал|подписк/;
const SIGNUP_CATEGORY_RE = /регистрац/;
const LEAD_CATEGORY_RE = /заявк|лид|квот|услуг|сервис|контакт/;

const READER_REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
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

export function validateUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Вставьте адрес страницы.";
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return "Это не похоже на адрес. Нужен полный URL с https://";
  }
  if (url.protocol !== "https:") return "Нужен защищённый адрес: https://";
  const host = url.hostname
    .toLowerCase()
    .replace(HOST_BRACKET_START_RE, "")
    .replace(HOST_BRACKET_END_RE, "");
  if (PRIVATE_HOST_RE.test(host)) {
    return "Внутренние адреса проверять нельзя.";
  }
  if (!host.includes(".")) {
    return "Укажите домен, например https://example.com";
  }
  return null;
}

export function safeCheckoutUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol === "https:") return true;
    return (
      url.protocol === "http:" && (url.hostname === "127.0.0.1" || url.hostname === "localhost")
    );
  } catch {
    return false;
  }
}

export function readerText(value: string): string {
  const filtered = value
    .split(SENTENCE_SPLIT_RE)
    .filter((sentence) => !JARGON_SENTENCE_RE.test(sentence))
    .join(" ");
  let result = filtered;
  for (const [pattern, replacement] of READER_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }
  return result.trim();
}

export function displayPercent(value: string): string {
  return value.replace(/(\d)\.(\d)/g, "$1,$2");
}

function techUnmeasured(label: string, diagnosis: string): boolean {
  return UNMEASURED_TECH_RE.test(`${label} ${diagnosis}`);
}

export function presentedZone(zone: {
  id: string;
  status: ZoneStatus;
  label: string;
  diagnosis: string;
}): {
  label: string;
  tone: ZoneTone;
  diagnosis: string;
} {
  const unmeasured = zone.id === "tech" && techUnmeasured(zone.label, zone.diagnosis);
  if (unmeasured) {
    return {
      label: "Не измерено",
      tone: "muted",
      diagnosis:
        "Замер скорости не проводился. Есть риск, что часть людей уходит с телефона, не дождавшись открытия страницы.",
    };
  }
  const label = readerText(zone.label);
  return { label, tone: zoneTone(zone.status, label), diagnosis: readerText(zone.diagnosis) };
}

function zoneTone(status: ZoneStatus, label: string): ZoneTone {
  const text = label.toLowerCase();
  if (MUTED_ZONE_RE.test(text)) return "muted";
  if (status === "bad" || LOW_ZONE_RE.test(text)) return "low";
  if (status === "risk" || MID_ZONE_RE.test(text)) return "mid";
  if (status === "good" || HIGH_ZONE_RE.test(text)) return "high";
  return "muted";
}

export function parseRate(value: string): number | null {
  const match = value.replace(/\s/g, "").replace(",", ".").match(RATE_NUMBER_RE);
  if (!match?.[1]) return null;
  const number = Number(match[1]);
  return Number.isFinite(number) ? number : null;
}

function parseVisits(raw: string): number | null {
  if (!DIGITS_ONLY_RE.test(raw)) return null;
  const number = Number(raw);
  if (!Number.isFinite(number) || number < 1000 || number > 50_000_000) return null;
  return number;
}

export function formatInt(value: number): string {
  return RU_NUMBER_FORMATTER.format(value);
}

function ruCount(value: number, forms: [string, string, string]): string {
  const abs = Math.abs(value) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last === 1) return forms[0];
  if (last >= 2 && last <= 4) return forms[1];
  return forms[2];
}

export function actionForms(category: string): { unit: [string, string, string]; back: string } {
  const text = category.toLowerCase();
  if (SHOP_CATEGORY_RE.test(text)) {
    return {
      unit: ["добавление в корзину", "добавления в корзину", "добавлений в корзину"],
      back: "заказов",
    };
  }
  if (SAAS_CATEGORY_RE.test(text)) {
    return { unit: ["триал", "триала", "триалов"], back: "триалов" };
  }
  if (SIGNUP_CATEGORY_RE.test(text)) {
    return { unit: ["регистрация", "регистрации", "регистраций"], back: "регистраций" };
  }
  if (LEAD_CATEGORY_RE.test(text)) {
    return { unit: ["заявка", "заявки", "заявок"], back: "заявок" };
  }
  return {
    unit: ["целевое действие", "целевых действия", "целевых действий"],
    back: "действий",
  };
}

function zoneBlame(titles: string[]): string {
  const names = titles.map((title) => title.toLowerCase()).slice(0, 2);
  if (names.length === 0) return "слабых мест первого экрана";
  if (names.length === 1) return `зоны «${names[0]}»`;
  return `двух зон: ${names[0]} и ${names[1]}`;
}

function marketStance(predicted: number | null, median: number | null): string {
  if (predicted === null || median === null) return "уже можно сравнить с рынком";
  const delta = predicted - median;
  if (delta <= -0.4) return "отстаёт от нормы ниши";
  if (delta >= 0.4) return "уже выше нормы ниши";
  return "держится на уровне рынка";
}

function pointsLabel(value: number): string {
  return value.toFixed(1).replace(".", ",");
}

export function verdictText(input: {
  predictedLabel: string;
  highLabel: string;
  medianLabel: string;
  weakTitles: string[];
}): string {
  const predicted = parseRate(input.predictedLabel);
  const high = parseRate(input.highLabel);
  const median = input.medianLabel === "—" ? null : parseRate(input.medianLabel);
  const stance = marketStance(predicted, median);
  const gap = predicted !== null && high !== null ? high - predicted : 0;
  if (gap > 0.049) {
    return `Ваш лендинг ${stance}. Но вы недополучаете до +${pointsLabel(gap)}% к конверсии из-за ${zoneBlame(input.weakTitles)}.`;
  }
  return `Ваш лендинг ${stance}. Заметного разрыва до верхней границы прогноза нет: страница уже близка к своему потолку на этом экране.`;
}

export function hostOf(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

type ActionForms = { unit: [string, string, string]; back: string };

export type LossCalculationBase = {
  forms: ActionForms;
  predicted: number | null;
  target: number | null;
  targetLabel: string;
  ownFormatted: string;
  benchFormatted: string;
};

export function computeLossView(
  base: LossCalculationBase,
  visitsRaw: string,
): { amount: string; detail: string; count: number | null; unit: string | null } {
  const blank = (amount: string, detail: string) => ({ amount, detail, count: null, unit: null });
  const visits = parseVisits(visitsRaw);
  if (visits === null) {
    return blank(
      "Укажите хотя бы 1 000 визитов в месяц.",
      "Тогда посчитаем, сколько целевых действий теряется между текущим прогнозом и верхней границей.",
    );
  }
  const { forms, predicted, target, targetLabel, ownFormatted, benchFormatted } = base;
  if (predicted === null || target === null || targetLabel === "—") {
    return blank(
      "Верхнюю границу для этой страницы посчитать не из чего.",
      "Сначала нужен прогноз и норма ниши.",
    );
  }
  const gap = target - predicted;
  const count = Math.round((Math.abs(gap) / 100) * visits);
  const money = `Разрыв между текущими ${ownFormatted} и потенциальными ${benchFormatted} — это прямая потеря целевых ${forms.back}, за которые вы уже платите рекламой или поиском.`;
  if (gap > 0.049 && count >= 1) {
    const unitLabel = ruCount(count, forms.unit);
    return {
      amount: `Теряете минимум: ~${formatInt(count)} ${unitLabel} в месяц`,
      detail: money,
      count,
      unit: unitLabel,
    };
  }
  if (gap > 0.049) {
    return blank("До верхней границы меньше одного действия в месяц.", money);
  }
  return blank(
    "На этом трафике дополнительного разрыва нет.",
    `Прогноз ${ownFormatted} уже на уровне ${benchFormatted}. Страница не сливает заметный объём ${forms.back} относительно своего потолка.`,
  );
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
