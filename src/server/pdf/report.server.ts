import { AuditSnapshotSchema } from "../reports/snapshot.ts";
import { checkVocabulary } from "../reports/guards.ts";
import { snapshotView } from "./snapshot-view.ts";
import { keys } from "../reports/assessment.ts";
import { funnelMetric, validateCopy } from "../reports/report-copy.ts";
import { embedScreenshot } from "./screenshot.ts";
import { rgb } from "pdf-lib";
import type { Locale } from "../../i18n/constants.ts";
import type { ProReport, PublicReport } from "../../lib/predict-types.ts";
import { createLayout, white } from "./layout.server.ts";
import { detectTracking } from "../scraping/readiness.ts";

type Input = { locale: Locale; report: ProReport; site?: string; overview?: PublicReport };
const navy = rgb(0.055, 0.105, 0.21),
  blue = rgb(0.15, 0.31, 0.89),
  mint = rgb(0.03, 0.46, 0.39),
  muted = rgb(0.29, 0.35, 0.45),
  pale = rgb(0.94, 0.96, 0.995),
  line = rgb(0.85, 0.89, 0.95),
  amber = rgb(0.63, 0.35, 0.02),
  red = rgb(0.77, 0.15, 0.19);

export async function renderReportPdf({ locale, report, site }: Input) {
  const snapshot =
    report.extended?.snapshot === undefined
      ? undefined
      : AuditSnapshotSchema.parse(report.extended.snapshot);
  if (snapshot) locale = snapshot.meta.locale;
  const copyV2 = snapshot?.generatedCopy;
  const t = (ru: string, en: string) => (locale === "ru" ? ru : en);
  const plan = report.extended;
  const a = snapshot ? undefined : plan?.preAudit;
  const audit = snapshot ? snapshotView(snapshot) : plan?.assessment;
  if (audit && report.readiness_score !== audit.score) throw Error("Inconsistent report score");
  const generated =
    !snapshot && plan?.assessment
      ? validateCopy(plan.assessment, { ...plan?.copy, variants: plan?.variants })
      : undefined;
  const local = audit?.geoProfile === "RU_CIS";
  const stages = audit?.stages;
  const current = audit
    ? {
        headline: audit.hero.h1,
        subtitle: audit.hero.subheadline,
        cta: audit.hero.visibleHeroCtas.join(" · "),
      }
    : a?.current;
  const screens = plan?.screens ?? [];
  const mobile = screens.find((s) => s.device === "mobile");
  const lcp = mobile?.lcpMs;
  const unknown = t("Нет данных", "No data");
  const title = audit?.title || a?.title || site || t("Мужские кроссовки", "Men’s sneakers");
  const { doc, text, link } = await createLayout("Convertly · " + title, locale);
  const pages = doc.getPages();
  const date = snapshot?.meta.auditedAt ?? new Date().toISOString().slice(0, 10);
  const telegram = new URL("https://t.me/adsmachine1");
  function box(p: number, x: number, y: number, w: number, h: number, color = pale) {
    pages[p - 1].drawRectangle({ x, y: 740 - y - h, width: w, height: h, color });
  }
  function label(
    p: number,
    str: string,
    x: number,
    y: number,
    w: number,
    h: number,
    size = 20,
    color = navy,
    bold = false,
  ) {
    if (snapshot && p >= 4) checkVocabulary(snapshot.classification.forbiddenTerms, str);
    text(p, str, x, y + 0.72 * size, w, y + h, size, {
      color,
      weight: bold ? 700 : 400,
      leading: 1.28,
    });
  }
  const headings = [
    t("Оценка первого экрана", "First-screen score"),
    t("Первый экран на двух устройствах", "First impressions across devices"),
    t("Два варианта первого экрана", "Two opening messages to test"),
    t("Как проверить учёт обращений", "Ad tracking and performance"),
    audit && !audit.verifiedIssues.length
      ? t("Контрольные проверки", "Control checks")
      : t("Приоритетные эксперименты", "Prioritized experiments"),
    t("Как проверить результат", "How to validate the outcome"),
    t("Что остаётся за пределами сканирования", "What the scan cannot see"),
  ];
  pages.forEach((page, i) => {
    const p = i + 1;
    box(p, 0, 0, 1200, 7, blue);
    label(
      p,
      site
        ? snapshot
          ? "PERFORMANCE   /   PRE-AUDIT V2"
          : "PERFORMANCE   /   PRE-AUDIT"
        : snapshot
          ? t(
              "ПРИМЕР   /   PRE-AUDIT V2   /   УСЛОВНЫЕ ДАННЫЕ",
              "SAMPLE   /   PRE-AUDIT V2   /   ILLUSTRATIVE DATA",
            )
          : t("ПРИМЕР   /   РАЗБОР ТЕКСТА", "SAMPLE   /   COPY REVIEW"),
      52,
      36,
      700,
      25,
      15,
      blue,
      true,
    );
    label(p, date, 1034, 36, 120, 23, 16, muted);
    label(p, headings[i], 52, 78, 1100, 65, 43, navy, true);
    box(p, 52, 674, 1096, 1, line);
    page.drawSvgPath("M35.25 4.51A22.5 22.5 0 1 0 45.38 31H31.83A10.5 10.5 0 1 1 25.75 13.65Z", {
      x: 51,
      y: 48,
      scale: 0.6,
      color: blue,
    });
    page.drawSvgPath("M46.5 5V17L37.5 26H18.5L39.5 5Z", { x: 51, y: 48, scale: 0.6, color: mint });
    label(p, "Convertly", 86, 697, 140, 28, 21, navy, true);
    label(p, "Telegram   /   @adsmachine1", 245, 700, 370, 23, 16, blue, true);
    link(p, 245, 712, 230, telegram);
    label(p, "0" + p + "   /   07", 1065, 700, 90, 25, 16, muted, true);
  });
  label(1, title, 52, 157, 1096, 57, 31, navy, true);
  label(
    1,
    snapshot?.meta.url ||
      a?.url ||
      site ||
      t("Анонимный пример без инструментальных замеров", "Anonymous example without measurements"),
    52,
    220,
    1096,
    38,
    16,
    muted,
  );
  const checks = [
    [t("Оффер · H1 и подзаголовок", "Offer · H1 and subheading"), a?.checks.offer],
    [
      t("Доверие · маркеры социального доказательства", "Trust · social proof signals"),
      a?.checks.trust,
    ],
    [t("CTA · виден на обоих устройствах", "CTA · visible on both devices"), a?.checks.cta],
    [t("Мобильная загрузка · LCP < 2,5 с", "Mobile load · LCP < 2.5 s"), a?.checks.mobile],
    [
      t("Трекинг · минимум два из трёх пикселей", "Tracking · at least two of three pixels"),
      a?.checks.tracking,
    ],
  ] as const;
  const score = audit?.score ?? a?.score;
  const names = [
    t("Оффер", "Offer"),
    t("Доверие", "Trust"),
    "CTA",
    t("Мобильный LCP", "Mobile LCP"),
    t("Аналитика", "Tracking"),
  ];
  const levels =
    locale === "ru"
      ? { strong: "Сильно", partial: "Частично", weak: "Слабо", critical: "Критично" }
      : { strong: "Strong", partial: "Partial", weak: "Weak", critical: "Critical" };
  const colorFor = (n: number) => (n === 20 ? mint : n === 13 ? blue : n === 6 ? amber : red);
  for (let j = 0; j < 100; j++) {
    const angle = Math.PI / 2 - (j * Math.PI) / 50;
    pages[0].drawLine({
      start: { x: 201 + 111 * Math.cos(angle), y: 347 + 111 * Math.sin(angle) },
      end: { x: 201 + 127 * Math.cos(angle), y: 347 + 127 * Math.sin(angle) },
      thickness: 6,
      color: j < (score ?? 0) ? blue : line,
    });
  }
  label(
    1,
    score == null ? "—" : String(score),
    score === 100 ? 143 : score && score > 0 ? 162 : 181,
    352,
    130,
    72,
    61,
    navy,
    true,
  );
  label(1, "/ 100", 177, 434, 75, 27, 19, muted);
  checks.forEach(([name, pass], i) => {
    const y = 269 + i * 52;
    box(1, 390, y + 39, 758, 1, line);
    if (audit) {
      const c = audit.criteria[keys[i]];
      box(1, 390, y + 38, 758 * (c.score / 20), 3, colorFor(c.score));
      label(1, names[i], 390, y, 172, 34, 19, navy, true);
      label(1, c.caption, 566, y, 360, 34, 17, muted);
      label(1, levels[c.status], 934, y, 105, 34, 16, colorFor(c.score), true);
      label(1, c.score + " / " + c.maxScore, 1060, y, 90, 34, 18, colorFor(c.score), true);
      return;
    }
    label(1, name, 390, y, 570, 34, 20);
    label(
      1,
      pass == null ? unknown : pass ? "+20" : "0 / 20",
      1003,
      y,
      140,
      32,
      19,
      pass ? mint : muted,
      true,
    );
  });
  const issue = checks.find(([, pass]) => pass === false)?.[0].split(" · ")[0];
  box(1, 52, 548, 1096, 104, navy);
  label(
    1,
    audit
      ? audit.cap ||
          (audit.verifiedIssues.length
            ? t("Приоритет проверки — ", "Check first · ") +
              names[keys.indexOf(audit.verifiedIssues[0])] +
              ". " +
              audit.summary +
              "."
            : audit.summary)
      : issue
        ? t(
            `Зона риска — ${issue === "CTA" ? issue : issue.toLowerCase()}. До увеличения бюджета проверьте, как этот фактор влияет на стоимость привлечения клиента (CAC).`,
            `Risk area — ${issue}. Check the impact on customer acquisition cost (CAC) before scaling spend.`,
          )
        : score === 100
          ? t(
              "Все пять сигналов подтверждены. Фактический CAC можно проверить только по расходам и оплатам.",
              "All five signals are present. Actual CAC requires spend and payment data.",
            )
          : t(
              "Непроверенные критерии не дают баллов. Для оценки CAC нужны расходы и данные о клиентах.",
              "Unknown checks earn no points. CAC requires spend and customer data.",
            ),
    77,
    571,
    1040,
    65,
    22,
    white,
    true,
  );

  for (const device of ["desktop", "mobile"] as const) {
    const desk = device === "desktop",
      s = screens.find((v) => v.device === device),
      x = desk ? 52 : 832,
      w = desk ? 750 : 316;
    label(
      2,
      (desk ? "DESKTOP" : "MOBILE") + "   /   " + (s?.width ?? (desk ? 1920 : 375)) + " px",
      x,
      151,
      w,
      26,
      16,
      blue,
      true,
    );
    box(2, x, 186, w, 308);
    const img = await embedScreenshot(doc, s?.jpeg);
    if (img) {
      const fit = img.scaleToFit(w, 308);
      pages[1].drawImage(img, {
        ...fit,
        x: x + (w - fit.width) / 2,
        y: 246 + (308 - fit.height) / 2,
      });
    } else
      label(2, t("Снимок недоступен", "Capture unavailable"), x + 24, 320, w - 48, 48, 20, muted);
    if (audit) {
      const d = audit.devices.find((v) => v.device === device);
      const x = desk ? 52 : 615;
      label(
        2,
        (desk ? "Desktop" : "Mobile") + "   /   " + (d?.action ?? unknown),
        x,
        509,
        532,
        45,
        18,
        navy,
        true,
      );
      label(2, d?.trust ?? unknown, x, 558, 528, 45, 17, muted);
      if (!desk && d && d.coverage > 0.2) box(2, x - 4, 592, 535, 41, pale);
      if (!desk && d)
        label(
          2,
          d.coverage > 0.2
            ? t(
                "Служебные элементы (cookie/меню) перекрывают ~" +
                  Math.round(d.coverage * 100) +
                  "% первого экрана",
                "Overlays obscure ~" + Math.round(d.coverage * 100) + "% of the first screen",
              )
            : t("Перекрытие экрана", "Mobile overlay") + " · " + Math.round(d.coverage * 100) + "%",
          x,
          596,
          530,
          39,
          15,
          muted,
        );
      continue;
    }
    const fold = s?.fold;
    const desc = !fold
      ? unknown
      : !fold.cta
        ? t("CTA не распознан", "No CTA identified")
        : fold.above
          ? t("CTA виден", "CTA visible")
          : fold.top != null && fold.top >= (desk ? 800 : 600)
            ? t("CTA ниже сгиба", "CTA below fold")
            : t("CTA виден не полностью или перекрыт", "CTA clipped or obscured");
    const pos = fold?.top == null ? "" : " · " + fold.top + " px";
    const col = desk ? 52 : 615;
    label(
      2,
      (desk ? "Desktop · 800 px" : "Mobile · 600 px") + "   /   " + desc + pos,
      col,
      521,
      530,
      52,
      19,
      navy,
      true,
    );
    label(
      2,
      !fold
        ? t("Видимость доказательств не проверена.", "Proof visibility unknown.")
        : fold.proof
          ? t("Видны упоминания отзывов или клиентов.", "Review or customer signals visible.")
          : t(
              "Маркеры отзывов или клиентов до сгиба не найдены.",
              "No review or customer signals detected above the fold.",
            ),
      col,
      582,
      520,
      72,
      18,
      muted,
    );
  }
  if (audit) {
    for (const [i, id] of (["trust", "cta"] as const).entries()) {
      const c = audit.criteria[id];
      label(
        2,
        names[i + 1] + " · " + c.score + "/20 · " + c.caption,
        52 + 563 * i,
        637,
        534,
        29,
        16,
        colorFor(c.score),
        true,
      );
    }
  }
  const cols = [
    t("Сейчас", "Current"),
    t("A   /   Холодный трафик", "A   /   Cold traffic"),
    t("B   /   Быстрый старт", "B   /   Quick start"),
  ];
  cols.forEach((name, i) => {
    const x = 52 + i * 370;
    const v = copyV2?.heroVariants[i === 1 ? "coldTraffic" : "fastStart"];
    const copy =
      i === 0
        ? current
        : v
          ? { headline: v.h1, subtitle: v.subheadline, cta: v.cta }
          : (generated?.variants ?? plan?.variants)?.[i - 1];
    box(3, x, 165, 356, 470, i ? pale : navy);
    label(3, name, x + 22, 194, 312, 44, 22, i ? blue : white, true);
    [copy?.headline, copy?.subtitle, copy?.cta].forEach((value, k) => {
      const y = [258, 398, 548][k];
      label(
        3,
        ["H1", t("Подзаголовок", "Subheading"), "CTA"][k],
        x + 22,
        y,
        310,
        21,
        15,
        i ? muted : line,
        true,
      );
      label(
        3,
        value || "—",
        x + 22,
        y + 29,
        312,
        [96, 104, 47][k],
        k === 0 ? 26 : 20,
        i ? navy : white,
        k !== 1,
      );
    });
  });
  const tags = audit?.tags ?? a?.tracking_status ?? detectTracking("");
  const found = tags.filter((tag) => tag.found).map((tag) => tag.name);
  const noPixel = a && !found.some((name) => ["GA4", "Google Ads", "Meta Pixel"].includes(name));
  const rows = [
    ...tags.map((tag, i) => ({
      name: tag.name,
      status:
        snapshot && audit?.hasConsentBanner
          ? [
              audit.tags[i].pre ? t("Да", "Yes") : t("Нет", "No"),
              audit.consentMeasured ? (audit.tags[i].post ? t("Да", "Yes") : t("Нет", "No")) : "—",
            ].join("       /       ")
          : !a && !audit
            ? unknown
            : tag.found
              ? t("Найдено", "Detected")
              : t("Не обнаружено", "Not detected"),
      color: !a && !audit ? muted : tag.found ? mint : amber,
    })),
    {
      name: "Mobile LCP",
      status: audit
        ? audit.criteria.mobile.caption + " · " + audit.criteria.mobile.score + "/20"
        : lcp == null
          ? unknown
          : lcp + " ms · " + (lcp < 2500 ? "OK" : t("Критично", "Critical")),
      color: audit
        ? colorFor(audit.criteria.mobile.score)
        : lcp == null
          ? muted
          : lcp < 2500
            ? mint
            : red,
    },
  ];
  if (snapshot && audit?.hasConsentBanner)
    label(
      4,
      t("До согласия / После согласия", "Before consent / After consent"),
      337,
      136,
      310,
      24,
      16,
      muted,
      true,
    );
  rows.forEach(({ name, status, color }, i) => {
    const y = 173 + i * Math.min(54, Math.floor(489 / rows.length));
    box(4, 52, y + 39, 572, 1, line);
    label(4, name, 52, y, 270, 34, 20, navy, true);
    box(4, 333, y + 5, 10, 10, color);
    label(4, status, 357, y, 265, 34, 19, color, true);
  });
  box(4, 660, 157, 488, 487, pale);
  const tracking = audit?.criteria.tracking;
  const consent = !audit?.hasConsentBanner
    ? ""
    : !audit.consentMeasured
      ? t(
          " Повторная проверка после согласия недоступна.",
          " A post-consent check was unavailable.",
        )
      : audit.addedAfterConsent.length
        ? t(" После согласия появились ", " After consent we detected ") +
          audit.addedAfterConsent.join(", ") +
          "."
        : t(
            " После согласия новых сигналов не обнаружено.",
            " No additional tags appeared after consent.",
          );
  label(
    4,
    tracking
      ? (local ? t("Россия и СНГ", "Russia and CIS") : t("Международный профиль", "Global")) +
          "   /   " +
          tracking.score +
          " / " +
          tracking.maxScore
      : noPixel
        ? t("Нет сигналов", "No signals")
        : t("Границы проверки", "Scope"),
    687,
    190,
    430,
    54,
    24,
    tracking ? colorFor(tracking.score) : blue,
    true,
  );
  label(
    4,
    tracking ? tracking.caption + "." + consent : a ? found.join(" · ") || unknown : unknown,
    687,
    250,
    425,
    114,
    20,
  );
  label(
    4,
    audit?.callMissing
      ? t(
          "В шапке указан телефон. Коллтрекинг не обнаружен. Сверьте звонки с источниками трафика.",
          "Header phone detected. No call tracking detected. Match calls to traffic sources.",
        )
      : t(
          "Даже если тег найден, событие может не попасть в аналитику. Выполните тестовое действие и проверьте, появилось ли событие.",
          "A tag alone does not confirm that analytics recorded the event. Perform a test action and check for the matching event.",
        ),
    687,
    375,
    425,
    116,
    19,
  );
  label(
    4,
    t(
      "Серверные сигналы определяются косвенно. LCP измеряется в лабораторном браузере через прокси.",
      "Server-side signals are indirect. LCP is a lab observation through a proxy.",
    ),
    687,
    518,
    421,
    105,
    17,
    muted,
  );
  const effort =
    locale === "ru"
      ? { low: "Низкая", medium: "Средняя", high: "Высокая" }
      : { low: "Low", medium: "Medium", high: "High" };
  const tests = copyV2
    ? copyV2.experiments.map((e) => [
        names[keys.indexOf(e.linkedIssueId)] + " · " + e.hypothesis,
        e.funnelImpact,
        effort[e.complexity.toLowerCase() as keyof typeof effort],
        e.timeToFirstData,
      ])
    : plan?.assessment && generated
      ? generated.experiments.map((e) => [
          names[keys.indexOf(e.issue)] + " · " + e.hypothesis,
          funnelMetric(plan.assessment!, e.issue),
          effort[e.effort],
          e.issue === "tracking" ? "1–3" : e.effort === "high" ? "14–21" : "7–14",
        ])
      : report.action_items.map((item) => [
          item.title,
          item.priority?.check || item.action,
          item.priority ? effort[item.priority.effort] : unknown,
          "7–14",
        ]);
  const headers = [
    t("Гипотеза", "Hypothesis"),
    t("Влияние на воронку", "Funnel metric"),
    t("Сложность внедрения", "Implementation effort"),
    t("Срок до первых данных", "Time to first data"),
  ];
  const xs = [52, 477, 762, 945, 1148];
  box(5, 52, 162, 1096, 75, navy);
  [headers, ...tests.slice(0, 4)].forEach((row, i) => {
    const y = i ? 237 + (i - 1) * 88 : 162;
    if (i && i % 2) box(5, 52, y, 1096, 88);
    row.forEach((v, j) =>
      label(
        5,
        i && j === 3 ? v + t(" дней", " days") : v,
        xs[j] + 15,
        y + 17,
        xs[j + 1] - xs[j] - 30,
        i ? 61 : 47,
        i ? 18 : 17,
        i ? (j === 2 ? blue : navy) : white,
        !i || j === 2,
      ),
    );
  });
  label(
    5,
    t(
      "Сроки ориентировочные при достаточном трафике. Первые данные ещё не означают, что выборка набрана.",
      "Timing assumes sufficient traffic. Early data does not establish a conclusive result.",
    ),
    52,
    608,
    1090,
    52,
    18,
    muted,
  );
  box(6, 52, 162, 1096, 97, navy);
  label(
    6,
    copyV2?.verificationFunnelChain ??
      stages?.join("  →  ") ??
      t("Визит → Целевое действие → Оплата", "Visit → Target action → Payment"),
    79,
    184,
    1035,
    61,
    26,
    white,
    true,
  );
  const methods = [
    [
      t("Достаточный трафик", "Sufficient traffic"),
      t(
        "Проведите A/B-тест со случайным распределением пользователей. До запуска задайте минимальный значимый эффект и рассчитайте выборку по базовой конверсии, мощности и уровню значимости. Закрепите вариант за пользователем.",
        "Run a randomized A/B test. Set the smallest meaningful effect and calculate sample size from baseline conversion, power and significance level. Keep each user in one group.",
      ),
    ],
    [
      t("Ограниченный трафик", "Limited traffic"),
      t(
        "Соберите сопоставимые когорты внутри каждого канала. Зафиксируйте доли кампаний, устройств и сегментов, задайте одинаковое окно наблюдения. Если состав групп меняется, укажите ограничение в выводе.",
        "Build comparable cohorts within each channel. Control campaign, device and audience mix and use the same observation window. Document any shifts in group composition.",
      ),
    ],
  ];
  methods.forEach(([h, b], i) => {
    const x = 52 + 565 * i;
    label(6, h, x, 305, 523, 43, 26, blue, true);
    label(6, b, x, 367, 514, 192, 21);
  });
  box(6, 52, 574, 1096, 1, line);
  label(
    6,
    stages
      ? t(
          "Сравните долю посетителей, прошедших путь «",
          "Compare the share of visitors completing “",
        ) +
          stages[0] +
          " → " +
          stages.at(-1) +
          t(
            "» в каждой группе. Используйте одинаковый период наблюдения.",
            "” in each group. Use the same observation period.",
          )
      : t(
          "Не сравнивайте соседние недели. Сезонность и колебания аукциона искажают результат. Клик по кнопке используйте только для диагностики.",
          "Avoid week-over-week comparisons. Seasonality and auction volatility distort results. Use button clicks only for diagnosis.",
        ),
    52,
    600,
    1080,
    63,
    19,
    muted,
  );
  const stack = local ? t("Метрика и CRM", "Metrica and CRM") : "GA4 / CAPI";
  const outcome = stages?.at(-1);
  const steps = [
    [
      t("Самостоятельно за 1–3 дня", "On your own in 1–3 days"),
      t(
        "Выберите первую гипотезу из таблицы и назначьте ответственного.",
        "Choose one experiment and assign an owner.",
      ),
      t(
        "Сохраните контрольную версию и проверьте весь путь на реальном телефоне.",
        "Save the control and walk through the journey on a real phone.",
      ),
      snapshot
        ? t(
            `Сверьте этап «${outcome}» с данными аналитики (${stack}).`,
            `Check “${outcome}” in ${stack}.`,
          )
        : t(
            "Согласуйте критерии целевого действия и зафиксируйте исходные данные.",
            "Agree on success criteria with sales and record a baseline.",
          ),
    ],
    [
      t("Для глубокого аудита", "Inside a deeper audit"),
      snapshot
        ? t(
            `Как связать этап «${stages?.at(-2)}» с результатом «${outcome}» в ${stack}?`,
            `Can ${stack} link “${stages?.at(-2)}” to “${outcome}”?`,
          )
        : local
          ? t(
              "Совпадают ли события Яндекс.Метрики с реальными заказами в CRM?",
              "Do Yandex Metrica events match actual orders in the CRM?",
            )
          : t(
              "Где расходятся события GA4, реальные заявки и оплаты в CRM?",
              "Where do GA4 events diverge from CRM leads and payments?",
            ),
      local
        ? t(
            "Можно ли связать звонки и сообщения с источниками трафика и оплатами?",
            "Can calls and messages be matched to traffic sources and payments?",
          )
        : t(
            "Получают ли платформы данные о ценности клиентов (LTV) через CAPI и офлайн-конверсии?",
            "Do ad platforms receive lifetime value signals through CAPI and offline conversions?",
          ),
      t(
        "Как связаны креатив, страница сегмента и стоимость привлечения клиента (CAC)?",
        "How do creative and segment-specific landing pages affect acquisition cost (CAC)?",
      ),
    ],
  ];
  steps.forEach(([h, ...items], i) => {
    const x = 52 + 564 * i;
    label(7, h, x, 176, 530, 48, 26, navy, true);
    items.forEach((v, j) => {
      const y = 246 + 85 * j;
      label(7, "0" + (j + 1), x, y, 36, 33, 18, blue, true);
      label(7, v, x + 47, y, 476, 73, 20);
    });
  });
  box(7, 52, 524, 1096, 124, navy);
  label(
    7,
    snapshot
      ? t(
          `Стоимость пре-аудита — ${snapshot.meta.tripwirePriceDisplay}. Зачтём всю сумму при заказе глубокого аудита трафика и воронки.`,
          `Pre-audit price — ${snapshot.meta.tripwirePriceDisplay}. The full amount will be credited toward a full traffic and funnel audit.`,
        )
      : local
        ? t(
            "Стоимость пре-аудита — 790 ₽. Зачтём все 790 ₽ при заказе глубокого аудита трафика и воронки.",
            "Pre-audit price — 790 ₽. The full 790 ₽ will be credited toward a full traffic and funnel audit.",
          )
        : t(
            "Зачтём оплаченные $19 в счёт глубокого аудита трафика и воронки. За 20 минут разберём отчёт на ваших реальных цифрах.",
            "We’ll credit your $19 toward a full traffic and funnel audit. Review this report with your actual numbers in 20 minutes.",
          ),
    78,
    550,
    720,
    89,
    21,
    white,
    true,
  );
  box(7, 830, 555, 291, 62, blue);
  label(7, "Telegram   /   @adsmachine1", 848, 577, 260, 32, 18, white, true);
  link(7, 830, 598, 291, telegram);
  return doc.save();
}
export async function pdfDownload(input: Input, filename: string) {
  const bytes = await renderReportPdf(input);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename}.pdf"`,
    },
  });
}
