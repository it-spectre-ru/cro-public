import { AuditSnapshotSchema } from "../reports/snapshot.ts";
import { benchmarks, getSegment } from "../../lib/benchmarks.ts";
import { checkVocabulary, editorialCopy } from "../reports/guards.ts";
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
  const lcp = snapshot ? snapshot.tracking.mobileLcpMs : (plan?.assessment?.lcp ?? mobile?.lcpMs);
  const slow = lcp != null && lcp > 2500;
  const shop =
    (snapshot?.classification.businessModel ?? plan?.assessment?.businessModel) === "ecommerce";
  const benefits = snapshot?.heroAndUx.pageBenefits ?? plan?.assessment?.pageBenefits ?? [];
  const segment = getSegment(plan?.brief?.segment);
  const benchmark = segment && (!audit || shop) ? benchmarks[segment] : undefined;
  const price =
    snapshot?.meta.tripwirePriceDisplay ?? (local || (!audit && locale === "ru") ? "790 ₽" : "$19");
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
    t("Как считаются баллы за аналитику и скорость", "Ad tracking and performance"),
    audit && !audit.verifiedIssues.length
      ? t("Контрольные проверки", "Control checks")
      : t("Приоритетные эксперименты", "Prioritized experiments"),
    t("Как оценить прирост выручки", "How to validate the outcome"),
    t("Что исправить самим и когда нужен аудит", "Next steps and a full funnel audit"),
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
    if (p !== 4) {
      label(p, t("Аналитика и LCP →", "Tracking and LCP →"), 797, 700, 245, 24, 16, blue, true);
      link(p, 797, 712, 220, 4);
    }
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
      const caption =
        keys[i] === "mobile" && lcp && lcp > 0
          ? (lcp / 1000).toLocaleString(locale, { maximumFractionDigits: 3 }) +
            t(" с · цель ≤ 2,5 с", " s · target ≤ 2.5 s") +
            (slow ? " · ×" + (lcp / 2500).toLocaleString(locale, { maximumFractionDigits: 2 }) : "")
          : c.caption;
      label(1, caption, 566, y, 360, 34, 17, muted);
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
  if (audit)
    label(
      1,
      t(
        "5 критериев по 20 баллов. Для предложения, доверия и кнопок учитываем только первый экран.",
        "Five checks worth 20 points each. Visibility is measured before scrolling.",
      ),
      52,
      532,
      1096,
      23,
      16,
      muted,
    );
  const issue = checks.find(([, pass]) => pass === false)?.[0].split(" · ")[0];
  box(1, 52, 562, 1096, 96, navy);
  label(
    1,
    audit
      ? audit.cap ||
          (slow
            ? t(
                "Сначала ускорьте мобильную страницу до 2,5 с по LCP. Если посетитель уходит до загрузки, он не успевает увидеть предложение.",
                "Start with mobile LCP. Aim for 2.5 s so visitors see the offer before they leave.",
              )
            : audit.verifiedIssues.length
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
    580,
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
    } else {
      label(2, t("Снимок недоступен", "Capture unavailable"), x + 24, 212, w - 48, 30, 17, muted);
      label(
        2,
        desk
          ? t("Что видно без прокрутки", "Above the fold")
          : t("Проверка на телефоне", "Mobile check"),
        x + 24,
        265,
        w - 48,
        46,
        23,
        blue,
        true,
      );
      const checklist = desk
        ? shop
          ? t(
              "Откройте страницу в новом окне. Понятно ли по заголовку, что продаёт магазин? Проверьте, можно ли найти товар, увидеть его цену и добавить в корзину прямо из каталога. Посмотрите, какие условия покупки видны рядом с ценой.",
              "Open a new window. Does the headline identify the products? Check whether shoppers can find an item, see the price and add it to their cart from the listing. Look for purchase terms near the price.",
            )
          : t(
              "Откройте страницу в новом окне. Понятно ли, что вы предлагаете и кому это полезно? Проверьте, видны ли рядом с предложением отзывы, рейтинг и основная кнопка.",
              "Open a new window. Is it clear what you offer and who benefits? Check for visible reviews, ratings and a primary action beside the offer.",
            )
        : t(
            "Проверьте, не закрывают ли меню, чат или баннер основную кнопку. Нажмите её и убедитесь, что открывается нужный экран.",
            "Check that menus, chat and banners leave the primary button visible. Tap it to verify the destination.",
          );
      label(2, checklist, x + 24, 322, w - 48, 148, 20);
    }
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
  if (audit && !(benefits.length && audit.criteria.trust.score < 20)) {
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
  if (benefits.length && audit && audit.criteria.trust.score < 20) {
    box(2, 52, 635, 1096, 32, pale);
    label(
      2,
      t(
        "На сайте уже есть аргументы для первого экрана — ",
        "Already on the page. Check visibility beside the offer — ",
      ) + benefits.slice(0, 3).join(" · "),
      60,
      642,
      1080,
      23,
      16,
      blue,
      true,
    );
  }
  const cols = [
    t("Сейчас", "Current"),
    t("A   /   Холодный трафик", "A   /   Cold traffic"),
    t("B   /   Выгода для клиента", "B   /   Customer benefit"),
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
    const subtitle =
      i && copy?.subtitle && editorialCopy(copy.subtitle)
        ? benefits.slice(0, 3).join(" · ") || current?.subtitle
        : copy?.subtitle;
    [copy?.headline, subtitle, copy?.cta].forEach((value, k) => {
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
    234,
    425,
    66,
    17,
  );
  label(
    4,
    tracking
      ? t(
          "13 баллов за счётчик и рекламный пиксель. Для 20 нужен ещё " +
            (local ? "коллтрекинг или серверный сигнал." : "серверный сигнал.") +
            " Неполный набор даёт 6, отсутствие сигналов без ограничений cookies — 0.",
          "Analytics and an ad pixel earn 13. Add " +
            (local ? "call tracking or " : "") +
            "a server signal for 20. Partial evidence earns 6, no signals without consent restrictions earns 0.",
        )
      : t("Проверьте счётчик и рекламные пиксели.", "Check analytics and ad pixels."),
    687,
    309,
    425,
    97,
    17,
  );
  label(
    4,
    t(
      "Тег не гарантирует запись события. Пройдите путь клиента и сверьте результат с CRM.",
      "A tag alone cannot confirm that an event was recorded. Follow the customer journey and check the CRM.",
    ) + (audit?.callMissing ? t(" Проверьте источники звонков.", " Check call attribution.") : ""),
    687,
    412,
    425,
    78,
    17,
  );
  if (audit)
    label(
      4,
      t(
        "Мобильный LCP · до 2 с — 20 баллов, от 2 до 2,5 с включительно — 13, свыше 2,5 до 4 с — 6, дольше или нет данных — 0.",
        "Mobile LCP · under 2 s earns 20, 2–2.5 s earns 13, over 2.5 through 4 s earns 6, slower or missing earns 0.",
      ),
      687,
      495,
      425,
      72,
      17,
      blue,
      true,
    );
  label(
    4,
    t(
      "LCP измерен в лабораторном браузере через прокси. Серверные сигналы определяем косвенно.",
      "Lab LCP uses a browser behind a proxy. Server signals are inferred.",
    ),
    687,
    577,
    425,
    60,
    15,
    muted,
  );
  const effort =
    locale === "ru"
      ? { low: "Низкая", medium: "Средняя", high: "Высокая" }
      : { low: "Low", medium: "Medium", high: "High" };
  const tests = copyV2
    ? [...copyV2.experiments]
        .sort((a, b) =>
          slow ? Number(b.linkedIssueId === "mobile") - Number(a.linkedIssueId === "mobile") : 0,
        )
        .map((e) => [
          names[keys.indexOf(e.linkedIssueId)] + " · " + e.hypothesis,
          shop && stages
            ? {
                mobile: stages[0] + " → " + stages[1],
                offer: stages[0] + " → " + stages[2],
                trust: stages[1] + " → " + stages.at(-1),
                cta: stages[1] + " → " + stages[2],
                tracking: t("Оплаты в аналитике и CRM", "Payments in analytics vs CRM"),
              }[e.linkedIssueId]
            : e.funnelImpact,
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
    slow
      ? t(
          "Сначала ускорьте загрузку или обеспечьте одинаковый LCP в обеих группах. Иначе скорость может скрыть эффект нового предложения. Для выводов дождитесь расчётной выборки.",
          "Improve speed first or match LCP across groups. Slow loading can mask the effect of the offer. Wait for the planned sample size.",
        )
      : t(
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
  const rub = price.includes("₽");
  const amount = rub ? "3 000 ₽" : "$100";
  const delta = rub ? "6 000–12 000 ₽" : "$200–400";
  const deals = shop ? t("заказа", "orders") : t("сделки", "deals");
  label(
    6,
    t("Пример за месяц · подставьте свои цифры", "Monthly example · replace with your figures"),
    52,
    285,
    1096,
    35,
    23,
    blue,
    true,
  );
  label(
    6,
    t(
      `При 1 000 мобильных визитов и конверсии 1% вы получаете 10 оплат. Если конверсия вырастет до 1,2–1,4%, это ещё 2–4 ${deals}. При среднем чеке ${amount} разница в выручке составит ${delta}.`,
      `At 1,000 mobile visits and 1% conversion you receive 10 payments. At 1.2–1.4% you would gain 2–4 ${deals}. At ${amount} each, that adds ${delta} in revenue.`,
    ),
    52,
    333,
    1090,
    78,
    20,
  );
  label(
    6,
    t(
      `Рост конверсии задан для примера. Реальный эффект покажет тест. Цена отчёта — ${price}.`,
      `Illustration only. The scan cannot measure lost revenue. Report price — ${price}.`,
    ),
    52,
    419,
    1095,
    44,
    18,
    muted,
  );
  const methods = [
    [
      t("Если хватает трафика", "Higher traffic"),
      t(
        "Случайно разделите посетителей на две группы. Заранее задайте минимальный эффект и размер выборки. Сравните итоговую конверсию за один период.",
        "Randomize visitors and keep each in one group. Set the minimum effect and sample size in advance. Compare final conversion over the same period.",
      ),
    ],
    [
      t("Если трафика мало", "Lower traffic"),
      t(
        "Сравните похожие группы по каждому каналу за равные периоды. Учтите устройства, акции и сезонность. Такая проверка не доказывает причину роста.",
        "Compare matched groups within each channel over equal periods. Account for devices, promotions and seasonality. This cannot prove causality.",
      ),
    ],
  ];
  methods.forEach(([h, b], i) => {
    const x = 52 + 565 * i;
    label(6, h, x, 472, 530, 32, 21, blue, true);
    label(6, b, x, 514, 520, 93, 18);
  });
  box(6, 52, 610, 1096, 50, pale);
  label(
    6,
    benchmark
      ? t(
          `Добавление в корзину · ${benchmark.ru} · медиана Littledata ${benchmark.median.toLocaleString("ru")}% (${benchmark.stores} магазинов). Вычтите её из вашей доли визитов с добавлением в корзину, чтобы получить разрыв в п. п.`,
          `Add to cart · ${benchmark.en} · Littledata median ${benchmark.median}% (${benchmark.stores} stores). Subtract this from your share of sessions with a cart addition to get the gap in percentage points.`,
        )
      : t(
          "Для расчёта выручки умножьте визиты на разницу конверсий в долях и на средний чек.",
          "Multiply visits by the change in conversion as a fraction and by average payment.",
        ),
    66,
    619,
    1067,
    37,
    16,
    navy,
    true,
  );
  const stack = local ? t("Метрика и CRM", "Metrica and CRM") : "GA4 + CRM";
  const steps = [
    [
      t("Своими силами за 1–3 дня", "On your own in 1–3 days"),
      slow
        ? t(
            "Найдите самый крупный элемент на телефоне. Ускорьте его загрузку и повторите измерение LCP.",
            "Identify the largest mobile element, speed up its loading and measure LCP again.",
          )
        : t(
            "Пройдите путь клиента на телефоне. Проверьте, где прерывается запись событий.",
            "Trace the mobile journey and check where event tracking stops.",
          ),
      benefits.length && audit && audit.criteria.trust.score < 20
        ? t(
            "Вынесите на первый экран эти аргументы — ",
            "Bring these selling points closer to the offer — ",
          ) + benefits.slice(0, 3).join(" · ")
        : shop
          ? t(
              "Проверьте, видны ли до прокрутки цена, кнопка покупки, поиск и корзина.",
              "Check whether price, buy button, search and cart are visible before scrolling.",
            )
          : t(
              "Проверьте один вариант со страницы 3. Оставьте остальные условия прежними.",
              "Test one version from page 3. Keep other conditions constant.",
            ),
      t(
        "Бесплатно проверьте тот же URL в Convertly. Сравните баллы, затем сверьте оплаты в CRM.",
        "Rescan the same URL for free in Convertly. Compare scores and check payments in your CRM.",
      ),
    ],
    [
      t("Что даст глубокий аудит", "Full audit deliverables"),
      stack +
        t(
          " — сверим события с оплатами и покажем, какие каналы приводят клиентов.",
          " — reconcile events with payments and identify the channels bringing customers.",
        ),
      t(
        "Карта потерь покажет, где посетители уходят и сколько выручки приходится на каждый этап.",
        "A funnel map shows drop-offs and the revenue associated with each stage.",
      ),
      t(
        "План экспериментов на 90 дней с приоритетами, метриками и условиями остановки тестов.",
        "A 90-day test plan with priorities, metrics and stopping rules.",
      ),
    ],
  ];
  steps.forEach(([h, ...items], i) => {
    const x = 52 + 564 * i;
    label(7, h, x, 165, 530, 44, 25, navy, true);
    items.forEach((v, j) => {
      const y = 222 + 78 * j;
      label(7, "0" + (j + 1), x, y, 36, 33, 18, blue, true);
      label(7, v, x + 43, y, 486, 68, 19);
    });
  });
  label(
    7,
    t(
      "Отчёт подготовлен автоматически по методике Convertly. У команды 10+ лет в performance-маркетинге и опыт работы с бюджетами до $150 000 в месяц.",
      "Generated automatically using Convertly’s methodology. The team has 10+ years in performance marketing and experience managing up to $150,000 per month.",
    ),
    52,
    470,
    1096,
    62,
    18,
    muted,
  );
  box(7, 52, 545, 1096, 109, navy);
  label(
    7,
    t(
      `Зачтём ${price} в стоимость глубокого аудита. Пришлите ссылку на сайт и цель, чтобы узнать стоимость и сроки.`,
      `We’ll credit ${price} toward the full audit. Send your URL and goal for a quote and timeline.`,
    ),
    78,
    569,
    698,
    70,
    21,
    white,
    true,
  );
  box(7, 810, 568, 310, 62, blue);
  label(
    7,
    t("Обсудить аудит в Telegram", "Discuss audit on Telegram"),
    826,
    589,
    283,
    32,
    19,
    white,
    true,
  );
  link(7, 810, 610, 310, telegram);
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
