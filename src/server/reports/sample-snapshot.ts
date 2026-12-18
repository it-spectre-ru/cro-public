import type { Locale } from "../../i18n/constants.ts";
import type { Screen } from "../../lib/predict-types.ts";
import { assess } from "./assessment.ts";
import { validateCopy } from "./report-copy.ts";
import { makeSnapshot } from "./snapshot.ts";

// Illustrative inputs for the public sample only. Never used for a customer URL.
export function sampleSnapshot(locale: Locale) {
  const ru = locale === "ru";
  const t = (r: string, e: string) => (ru ? r : e);
  const title = t("Мужские кроссовки", "Men’s sneakers");
  const h1 = t("Кроссовки из шерсти мериноса", "Merino wool sneakers");
  const subtitle = t("Мужская коллекция", "Men’s collection");
  const ctas = [t("Выбрать размер", "Choose size")];
  const observations = {
    heroCtas: ctas,
    headerCtas: [],
    trust: [],
    indirectTrust: [],
    coverage: 0,
    primaryClear: true,
    h1Visible: true,
  };
  const screens: Screen[] = (["desktop", "mobile"] as const).map((device) => ({
    device,
    regions: [],
    width: device === "desktop" ? 1920 : 375,
    height: device === "desktop" ? 1080 : 812,
    jpeg: "",
    lcpMs: 2360,
    cls: null,
    observationData: {
      header: { phone: false, ctas: [] },
      hero: { h1, subheadline: subtitle, text: h1, ctas, positions: [{ text: ctas[0], yPx: 386 }] },
      cookieBanner: { visible: false, buttons: [] },
      signals: [ru ? "Яндекс.Метрика" : "GA4"],
      afterConsent: [],
      consentClicked: false,
      coverage: 0,
    },
  }));
  const a = assess(
    {
      final_url: ru ? "https://example.ru/" : "https://example.com/",
      title,
      language: locale,
      h1: [h1],
      subtitle,
      text_excerpt: h1,
      hero: { h1: [h1], cta_texts: ctas },
    },
    screens,
    {
      businessModel: "ecommerce",
      geoProfile: ru ? "RU_CIS" : "GLOBAL",
      guestCheckout: true,
      offerClarityGrade: "partial",
      product: h1,
      benefit: "",
      specifics: "",
      desktop: { ...observations, trust: [t("Рейтинг 4,8 из 5", "Rating 4.8 out of 5")] },
      mobile: observations,
    },
    [],
    locale,
  );
  return makeSnapshot(
    a,
    validateCopy(a, {
      category: title,
      goal: a.stages.at(-1),
      segment: "fashion",
      variants: [
        {
          headline: t(
            "Мягкие кроссовки для ежедневных прогулок",
            "Soft sneakers for everyday walks",
          ),
          subtitle: t("Сравните модели из шерсти мериноса.", "Compare merino wool styles."),
          cta: t("Смотреть каталог", "View catalog"),
          evidence: h1,
        },
        {
          headline: h1,
          subtitle: t(
            "Выберите размер и добавьте пару в корзину.",
            "Choose your size and add a pair to your cart.",
          ),
          cta: t("В корзину", "Add to cart"),
          evidence: h1,
        },
      ],
      experiments: [
        {
          issue: "offer",
          hypothesis: t(
            "Вынести сценарий ежедневной носки в заголовок",
            "Test everyday wear in the headline",
          ),
          effort: "low",
        },
        {
          issue: "trust",
          hypothesis: t(
            "Показать рейтинг рядом с названием на телефоне",
            "Show the rating beside the product name on mobile",
          ),
          effort: "low",
        },
        {
          issue: "tracking",
          hypothesis: t(
            "Сверить событие добавления в корзину с фактическими действиями",
            "Check cart events against actual cart additions",
          ),
          effort: "medium",
        },
        {
          issue: "mobile",
          hypothesis: t(
            "Проверить LCP с приоритетной загрузкой фото",
            "Test LCP with priority image loading",
          ),
          effort: "medium",
        },
      ],
    }),
  );
}
