import { reportV2Enabled } from "./version.ts";
import { auditQuery } from "@/lib/audience";
import { sampleSnapshot } from "./sample-snapshot.ts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ExtendedPlan, buildProReportView, reportDocument } from "@features/audit";
import { resolveLocale } from "@/i18n";
import type { ProReport } from "@/lib/predict-types";

export async function sampleReport(params: URLSearchParams) {
  const locale = resolveLocale(params.get("lang"));
  const download = params.get("download") === "1";
  const t = (ru: string, en: string) => (locale === "ru" ? ru : en);
  const title = t("Pro · Карточка мужских кроссовок", "Pro · Men’s sneaker product page");
  const report: ProReport = {
    anti_patterns: [],
    ready_copy_formulas: [],
    extended: {
      screens: [],
      comparison: "",
      brief: {
        segment: "fashion",
        goal: t(
          "Помочь покупателю выбрать размер повседневных кроссовок и добавить доступную пару в корзину.",
          "Help shoppers choose a size for everyday sneakers and add an available pair to their cart.",
        ),
        finding: t(
          "У модели целые размеры. Подсказка о стандартной посадке есть в справочнике, но не отвечает на вопрос покупателя с промежуточным размером. Сохраните таблицу с длиной стопы и дайте доступ к ней прямо из ряда размеров.",
          "This model comes in whole sizes. The fit guide says most people wear their usual size, leaving half-size shoppers unsure. Keep the length chart and make it accessible from the size selector.",
        ),
        metric: t(
          "Измерьте, в какой доле сеансов с просмотром карточки товар добавили в корзину. Следите за возвратами из-за размера.",
          "Sessions with a pair added divided by sessions viewing the product. Monitor size-related returns per delivered pair.",
        ),
        blocks: [
          {
            title: t("Первый экран · предложение", "First screen · offer"),
            evidence: t(
              "В названии указаны тип обуви и материал. В описании ниже раскрыты мягкость шерсти и сценарий ежедневной носки.",
              "The product name identifies the shoe and material. Details further down explain the softness of the wool and everyday use.",
            ),
            friction: t(
              "По одному названию трудно понять, для каких прогулок подходит эта пара.",
              "The name alone leaves shoppers guessing what the shoe is best for.",
            ),
            example: t(
              "Название → «Мягкая шерсть мериноса для ежедневных прогулок» → цена → цвет → размер.",
              "Name → “Soft merino wool for everyday walks” → price → colour → size.",
            ),
          },
          {
            title: t("Выбор размера", "Choosing a size"),
            evidence: t(
              "В руководстве сопоставлены US, UK и сантиметры. Между соседними значениями US шаг в один размер.",
              "The guide maps US and UK sizes to centimetres. US options are a full size apart.",
            ),
            friction: t(
              "Без таблицы трудно сопоставить размер US с длиной стопы.",
              "Shoppers between sizes have to open the guide and remember the conversion.",
            ),
            example: t(
              "Покажите под размерами ссылку «Между размерами? Сверьте длину стопы в см». При открытии сохраните выбранный цвет.",
              "Place “Between sizes? Check foot length in cm” beside the sizes. Preserve the selected colour when opening the guide.",
            ),
          },
          {
            title: t("Корзина и наличие", "Cart and availability"),
            evidence: t(
              "В карточке предусмотрены выбор размера, добавление в корзину и уведомление о поступлении.",
              "The page supports size selection, adding to cart and restock alerts.",
            ),
            friction: t(
              "Покупатель, которому нужна обувь сейчас, может уйти.",
              "A restock alert can feel like a dead end for shoppers who need shoes now.",
            ),
            example: t(
              "Если размера нет, оставьте уведомление и предложите «Показать другие цвета в моём размере» только при наличии альтернатив.",
              "For an unavailable size, keep the alert and offer “See other colours in my size” only when alternatives exist.",
            ),
          },
        ],
      },
      variants: [
        {
          evidence: t(
            "Для тех, кто выбирает обувь на каждый день. Проверить до выбора размера.",
            "For everyday use. Test before size selection.",
          ),
          headline: "Soft merino sneakers for everyday walks",
          subtitle: "Find the right fit for daily walks.",
          cta: "Choose my size",
        },
        {
          evidence: t(
            "Для тех, кого беспокоит уход. В описании разрешена машинная стирка. Проверить после выбора размера.",
            "For shoppers concerned about care. The page confirms machine washing. Test after size selection.",
          ),
          headline: "Machine-washable wool sneakers for daily wear",
          subtitle: "Pick your size and see available colors.",
          cta: "Add my pair to cart",
        },
      ],
    },
    action_items: [
      {
        title: t(
          "Укажите в ссылке, что в таблице есть длина стопы",
          "Mention centimetres in the fit guide link",
        ),
        action: "Between sizes? Check foot length in cm",
        expected_lift: "",
        priority: {
          impact: "high",
          effort: "low",
          owner: t("Редактор", "Copywriter"),
          evidence: t(
            "Короткое название справочника скрывает полезную единицу измерения.",
            "The short guide label hides the available measurement unit.",
          ),
          outcome: t("Помогает ли подсказка о размере?", "Does the size hint help?"),
          check: t(
            "Как часто после просмотра карточки товар добавляют в корзину? Сравните версии с подсказкой и без неё.",
            "Compare the share of product page visits that led to a cart addition with and without the hint.",
          ),
        },
      },
      {
        title: t("Покажите длину стопы в строке выбора", "Show foot length inside the selector"),
        action: t(
          "Переключатель US / см меняет подписи размеров и сохраняет выбор. Для US 9 показать 27 см по таблице модели.",
          "A US / cm toggle changes labels and keeps selection. Display 27 cm for US 9 per the model chart.",
        ),
        expected_lift: "",
        priority: {
          impact: "medium",
          effort: "medium",
          owner: t("Дизайнер и разработчик", "Designer and developer"),
          evidence: t(
            "Таблица и выбор размера требуют двух отдельных действий.",
            "Looking up and choosing a size are separate steps.",
          ),
          outcome: t(
            "Стало ли проще выбрать размер на телефоне?",
            "Is it easier to select a size on mobile?",
          ),
          check: t(
            "Сравните старую и новую версии по доле посетителей, которые выбрали размер на телефоне.",
            "Among mobile visitors who viewed the product, compare the share who selected a size in each version.",
          ),
        },
      },
      {
        title: t(
          "Свяжите выбор размера с остатками по цветам",
          "Connect size selection to inventory by colour",
        ),
        action: t(
          "Размер → доступные цвета → переход к нужной паре с сохранением размера. Если вариантов нет, предложить уведомление.",
          "Size → available colours → matching pair with size preserved. Offer an alert when no matches exist.",
        ),
        expected_lift: "",
        priority: {
          impact: "high",
          effort: "high",
          owner: t("Продукт и разработка", "Product and engineering"),
          evidence: t(
            "Оповещение о поступлении откладывает покупку.",
            "A restock alert postpones purchase.",
          ),
          outcome: t("Удаётся ли сохранить заказ?", "Do alternatives save the sale?"),
          check: t(
            "Когда размера нет, проверьте, чаще ли покупатели заказывают другой цвет, если сразу видят доступные варианты.",
            "When a size is unavailable, compare how often shoppers order another colour with and without the suggestion.",
          ),
        },
      },
    ],
  };
  if (download && params.get("format") !== "html") {
    const { pdfDownload } = await import("../pdf/report.server");
    if (reportV2Enabled() && report.extended) {
      const snapshot = sampleSnapshot(locale);
      report.extended.snapshot = snapshot;
      report.readiness_score = snapshot.scoring.finalTotal;
    }
    return pdfDownload({ locale, report }, `convertly-sample-${locale}`);
  }
  const plan = buildProReportView(report, locale, locale)!;
  const body = renderToStaticMarkup(createElement(ExtendedPlan, { plan, locale, sample: true }));
  const note =
    (reportV2Enabled()
      ? t(
          "PDF демонстрирует методику на условных данных. ",
          "The PDF illustrates the method with sample data. ",
        )
      : "") +
    t(
      "Анонимизированный ручной разбор публичной страницы · декабрь 2026. По тексту карточки, без снимков, аналитики и результатов экспериментов.",
      "Anonymized manual review of public product copy · December 2026. No screenshots, store analytics or experiment results.",
    );
  const niche = params.get("niche");
  const home =
    "./" + auditQuery(locale, niche, params.get("utm_audience")).replaceAll("&", "&amp;");
  const links = download
    ? ""
    : `<nav class="sample-actions"><a href="${home}">← ${t("Проверить свой сайт", "Audit your site")}</a><a href="?lang=${locale}&amp;download=1" download>${t("Скачать PDF", "Download PDF")}</a><a href="?lang=${locale}&amp;download=1&amp;format=html" download>${t("Скачать HTML", "Download HTML")}</a></nav>`;
  return new Response(
    reportDocument(locale, title, `<div class="meta">${note}</div>${links}${body}`),
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        ...(download
          ? { "content-disposition": `attachment; filename="convertly-sample-${locale}.html"` }
          : {}),
      },
    },
  );
}
