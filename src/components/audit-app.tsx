import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  GraduationCap,
  Link2,
  Lock,
  ShoppingBag,
  Smartphone,
  Sparkles,
  WandSparkles,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { type AuditStatus, type PredictResponse, type ProReport, type RateBand, type StepIndex, type ZoneStatus } from "@/lib/predict-types";
import { APP_RELEASE } from "@/lib/version";

const BAND_CLASS: Record<RateBand, string> = {
  low: "bg-low-bg text-low",
  medium: "bg-mid-bg text-mid",
  high: "bg-high-bg text-high",
};

type ZoneTone = "low" | "mid" | "high" | "muted";

const BADGE_NAME: Record<ZoneTone, string> = {
  low: "badge--danger",
  mid: "badge--warning",
  high: "badge--success",
  muted: "badge--neutral",
};

const TRAFFIC_PRESETS = [5000, 10000, 25000, 50000, 100000] as const;

const HEADLINE_TEXT = "Сколько вы теряете на этом трафике";
const PAYBACK_TEXT = "Окупается с первого привлечённого клиента.";

const PRO_PLAN_FEATURES = [
  "Готовое ТЗ для дизайнера и копирайтера: формулировки заголовка и схема первого экрана без расфокуса кнопок.",
  "Разбор ошибок под платный трафик: анти-паттерны, которые сольют бюджет, когда рекламу начнут масштабировать.",
  "План мобильной версии: пошаговый чеклист, чтобы вернуть людей, которые уходят с телефона.",
] as const;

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

const EXAMPLES = [
  { label: "Интернет-магазин", hint: "норма корзины ~2,3%", url: "https://www.allbirds.com", chip: "bg-chip-sky", Icon: ShoppingBag },
  { label: "B2B SaaS", hint: "норма в триал ~4,1%", url: "https://linear.app", chip: "bg-chip-mint", Icon: Briefcase },
  { label: "Мобильные сервисы", hint: "норма в лид ~3,5%", url: "https://www.calm.com", chip: "bg-chip-lilac", Icon: Smartphone },
  { label: "Онлайн-курсы / EdTech", hint: "норма заявки ~2,8%", url: "https://www.duolingo.com", chip: "bg-chip-sand", Icon: GraduationCap },
] as const;

function validateUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Вставьте адрес страницы.";
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return "Это не похоже на адрес. Нужен полный URL с https://";
  }
  if (url.protocol !== "https:") return "Нужен защищённый адрес: https://";
  const host = url.hostname.toLowerCase().replace(HOST_BRACKET_START_RE, "").replace(HOST_BRACKET_END_RE, "");
  if (PRIVATE_HOST_RE.test(host)) {
    return "Внутренние адреса проверять нельзя.";
  }
  if (!host.includes(".")) {
    return "Укажите домен, например https://example.com";
  }
  return null;
}

function safeCheckoutUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol === "https:") return true;
    return url.protocol === "http:" && (url.hostname === "127.0.0.1" || url.hostname === "localhost");
  } catch {
    return false;
  }
}

function readerText(value: string): string {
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

function displayPercent(value: string): string {
  return value.replace(/(\d)\.(\d)/g, "$1,$2");
}

function techUnmeasured(label: string, diagnosis: string): boolean {
  return UNMEASURED_TECH_RE.test(`${label} ${diagnosis}`);
}

function presentedZone(zone: { id: string; status: ZoneStatus; label: string; diagnosis: string }): {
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

function parseRate(value: string): number | null {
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

function formatInt(value: number): string {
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

function actionForms(category: string): { unit: [string, string, string]; back: string } {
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

function verdictText(input: {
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

function hostOf(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

const STATUS_STEPS = [
  { at: 0, text: "Сканирование структуры первого экрана..." },
  { at: 3, text: "Сопоставление элементов с 600+ воронками ниши..." },
  { at: 6, text: "Расчет математической модели конверсии..." },
  { at: 9, text: "Финализируем персональный расчет... Почти готово" },
] as const;

function useAnalysisProgress(active: boolean) {
  const [percent, setPercent] = useState(0);
  const [label, setLabel] = useState<string>(STATUS_STEPS[0].text);
  const intervalRef = useRef<number | null>(null);
  const finishTimeoutRef = useRef<number | null>(null);
  const finishingRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (finishTimeoutRef.current !== null) {
      window.clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!active) {
      clearTimers();
      finishingRef.current = false;
      setPercent(0);
      setLabel(STATUS_STEPS[0].text);
      return;
    }
    if (finishingRef.current) return;

    const started = Date.now();
    let current = 0;
    intervalRef.current = window.setInterval(() => {
      if (finishingRef.current) return;
      if (current < 70) current += 1.2;
      else if (current < 90) current += 0.5;
      else current += (99 - current) * 0.04;
      setPercent(Math.min(current, 98.9));
      const elapsed = (Date.now() - started) / 1000;
      let next: string = STATUS_STEPS[0].text;
      for (let index = STATUS_STEPS.length - 1; index >= 0; index -= 1) {
        const step = STATUS_STEPS[index];
        if (step && elapsed >= step.at) {
          next = step.text;
          break;
        }
      }
      setLabel((previous) => (previous === next ? previous : next));
    }, 100);

    return clearTimers;
  }, [active, clearTimers]);

  const finish = useCallback(() => {
    finishingRef.current = true;
    clearTimers();
    setPercent(100);
    setLabel("Готово!");
    return new Promise<void>((resolve) => {
      finishTimeoutRef.current = window.setTimeout(() => {
        finishTimeoutRef.current = null;
        resolve();
      }, 350);
    });
  }, [clearTimers]);

  return { percent, label, display: Math.floor(percent), finish };
}

function useCountUp(target: number): number {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(shown);

  useEffect(() => {
    const from = shownRef.current;
    if (from === target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shownRef.current = target;
      setShown(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 380);
      const eased = 1 - (1 - progress) ** 3;
      const next = Math.round(from + (target - from) * eased);
      shownRef.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}

const AnimatedLossCount = memo(function AnimatedLossCount({ count }: { count: number }) {
  const animated = useCountUp(count);
  return <span className="tabular-nums">{formatInt(animated)}</span>;
});

type ActionForms = { unit: [string, string, string]; back: string };

type LossCalculationBase = {
  forms: ActionForms;
  predicted: number | null;
  target: number | null;
  targetLabel: string;
  ownFormatted: string;
  benchFormatted: string;
};

function computeLossView(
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
    return blank("Верхнюю границу для этой страницы посчитать не из чего.", "Сначала нужен прогноз и норма ниши.");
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

async function readPrediction(response: Response, onStep?: (step: StepIndex) => void): Promise<PredictResponse> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/x-ndjson") || !response.body) {
    const text = await response.text();
    try {
      return JSON.parse(text) as PredictResponse;
    } catch {
      const hint =
        response.status === 504
          ? "Сервер Netlify превысил время ожидания (HTTP 504). Попробуйте более быструю модель через XAI_MODEL (например, grok-3-mini)."
          : `Сервер вернул некорректный ответ (HTTP ${response.status}).`;
      throw new Error(hint);
    }
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: PredictResponse | null = null;
  const consume = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as { type?: string; step?: StepIndex; payload?: PredictResponse };
    if (event.type === "step" && event.step) onStep?.(event.step);
    if (event.type === "result" && event.payload) result = event.payload;
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) consume(line);
  }
  if (buffer.trim()) consume(buffer);
  if (!result) {
    throw new Error(`Поток ответа прервался до получения результата (HTTP ${response.status}).`);
  }
  return result;
}

export function AuditApp() {
  const [url, setUrl] = useState("");
  const [clientError, setClientError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const [report, setReport] = useState<PredictResponse | null>(null);
  const [pro, setPro] = useState<ProReport | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [payNote, setPayNote] = useState<string | null>(null);
  const analysis = useAnalysisProgress(phase === "loading");
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  const focusTimerRef = useRef<number | null>(null);
  const predictAbortRef = useRef<AbortController | null>(null);

  const scheduleFocus = useCallback((element: HTMLElement | null, delayMs: number) => {
    if (focusTimerRef.current !== null) window.clearTimeout(focusTimerRef.current);
    focusTimerRef.current = window.setTimeout(() => {
      focusTimerRef.current = null;
      element?.focus();
    }, delayMs);
  }, []);

  useEffect(() => {
    return () => {
      if (focusTimerRef.current !== null) window.clearTimeout(focusTimerRef.current);
      predictAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get("payment");
    const auditId = params.get("audit_id");
    const orderId = params.get("order_id");
    if (!auditId) return;
    if (payment === "cancel") {
      setPayNote("Оплата отменена. Закрытая часть отчёта не открывалась.");
      return;
    }

    const controller = new AbortController();
    const maxAttempts = payment === "success" ? 15 : 1;
    if (payment === "success") {
      setConfirming(true);
      setPayNote(null);
    }

    async function poll(targetAuditId: string) {
      const qs = orderId ? `?order_id=${encodeURIComponent(orderId)}` : "";
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        if (attempt > 0) await new Promise((resolve) => window.setTimeout(resolve, 3000));
        if (controller.signal.aborted) return;
        try {
          const response = await fetch(`${import.meta.env.BASE_URL}api/v1/audits/${encodeURIComponent(targetAuditId)}${qs}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) continue;
          const audit = (await response.json()) as AuditStatus;
          if (!audit.free_report || controller.signal.aborted) continue;
          if (audit.is_paid && audit.pro_report) {
            setReport({
              input_url: audit.target_url,
              report_id: audit.audit_id,
              public_report: audit.free_report,
              error: null,
            });
            setPro(audit.pro_report);
            setPhase("done");
            setConfirming(false);
            return;
          }
          if (maxAttempts === 1) {
            setReport({
              input_url: audit.target_url,
              report_id: audit.audit_id,
              public_report: audit.free_report,
              error: null,
            });
            setPhase("done");
            return;
          }
        } catch {
          if (controller.signal.aborted) return;
        }
      }
      if (!controller.signal.aborted && payment === "success") {
        setConfirming(false);
        setPayNote("Оплата ещё не подтверждена. Если перевод уже отправлен, обновите страницу через минуту.");
      }
    }

    void poll(auditId);
    return () => controller.abort();
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const problem = validateUrl(url);
    setClientError(problem);
    if (problem) return;
    const trimmedUrl = url.trim();
    predictAbortRef.current?.abort();
    const controller = new AbortController();
    predictAbortRef.current = controller;
    setPhase("loading");
    setReport(null);
    setPro(null);
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/v1/predict`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({ url: trimmedUrl }),
        signal: controller.signal,
      });
      const payload = await readPrediction(response);
      if (controller.signal.aborted) return;
      if (payload.public_report) {
        await analysis.finish();
        if (controller.signal.aborted) return;
        setReport(payload);
        setPhase("done");
        scheduleFocus(resultRef.current, 50);
      } else {
        setReport(payload);
        setPhase("idle");
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      const detail = error instanceof Error && error.message ? error.message : null;
      setReport({
        input_url: trimmedUrl,
        report_id: null,
        public_report: null,
        error: {
          code: "NETWORK",
          message: detail
            ? `Не удалось связаться с сервисом прогноза: ${detail}`
            : "Не удалось связаться с сервисом прогноза. Попробуйте ещё раз.",
        },
      });
      setPhase("idle");
    }
  }

  const reset = useCallback(() => {
    setPhase("idle");
    setReport(null);
    setPro(null);
    setClientError(null);
    scheduleFocus(inputRef.current, 30);
  }, [scheduleFocus]);

  const serverError = report?.error && !report.public_report ? report.error : null;
  const reportBody = report?.public_report ?? null;

  return (
    <main className={cn("page-container mx-auto w-full max-w-md px-4 pt-6", phase === "done" && !pro ? "has-floating-bar" : "pb-10")}>
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-accent text-accent-fg shadow-card">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-bold leading-none text-fg">AI-аудит</span>
            <span className="mt-1 block text-xs text-muted tabular-nums">{APP_RELEASE}</span>
          </span>
        </div>
        <p className="rounded-full bg-surface px-3 py-2 text-xs font-semibold text-muted shadow-card">Первый экран</p>
      </header>

      {payNote && phase !== "done" ? (
        <p className="mt-4 text-sm leading-relaxed text-muted" role="status">
          {payNote}
        </p>
      ) : null}

      {phase !== "done" ? (
        <section className="mt-8">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-fg">
            Узнайте реальный потенциал конверсии вашего сайта
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Проверьте лендинг за 10 секунд: алгоритм сопоставит структуру первого экрана с бенчмарками вашей ниши и
            покажет, где вы теряете заявки.
          </p>

          <form onSubmit={onSubmit} noValidate className="mt-6">
            {confirming ? (
              <p className="text-sm leading-relaxed text-muted" role="status">
                Подтверждаем оплату…
              </p>
            ) : phase === "loading" ? (
              <div className="progress-card" role="status" aria-live="polite">
                <div className="progress-header">
                  <div className="progress-status-wrap">
                    <span className="progress-spinner-dot" aria-hidden="true" />
                    <span key={analysis.label} className={cn("progress-status-text step-in", analysis.percent >= 90 && analysis.percent < 100 && "is-waiting")}>
                      {analysis.label}
                    </span>
                  </div>
                  <span className="progress-value">{analysis.display}%</span>
                </div>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={analysis.display}
                  aria-label={analysis.label}
                >
                  <div className="progress-bar-fill" style={{ width: `${analysis.percent}%` }}>
                    <span className="progress-shimmer" aria-hidden="true" />
                  </div>
                </div>
                <p className="progress-hint">Обычно занимает 8–12 секунд</p>
              </div>
            ) : (
              <>
            <label htmlFor="page-url" className="sr-only">
              Адрес страницы
            </label>
            <div className="relative">
              <Link2 className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-subtle" aria-hidden="true" />
              <input
                ref={inputRef}
                id="page-url"
                name="url"
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://yoursite.ru"
                value={url}
                aria-invalid={Boolean(clientError)}
                aria-describedby={clientError ? "url-error" : undefined}
                onChange={(event) => {
                  setUrl(event.target.value);
                  if (clientError) setClientError(null);
                }}
                className={cn(
                  "h-16 w-full rounded-md bg-surface pr-14 pl-12 text-base text-fg shadow-card",
                  "placeholder:text-subtle placeholder:italic disabled:opacity-60",
                )}
              />
              <button
                type="submit"
                aria-label="Рассчитать конверсию бесплатно"
                className="press absolute top-1/2 right-2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-accent disabled:opacity-40"
              >
                <WandSparkles className="size-5" aria-hidden="true" />
              </button>
            </div>
            {clientError ? (
              <p id="url-error" className="mt-3 text-sm text-low" role="alert">
                {clientError}
              </p>
            ) : null}

                <p className="mt-6 text-sm font-medium text-muted">Или посмотрите пример разбора для вашей ниши</p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {EXAMPLES.map((example) => (
                    <button
                      key={example.url}
                      type="button"
                      onClick={() => {
                        setUrl(example.url);
                        setClientError(null);
                      }}
                      className={cn("press flex min-h-16 items-center gap-3 rounded-md px-3 text-left", example.chip)}
                    >
                      <example.Icon className="size-5 shrink-0 text-fg" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-fg">{example.label}</span>
                        <span className="block text-xs text-muted">{example.hint}</span>
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  className="press mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-accent text-base font-semibold text-accent-fg"
                >
                  Рассчитать конверсию бесплатно
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </>
            )}
          </form>

          {serverError ? (
            <div role="alert" className="mt-4 flex gap-3 rounded-lg bg-low-bg p-4 text-low shadow-card">
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Прогноз не собран</p>
                <p className="mt-1 text-sm leading-relaxed">{serverError.message}</p>
              </div>
            </div>
          ) : null}
        </section>
      ) : reportBody && report ? (
        <Report
          report={report}
          resultRef={resultRef}
          onReset={reset}
          pro={pro}
          onUnlocked={(unlockedPro, unlockedAuditId) => {
            setPro(unlockedPro);
            try {
              window.history.replaceState(null, "", `${import.meta.env.BASE_URL}?audit_id=${encodeURIComponent(unlockedAuditId)}`);
            } catch {
              /* ignore history error */
            }
          }}
        />
      ) : null}

      {phase !== "done" ? (
        <footer className="mt-10 text-xs leading-relaxed text-subtle">
          Оценка строится на базе исследования 600+ воронок Digital Applied. Не требует привязки карты.
        </footer>
      ) : null}
    </main>
  );
}

type PstVariant = {
  network: string;
  token: string;
  address: string;
  amount: string;
  rate?: string;
};

type PstOrderState = {
  orderUuid: string;
  amount: string;
  currency: string;
  expiresAt: string | null;
  status: string;
  variants: PstVariant[];
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function Report({
  report,
  resultRef,
  onReset,
  pro,
  onUnlocked,
}: {
  report: PredictResponse;
  resultRef: React.RefObject<HTMLElement | null>;
  onReset: () => void;
  pro: ProReport | null;
  onUnlocked: (proReport: ProReport, auditId: string) => void;
}) {
  const [gateMessage, setGateMessage] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [pstOrder, setPstOrder] = useState<PstOrderState | null>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [copiedField, setCopiedField] = useState<"address" | "amount" | null>(null);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [visitsRaw, setVisitsRaw] = useState("10000");
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const body = report.public_report;

  const viewModel = useMemo(() => {
    if (!body) return null;
    const categoryLabel = readerText(body.category_label);
    const categoryText = `${categoryLabel} ${readerText(body.summary)}`;
    const zones = body.zones.map((zone) => ({ zone, view: presentedZone(zone) }));
    const weakTitles = zones
      .filter(({ view }) => view.tone === "low" || view.tone === "mid")
      .map(({ zone }) => zone.title);
    const predicted = parseRate(body.predicted_conversion_rate);
    const high = parseRate(body.range_high);
    const median = body.niche_median === "—" ? null : parseRate(body.niche_median);
    const target = high !== null && predicted !== null && high > predicted ? high : median;
    const targetLabel = high !== null && predicted !== null && high > predicted ? body.range_high : body.niche_median;
    const lossBase: LossCalculationBase = {
      forms: actionForms(categoryText),
      predicted,
      target,
      targetLabel,
      ownFormatted: displayPercent(body.predicted_conversion_rate),
      benchFormatted: displayPercent(targetLabel),
    };
    return {
      categoryLabel,
      zones,
      verdict: verdictText({
        predictedLabel: body.predicted_conversion_rate,
        highLabel: body.range_high,
        medianLabel: body.niche_median,
        weakTitles,
      }),
      lossBase,
      host: hostOf(report.input_url),
      predictedDisplay: displayPercent(body.predicted_conversion_rate),
      rangeLowDisplay: displayPercent(body.range_low),
      rangeHighDisplay: displayPercent(body.range_high),
      nicheMedianDisplay: body.niche_median !== "—" ? displayPercent(body.niche_median) : null,
    };
  }, [body, report.input_url]);

  const proView = useMemo(() => {
    if (!pro) return null;
    return {
      unlockedPotentialCr: readerText(pro.unlocked_potential_cr),
      actionItems: pro.action_items.map((item) => ({
        key: item.title,
        title: readerText(item.title),
        action: readerText(item.action),
        expectedLift: item.expected_lift ? readerText(item.expected_lift) : null,
      })),
      antiPatterns: pro.anti_patterns.map((item) => ({ key: item, text: readerText(item) })),
      readyCopyFormulas: pro.ready_copy_formulas.map((item) => ({ key: item, text: readerText(item) })),
    };
  }, [pro]);

  const loss = useMemo(
    () =>
      viewModel
        ? computeLossView(viewModel.lossBase, visitsRaw)
        : { amount: "", detail: "", count: null, unit: null },
    [viewModel, visitsRaw],
  );

  const checkPstPaymentStatus = useCallback(
    async (auditId: string, orderUuid: string, manual = false) => {
      if (manual) setCheckingPayment(true);
      try {
        const res = await fetch(
          `${import.meta.env.BASE_URL}api/v1/audits/${encodeURIComponent(auditId)}?order_id=${encodeURIComponent(orderUuid)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return false;
        const data = (await res.json()) as AuditStatus & { order_status?: string };
        if (data.is_paid && data.pro_report) {
          setPstOrder(null);
          setGateMessage(null);
          onUnlocked(data.pro_report, auditId);
          return true;
        }
        if (data.order_status === "expired" || data.order_status === "failed") {
          setPstOrder((prev) => (prev ? { ...prev, status: data.order_status! } : null));
          setGateMessage(
            data.order_status === "expired"
              ? "Срок действия счёта истёк (30 мин). Нажмите «Забрать Pro-план», чтобы создать новый счёт."
              : "Платёж отменён или завершился с ошибкой. Попробуйте создать новый счёт.",
          );
          return true;
        }
        if (manual) {
          setGateMessage("Оплата пока в обработке. Как только транзакция подтвердится в сети, отчёт откроется автоматически.");
        }
      } catch {
        if (manual) setGateMessage("Не удалось проверить статус оплаты. Попробуйте ещё раз через несколько секунд.");
      } finally {
        if (manual) setCheckingPayment(false);
      }
      return false;
    },
    [onUnlocked],
  );

  useEffect(() => {
    if (!pstOrder || !report.report_id || pro) return;
    if (pstOrder.status === "expired" || pstOrder.status === "failed") return;
    const auditId = report.report_id;
    const orderUuid = pstOrder.orderUuid;
    const timer = window.setInterval(() => {
      void checkPstPaymentStatus(auditId, orderUuid, false);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [pstOrder, report.report_id, pro, checkPstPaymentStatus]);

  const handleCopy = useCallback(async (value: string, field: "address" | "amount") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 2000);
    } catch {
      /* ignore clipboard error */
    }
  }, []);

  const handleCheckout = useCallback(async () => {
    setPaying(true);
    setGateMessage(null);
    if (!report.report_id) {
      setGateMessage("Сначала дождитесь готового прогноза.");
      setPaying(false);
      return;
    }
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/v1/payments/create-checkout`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          audit_id: report.report_id,
          target_url: report.input_url,
        }),
      });
      const payload = (await response.json()) as {
        provider?: string;
        order_uuid?: string;
        payment_id?: string;
        amount?: string;
        currency?: string;
        expires_at?: string | null;
        status?: string;
        variants?: PstVariant[];
        checkout_url?: string;
        error?: { message?: string };
      };
      if (payload.status === "paid") {
        await checkPstPaymentStatus(report.report_id, payload.order_uuid ?? "", true);
        return;
      }
      if (payload.provider === "pst" && payload.order_uuid) {
        setSelectedVariantIdx(0);
        setPstOrder({
          orderUuid: payload.order_uuid,
          amount: payload.amount ?? "19.00",
          currency: payload.currency ?? "USD",
          expiresAt: payload.expires_at ?? null,
          status: payload.status ?? "pending",
          variants: Array.isArray(payload.variants) ? payload.variants : [],
        });
        return;
      }
      if (payload.checkout_url && safeCheckoutUrl(payload.checkout_url)) {
        window.location.assign(payload.checkout_url);
        return;
      }
      setGateMessage(payload.error?.message ?? "Оплата не открылась. Деньги не списаны, отчёт остаётся закрытым.");
    } catch {
      setGateMessage("Не удалось связаться с оплатой. Деньги не списаны.");
    } finally {
      setPaying(false);
    }
  }, [report.input_url, report.report_id, checkPstPaymentStatus]);

  const handleDownloadProPlan = useCallback(() => {
    if (!viewModel || !proView) return;
    const zonesHtml = viewModel.zones
      .map(
        ({ zone, view }) =>
          `<div class="card"><h3>${escapeHtml(zone.title)} — ${escapeHtml(view.label)}</h3><p>${escapeHtml(view.diagnosis)}</p></div>`,
      )
      .join("");
    const actionsHtml = proView.actionItems
      .map(
        (item, idx) =>
          `<div class="card"><h3>${idx + 1}. ${escapeHtml(item.title)}</h3><p>${escapeHtml(item.action)}</p>${
            item.expectedLift ? `<p class="lift">${escapeHtml(item.expectedLift)}</p>` : ""
          }</div>`,
      )
      .join("");
    const antiHtml = proView.antiPatterns.map((item) => `<li>${escapeHtml(item.text)}</li>`).join("");
    const formulasHtml = proView.readyCopyFormulas.map((item) => `<li>${escapeHtml(item.text)}</li>`).join("");
    const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<title>Pro-аудит конверсии — ${escapeHtml(viewModel.host)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #18181b; max-width: 780px; margin: 32px auto; padding: 0 20px; line-height: 1.55; }
  h1 { font-size: 24px; margin-bottom: 4px; }
  h2 { font-size: 18px; margin-top: 28px; border-bottom: 1px solid #e4e4e7; padding-bottom: 6px; }
  h3 { font-size: 15px; margin: 0 0 6px; }
  .meta { color: #52525b; font-size: 14px; margin-bottom: 20px; }
  .kpi { background: #f4f4f5; border-radius: 10px; padding: 14px 18px; margin: 16px 0; }
  .card { border: 1px solid #e4e4e7; border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; }
  .lift { color: #0f766e; font-weight: 600; margin-top: 6px; }
  ul { padding-left: 20px; }
  li { margin-bottom: 8px; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
  <h1>Pro-аудит конверсии: ${escapeHtml(viewModel.host)}</h1>
  <div class="meta">URL: ${escapeHtml(report.input_url)} · Категория: ${escapeHtml(viewModel.categoryLabel)}</div>
  <div class="kpi">
    <strong>Текущая оценка CR:</strong> ${escapeHtml(viewModel.predictedDisplay)} &nbsp;|&nbsp;
    <strong>Потенциал роста:</strong> до ${escapeHtml(proView.unlockedPotentialCr)}
    ${viewModel.nicheMedianDisplay ? `&nbsp;|&nbsp; <strong>Норма ниши:</strong> ${escapeHtml(viewModel.nicheMedianDisplay)}` : ""}
  </div>
  <p>${escapeHtml(viewModel.verdict)}</p>
  <h2>Экспресс-диагностика по зонам</h2>
  ${zonesHtml}
  <h2>План внедрения (Pro-аудит)</h2>
  ${actionsHtml}
  ${antiHtml ? `<h2>Анти-паттерны</h2><ul>${antiHtml}</ul>` : ""}
  ${formulasHtml ? `<h2>Готовые формулировки</h2><ul>${formulasHtml}</ul>` : ""}
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    const safeHost = viewModel.host.replace(/[^a-z0-9.-]+/gi, "_");
    link.download = `pro-audit-${safeHost}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  }, [viewModel, proView, report.input_url]);

  if (!body || !viewModel) return null;

  const showImage = Boolean(body.preview_image && failedImageUrl !== body.preview_image);
  const offerCount = loss.count !== null && loss.unit ? ` и вернуть ~${formatInt(loss.count)} ${loss.unit}` : "";
  const offerLabel = `Забрать Pro-план${offerCount} за $19`;
  const numericVisits = Number(visitsRaw) || 0;
  const sliderValue = Math.min(100000, Math.max(1000, numericVisits || 10000));

  return (
    <section ref={resultRef} tabIndex={-1} className="step-in mt-6 outline-none">
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={onReset} className="press inline-flex h-11 items-center gap-1 text-sm font-semibold text-fg">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Назад
        </button>
        <p className="min-w-0 rounded-lg bg-chip-sand px-3 py-2 text-right text-xs font-semibold leading-snug text-fg">
          {viewModel.categoryLabel}
        </p>
      </div>

      <div className="relative mt-5 overflow-hidden rounded-lg shadow-card">
        <div className="aspect-[5/3] bg-chip-sky">
          {showImage && body.preview_image ? (
            <img
              src={body.preview_image}
              alt=""
              onError={() => setFailedImageUrl(body.preview_image ?? null)}
              className="size-full object-cover outline outline-1 -outline-offset-1 outline-fg/10"
            />
          ) : (
            <div className="flex h-full flex-col justify-between p-5">
              <p className="text-xs font-semibold text-muted">страница</p>
              <p className="text-3xl font-extrabold tracking-tight text-fg">{viewModel.host}</p>
            </div>
          )}
        </div>
        <div className="glass absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-full px-3 py-2 shadow-card">
          <span className={cn("rounded-full px-2.5 py-1 text-sm font-bold tabular-nums", BAND_CLASS[body.band])}>
            {viewModel.predictedDisplay}
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-fg">Оценка CR</span>
            <span className="block truncate text-xs text-muted">
              потенциал {viewModel.rangeLowDisplay}–{viewModel.rangeHighDisplay}
              {viewModel.nicheMedianDisplay ? ` · норма ${viewModel.nicheMedianDisplay}` : ""}
            </span>
          </span>
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-fg">
        Ожидаемый потенциал: {viewModel.rangeLowDisplay} – {viewModel.rangeHighDisplay}
        {viewModel.nicheMedianDisplay ? ` · норма ниши ${viewModel.nicheMedianDisplay}` : ""}. {viewModel.verdict}
      </p>

      <h2 className="mt-8 text-lg font-bold text-fg">Экспресс-диагностика</h2>
      <div className="mt-3 space-y-3">
        {viewModel.zones.map(({ zone, view }) => (
          <article key={zone.id} className="rounded-lg bg-surface p-4 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-semibold text-fg">{zone.title}</h3>
              <span className={cn("inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", BADGE_NAME[view.tone])}>
                {view.label}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">{view.diagnosis}</p>
          </article>
        ))}
      </div>

      <div className="mt-6 rounded-lg bg-surface p-4 shadow-card">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-chip-sky text-accent">
            <Lock className="size-4" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-bold leading-snug text-fg">{HEADLINE_TEXT}</h2>
        </div>

        <div className="mt-5">
          <label htmlFor="monthly-visits" className="block text-sm font-semibold text-fg">
            Визитов в месяц
          </label>
          <div className="mt-2 flex items-center gap-3">
            <input
              id="monthly-visits"
              inputMode="numeric"
              autoComplete="off"
              aria-describedby="loss-amount"
              value={visitsRaw ? formatInt(numericVisits) : ""}
              onChange={(event) => {
                setVisitsRaw(event.target.value.replace(/\D/g, "").slice(0, 8));
              }}
              className="h-12 w-full rounded-md bg-bg px-3 text-base font-semibold text-fg tabular-nums"
            />
            <span className="text-sm text-muted">визитов</span>
          </div>
          <div className="mt-4 flex h-11 items-center">
            <input
              type="range"
              min={1000}
              max={100000}
              step={1000}
              value={sliderValue}
              aria-label="Визиты в месяц"
              onChange={(event) => setVisitsRaw(event.target.value)}
              className="w-full"
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {TRAFFIC_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={visitsRaw === String(preset)}
                onClick={() => setVisitsRaw(String(preset))}
                className={cn(
                  "press h-11 rounded-full px-3 text-sm font-semibold tabular-nums",
                  visitsRaw === String(preset) ? "bg-accent text-accent-fg" : "bg-bg text-fg",
                )}
              >
                {formatInt(preset)}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 rounded-md bg-low-bg px-4 py-3">
          <p className="text-xs font-semibold text-low">
            при объёме <span className="tabular-nums">{formatInt(numericVisits)}</span> визитов
          </p>
          <p id="loss-amount" className="mt-1 text-base font-bold leading-relaxed text-low" aria-live="polite">
            {loss.count !== null && loss.unit ? (
              <>
                Теряете минимум: ~<AnimatedLossCount count={loss.count} /> {loss.unit} в месяц
              </>
            ) : (
              loss.amount
            )}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted">{loss.detail}</p>
        </div>

        {proView ? (
          <div className="pro-print pro-reveal mt-5 space-y-3">
            <p className="text-sm font-semibold text-fg">Потенциал до {proView.unlockedPotentialCr}</p>
            {proView.actionItems.map((item) => (
              <article key={item.key} className="rounded-lg bg-bg p-4">
                <h3 className="text-base font-bold text-fg">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{item.action}</p>
                {item.expectedLift ? <p className="mt-2 text-sm font-semibold text-accent">{item.expectedLift}</p> : null}
              </article>
            ))}
            {proView.antiPatterns.length > 0 ? (
              <div>
                <h3 className="text-sm font-bold text-fg">Анти-паттерны</h3>
                <ul className="mt-2 space-y-2 text-sm leading-relaxed text-fg">
                  {proView.antiPatterns.map((item) => (
                    <li key={item.key}>{item.text}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {proView.readyCopyFormulas.length > 0 ? (
              <div>
                <h3 className="text-sm font-bold text-fg">Готовые формулировки</h3>
                <ul className="mt-2 space-y-2 text-sm leading-relaxed text-fg">
                  {proView.readyCopyFormulas.map((item) => (
                    <li key={item.key}>{item.text}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="no-print mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleDownloadProPlan}
                className="press flex h-14 w-full items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-fg"
              >
                Скачать Pro-отчёт (файл)
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="press flex h-12 w-full items-center justify-center rounded-full bg-bg text-sm font-semibold text-fg"
              >
                Распечатать / Сохранить в PDF
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm font-semibold text-fg">Что вы получите в Pro-плане</p>
            <ul className="mt-3 list-none space-y-3 p-0 text-sm leading-relaxed text-fg">
              {PRO_PLAN_FEATURES.map((item) => (
                <li key={item} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            {pstOrder ? (
              <div className="mt-5 rounded-lg bg-bg p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-fg">Оплата Pro-аудита ($19) через PST.NET</p>
                  <button
                    type="button"
                    onClick={() => setPstOrder(null)}
                    className="text-xs font-semibold text-muted underline"
                  >
                    Закрыть
                  </button>
                </div>
                {pstOrder.variants.length > 0 ? (
                  <>
                    <p className="mt-2 text-xs text-muted">Выберите сеть и токен для перевода:</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {pstOrder.variants.map((variant, idx) => (
                        <button
                          key={`${variant.network}-${variant.token}-${idx}`}
                          type="button"
                          onClick={() => setSelectedVariantIdx(idx)}
                          className={cn(
                            "press rounded-full px-3 py-1.5 text-xs font-semibold",
                            selectedVariantIdx === idx ? "bg-accent text-accent-fg" : "bg-surface text-fg",
                          )}
                        >
                          {variant.token.toUpperCase()} ({variant.network})
                        </button>
                      ))}
                    </div>
                    {(() => {
                      const active = pstOrder.variants[selectedVariantIdx] ?? pstOrder.variants[0];
                      if (!active) return null;
                      return (
                        <div className="mt-4 space-y-3">
                          <div className="rounded-md bg-surface p-3">
                            <p className="text-xs text-muted">Точная сумма к отправке</p>
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <span className="font-mono text-sm font-bold text-fg">
                                {active.amount} {active.token.toUpperCase()}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopy(active.amount, "amount")}
                                className="press rounded-md bg-bg px-2.5 py-1 text-xs font-semibold text-fg"
                              >
                                {copiedField === "amount" ? "Скопировано" : "Копировать"}
                              </button>
                            </div>
                          </div>
                          <div className="rounded-md bg-surface p-3">
                            <p className="text-xs text-muted">Адрес депозита ({active.network})</p>
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <span className="min-w-0 break-all font-mono text-xs font-semibold text-fg">
                                {active.address}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopy(active.address, "address")}
                                className="press shrink-0 rounded-md bg-bg px-2.5 py-1 text-xs font-semibold text-fg"
                              >
                                {copiedField === "address" ? "Скопировано" : "Копировать"}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </>
                ) : (
                  <p className="mt-2 text-sm text-muted">
                    Счёт {pstOrder.orderUuid} создан ({pstOrder.amount} {pstOrder.currency}), но PST.NET не вернул доступные варианты оплаты. Проверьте включённые сети и токены в настройках магазина PST.
                  </p>
                )}
                <p className="mt-3 text-xs text-muted">
                  Счёт действует 30 минут. После подтверждения перевода в сети Pro-отчёт откроется автоматически.
                </p>
                <button
                  type="button"
                  disabled={checkingPayment}
                  onClick={() => report.report_id && void checkPstPaymentStatus(report.report_id, pstOrder.orderUuid, true)}
                  className="press mt-3 flex h-12 w-full items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-fg disabled:opacity-60"
                >
                  {checkingPayment ? "Проверяем оплату…" : "Я оплатил — проверить статус"}
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  disabled={paying}
                  onClick={handleCheckout}
                  className="press mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 text-center text-sm font-semibold leading-snug text-accent-fg disabled:opacity-60"
                >
                  <span className="min-w-0 text-balance">{paying ? "Создаём счёт…" : offerLabel}</span>
                  {paying ? null : <ArrowRight className="size-4 shrink-0" aria-hidden="true" />}
                </button>
                <p className="mt-3 text-center text-xs leading-relaxed text-muted">{PAYBACK_TEXT}</p>
              </>
            )}
            {gateMessage ? (
              <p className="mt-3 text-sm leading-relaxed text-muted" role="status">
                {gateMessage}
              </p>
            ) : null}
          </>
        )}
      </div>

      {proView ? null : (
        <div className="pro-floating-bar no-print">
          <div className="pro-bar-main">
            <div className="pro-price-block">
              <span className="pro-label">Pro-аудит</span>
              <span className="pro-amount">$19</span>
            </div>
            <div className="pro-actions-block">
              <button type="button" disabled={paying} onClick={handleCheckout} className="pro-btn-submit">
                {paying ? "Открываем…" : "Забрать план"}
              </button>
              <button type="button" disabled={paying} onClick={handleCheckout} className="pro-sub-link">
                Оформить Pro-подписку
              </button>
            </div>
          </div>
          <div className="pro-bar-footer">{PAYBACK_TEXT}</div>
        </div>
      )}
    </section>
  );
}
