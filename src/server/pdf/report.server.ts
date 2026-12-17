import type { Locale } from "../../i18n/constants.ts";
import type { ProReport, PublicReport } from "../../lib/predict-types.ts";
import { benchmarks, getSegment } from "../../lib/benchmarks.ts";
import { executiveCheck } from "./executive.ts";
import { coral, createLayout, darkGray, gray, white } from "./layout.server";

type Input = { locale: Locale; report: ProReport } & (
  { site: string; overview: PublicReport } | { site?: never; overview?: never }
);
const heading = { weight: 600, leading: 1 } as const;
const muted = { color: gray };
const reversed = { color: white, leading: 1.1 };

export async function renderReportPdf({ locale, report, site, overview }: Input) {
  const t = (ru: string, en: string) => (locale === "ru" ? ru : en);
  const sample = !overview;
  const audit = report.extended;
  const brief = audit?.brief;
  const segment = getSegment(brief?.segment);
  const bench = segment && benchmarks[segment];
  const variants = audit?.variants ?? [];
  const items = [...report.action_items];
  const rank = { low: 0, medium: 1, high: 2 };
  items.sort((a, b) => rank[a.priority?.effort ?? "medium"] - rank[b.priority?.effort ?? "medium"]);
  const blocks =
    brief?.blocks ??
    overview?.zones.map((zone, i) => ({
      title: zone.title,
      evidence: zone.diagnosis,
      friction: zone.label,
      example: items[i]?.action ?? report.anti_patterns[0] ?? zone.label,
    })) ??
    [];
  const title = site ?? t("Карточка мужских кроссовок", "Men’s sneaker product page");
  const { doc, text, link } = await createLayout("Convertly Pro · " + title, locale);
  const fmt = (v: string) => (locale === "ru" ? v.replace(/(\d)\.(\d)/g, "$1,$2") : v);

  // Cover and three executive indicators.
  text(1, "Convertly Pro", 1490, 89, 336, 108, 28, { ...muted, right: true });
  link(1, 1630, 89, 226, 2);
  text(
    1,
    sample
      ? t("Как упростить\nвыбор размера\nкроссовок", "Making sneaker\nsizes easier\nto choose")
      : t("Разбор сайта\n", "Website audit\n") + title,
    64,
    256,
    850,
    675,
    100,
    heading,
  );
  const intro = sample
    ? t(
        "Разбор карточки мужских кроссовок.\nКак помочь покупателю выбрать размер\nи добавить подходящую пару в корзину\nбез лишних переходов?",
        "A review of a men’s sneaker product page. How to help shoppers choose a size and add an available pair to their cart.",
      )
    : brief?.goal || overview.summary;
  text(1, intro, 1024, 539, 760, 694, 36, { color: darkGray });
  const metrics = overview
    ? [
        [
          fmt(overview.predicted_conversion_rate),
          t("прогноз конверсии\nстраницы", "estimated page\nconversion rate"),
        ],
        [
          fmt(overview.range_high),
          t("верхняя граница\nпрогноза", "upper end of the\nforecast range"),
        ],
        [t("Тип\nстраницы", "Page\ncategory"), overview.category_label],
      ]
    : [
        [
          items.length + t(" шага", " steps"),
          t("от подсказки до выбора\nдоступного цвета", "from a fit hint to an\navailable colour"),
        ],
        [
          variants.length + t(" пары", " pairs"),
          t("заголовков и кнопок\nдля проверки", "headline and button\ncombinations"),
        ],
        [
          t("Проверка\nгипотез", "Testing\nhypotheses"),
          t("от первой правки\nдо оценки возвратов", "from the first edit\nto tracking returns"),
        ],
      ];
  metrics.forEach(([value, label], i) => {
    const x = [64, 661, 1259][i];
    text(1, value, x, i === 2 ? 858 : 902, 550, 930, i === 2 ? 50 : 100, {
      ...heading,
      color: white,
    });
    text(1, label, x, 970, 550, 1024, 36, reversed);
  });

  // Friction by section and two supporting observations.
  text(
    2,
    sample
      ? t(
          "Как выбрать пару, если привычного\nразмера нет в списке?",
          "Shoppers between sizes struggle\nto choose the right pair",
        )
      : t(
          "Что мешает посетителям\nсделать следующий шаг",
          "What stops visitors from\ntaking the next step",
        ),
    64,
    128,
    1750,
    237,
    72,
    heading,
  );
  text(2, t("ГДЕ", "WHERE"), 64, 416, 524, 450, 56, { weight: 700, color: coral });
  text(2, t("ПОЧЕМУ", "WHY"), 704, 416, 1100, 450, 56, { weight: 700, color: coral });
  blocks.slice(0, 3).forEach((block, i) => {
    const y = [570, 768, 931][i];
    const base = [650, 813, 976][i];
    text(2, block.title, 64, y, 530, base - 26, 32, { weight: 600, leading: 1.1 });
    text(2, block.friction, 64, base, 524, [710, 876, 1024][i], 28, muted);
  });
  const reasons = sample
    ? [
        [
          t("У модели нет\nполовинных\nразмеров", "A shopper’s usual\nsize may not be\nlisted"),
          t(
            "Совет взять свой обычный размер не поможет тому, кто носит US 9,5. Нужно выбрать между US 9 и US 10.",
            "Only whole sizes are available. A true-to-size note leaves half-size shoppers unsure.",
          ),
        ],
        [
          t("Таблицу размеров\nнужно открыть\nотдельно", "The fit guide\nopens separately"),
          t(
            "Покупателю приходится запомнить, какому размеру соответствует длина стопы, и вернуться в карточку.",
            "Shoppers need to remember the length in centimetres and return to the size selector.",
          ),
        ],
      ]
    : items
        .slice(0, 2)
        .map((item, i) => [
          item.title,
          (i === 0 && brief?.finding) ||
            item.priority?.evidence ||
            blocks[i]?.evidence ||
            item.action,
        ]);
  reasons.forEach(([label, detail], i) => {
    const x = 704 + 600 * i;
    text(2, label, x, 736, 534, 876, 44, { weight: 600, leading: 1.09 });
    text(2, detail, x, 942, 550, 1024, 28, muted);
  });

  text(
    3,
    t("Что изменить\nв первую очередь", "What to change\nfirst"),
    64,
    128,
    1700,
    237,
    72,
    heading,
  );
  items.slice(0, 3).forEach((item, i) => {
    const x = [64, 640, 1280][i];
    text(3, item.title, x, 513, [464, 378, 520][i], 617, 40, { weight: 600, leading: 1.1 });
    text(3, item.action, x, 668, [425, 482, 510][i], 835, 28, muted);
  });
  text(3, brief?.metric || overview?.summary || "", 64, 921, 1050, 1025, 40, {
    color: gray,
    weight: 600,
    leading: 1.1,
  });

  text(
    4,
    t(
      "Как изменить текст и порядок\nэлементов на странице",
      "How to revise the copy\nand page structure",
    ),
    64,
    128,
    1750,
    237,
    72,
    heading,
  );
  text(4, t("Сейчас", "Current page"), 556, 390, 610, 415, 28, { color: darkGray });
  text(4, t("Вариант для теста", "Test version"), 1222, 390, 620, 415, 28, heading);
  const rows = blocks.slice(0, 4).map((b) => [b.title, b.evidence, b.example]);
  if (sample) {
    rows[2][2] = t(
      "Нет размера? Покажите доступные цвета и оставьте кнопку «Сообщить о поступлении».",
      "Size unavailable? Show other colours in stock and keep the restock alert.",
    );
  }
  if (rows.length === 3) {
    const pair = variants[0];
    rows.push(
      pair
        ? [
            t("Заголовок и кнопка", "Headline and button"),
            pair.evidence,
            pair.headline + " → " + pair.cta,
          ]
        : [t("Первый тест", "First test"), items[0]?.title, items[0]?.action],
    );
  }
  rows.forEach(([label, before, after], i) => {
    const y = [496, 656, 816, 942][i],
      bottom = [579, 739, 866, 1025][i];
    text(4, label, 64, y, 450, bottom, 28, { color: darkGray, weight: i === 0 ? 400 : 700 });
    text(4, before, 556, y, 588, bottom, 28, { color: darkGray });
    text(4, after, 1222, y, 630, bottom, 28, { emphasizeStart: i !== 3 });
  });

  text(5, t("Как оценить результат", "How to measure results"), 64, 130, 1792, 183, 72, heading);
  text(
    5,
    t(
      "Проверяйте по одному изменению за раз. Сравнивайте посетителей из одних и тех же источников.",
      "Test one change at a time. Compare groups with a similar mix of visitors.",
    ),
    64,
    215,
    1792,
    274,
    34,
    muted,
  );
  text(5, t("Кто отвечает за изменения", "Who owns each change"), 64, 718, 1792, 764, 50, heading);
  const levels =
    locale === "ru"
      ? { high: "высокое", medium: "среднее", low: "низкое" }
      : { high: "high", medium: "medium", low: "low" };
  const labels =
    locale === "ru"
      ? { low: "Быстрая правка", medium: "Доработка блока", high: "Стратегическое изменение" }
      : { low: "Quick win", medium: "Section update", high: "Strategic change" };
  items.slice(0, 3).forEach((item, i) => {
    const x = 64 + 615 * i;
    const { question, detail } = executiveCheck(item, locale);
    const priority = item.priority;
    const label = priority ? labels[priority.effort] : t("Изменение", "Change");
    text(5, `0${i + 1} · ${label}`, x, 304, 550, 335, 29, { weight: 700, color: coral });
    text(5, question, x, 375, 552, 451, 40, { weight: 600, leading: 1.12 });
    text(5, detail, x, 485, 552, 590, 28, { color: darkGray });
    text(
      5,
      `0${i + 1} · ${priority?.owner || t("Назначьте исполнителя", "Assign an owner")}`,
      x,
      806,
      550,
      844,
      32,
      heading,
    );
    text(5, item.title, x, 889, 546, 968, 30, { color: darkGray });
    text(
      5,
      priority
        ? t("Ожидаемое влияние", "Expected impact") + " · " + levels[priority.impact]
        : t("К плану", "View plan"),
      x,
      1020,
      550,
      1048,
      26,
      { weight: 600 },
    );
    link(5, x, 806, 550, 3);
  });

  text(6, t("Следующий шаг", "Next step"), 64, 106, 980, 136, 48, muted);
  text(
    6,
    sample
      ? t(
          "Проверьте, помогает\nли подсказка\nвыбрать размер",
          "Test the size hint\nbefore shoppers\nchoose a pair",
        )
      : items[0]?.title || title,
    64,
    207,
    963,
    454,
    80,
    heading,
  );
  const first = items[0];
  const next = sample
    ? t(
        "Покажите части посетителей ссылку «Between sizes? Check foot length in cm». Оставьте подсказку, если товар чаще добавляют в корзину, а доля возвратов из-за размера не растёт.",
        "Show some visitors the link “Between sizes? Check foot length in cm”. Keep it if more visits lead to cart additions without increasing the rate of size-related returns.",
      )
    : first
      ? t("Ответственный за тест", "First test owner") +
        " · " +
        (first.priority?.owner || t("Ответственный за страницу", "Page owner")) +
        "\n" +
        first.action
      : brief?.goal || "";
  text(6, next, 64, 489, 960, 606, 32, { color: darkGray });
  text(
    6,
    variants.length
      ? t("Варианты для отдельного теста", "Copy for a separate test")
      : t("Другие изменения", "Other changes"),
    64,
    667,
    960,
    689,
    30,
    { weight: 700, color: coral },
  );
  const copy = variants.length
    ? variants.map((v) => [v.headline, v.cta])
    : items.slice(1).map((i) => [i.title, i.action]);
  copy.slice(0, 2).forEach(([headline, cta], i) => {
    const y = 728 + 128 * i;
    text(6, headline, 64, y, 955, y + 18, 28, muted);
    text(6, cta, 64, y + 50, 950, y + 82, 40, heading);
  });
  text(6, t("К разбору", "Review"), 334, 1013, 156, 1030, 28, muted);
  text(6, t("План", "Plan"), 573, 1013, 68, 1030, 28, muted);
  link(6, 334, 1013, 190, 2);
  link(6, 573, 1013, 94, 3);
  const figures = bench
    ? [
        [
          bench.median.toLocaleString(locale) + "%",
          t(
            "медианная доля сеансов\nс добавлением товара\nв корзину",
            "median share of sessions with an add to cart",
          ),
        ],
        [
          bench.p90 + "%",
          t(
            "порог топ-10% магазинов в категории «" + bench.ru + "»",
            "top 10% threshold for " + bench.en + " stores",
          ),
        ],
        [
          String(bench.stores),
          t(
            "магазинов Shopify в выборке\nLittledata · 14.09–12.12.2026",
            "Shopify stores in the Littledata sample · 14 Sep–12 Dec 2026",
          ),
        ],
      ]
    : [
        [
          t("Внедрить", "Roll out"),
          t(
            "Если улучшение устойчиво и другие ключевые показатели не снизились, внедрите новую версию для всех.",
            "If performance is consistently better and other key measures hold steady, show the new version to everyone.",
          ),
        ],
        [
          t("Продолжить тест", "Keep testing"),
          t(
            "Если разница пока неясна, дождитесь запланированного числа наблюдений.",
            "If there is too little data, keep both versions running until the planned end of the test.",
          ),
        ],
        [
          t("Вернуть прежнюю версию", "Keep the original"),
          t(
            "Если к концу теста улучшения нет, верните прежнюю версию. При заметных потерях остановите тест раньше.",
            "If there is no improvement or results decline, restore the original and test the next idea.",
          ),
        ],
      ];
  figures.slice(0, 3).forEach(([value, caption], i) => {
    text(
      6,
      value,
      1167,
      bench ? [182, 544, 867][i] : [159, 489, 805][i],
      658,
      bench ? [209, 574, 907][i] : [174, 504, 820][i],
      bench ? 104 : 61,
      {
        ...heading,
        color: white,
      },
    );
    text(
      6,
      caption,
      1167,
      bench ? [239, 601, 938][i] : [225, 555, 871][i],
      650,
      bench ? [398, 728, 1020][i] : [382, 701, 1018][i],
      bench ? 36 : 35,
      reversed,
    );
  });
  if (segment) link(6, 1167, 978, 650, new URL("https://www.littledata.io/benchmarks/" + segment));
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
