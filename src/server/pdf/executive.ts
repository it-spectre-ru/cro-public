import type { Locale } from "../../i18n/constants.ts";
import type { ProAction } from "../../lib/predict-types.ts";

// Saved audits can contain analytics shorthand instead of a question and a comparison.
export function executiveCheck(item: ProAction, locale: Locale) {
  const t = (ru: string, en: string) => (locale === "ru" ? ru : en);
  const check = item.priority?.check.trim() || "";
  const outcome = item.priority?.outcome?.trim();
  const cart = /add[_-]to[_-]cart/i.test(check);
  const mobile = /mobile|мобильн|телефон/i.test(check);
  if (/\bLCP\b/i.test(check)) {
    const limit = check.match(/LCP\s*<\s*(\d+(?:[.,]\d+)?)\s*[сs]/i)?.[1];
    const devices =
      mobile && /desktop|компьютер|ПК/i.test(check)
        ? t("на телефоне и компьютере", "on mobile and desktop")
        : mobile
          ? t("на телефоне", "on mobile")
          : t("при проверке страницы", "in the page test");
    const goal = limit
      ? t(
          `Главный элемент страницы ${devices} должен появиться менее чем за ${limit.replace(".", ",")} с.`,
          `The main content should appear in under ${limit.replace(",", ".")} seconds ${devices}.`,
        )
      : t(
          `Сравните время появления основного содержимого ${devices} до и после изменений.`,
          `Compare how quickly the main content appears ${devices} before and after the change.`,
        );
    const catalog = /каталог|catalog/i.test(check);
    const guard =
      cart && catalog
        ? t(
            " В каталоге доля посещений с добавлением в корзину не должна снизиться.",
            " The share of catalog visits with a cart addition must not fall.",
          )
        : cart
          ? t(
              " Доля посещений с добавлением в корзину не должна снижаться.",
              " The share of visits with a cart addition should not fall.",
            )
          : "";
    return {
      question: t("Страница загружается быстрее?", "Does the page load faster?"),
      detail: goal + guard,
    };
  }
  if (cart && /баннер|banner/i.test(check)) {
    return {
      question: t("Баннер помогает выбрать товар?", "Does the banner help shoppers choose?"),
      detail: t(
        "Сравните долю визитов с нажатием на кнопку баннера и долю визитов с добавлением в корзину. Рост кликов сам по себе не означает успех.",
        "Compare both banners on the share of visits with a button click and with a cart addition. More clicks alone are insufficient.",
      ),
    };
  }
  if (cart && /популярн|popular|best.?seller/i.test(check)) {
    const audience = mobile ? t(" на телефоне", " on mobile") : "";
    const baseline = /недел|week/i.test(check)
      ? t("за неделю до изменения", "during the baseline week")
      : t("до изменения", "before the change");
    return {
      question: t(
        "Чаще ли выбирают популярные товары?",
        "Do shoppers choose popular products more often?",
      ),
      detail: t(
        `Какая доля посетителей, увидевших подборку${audience}, добавила товар из неё в корзину? Сравните с долей ${baseline}.`,
        `Among visitors who saw the collection${audience}, a larger share should add an item from it to their cart than ${baseline}.`,
      ),
    };
  }
  if (cart)
    return {
      question: t(
        "Стали ли чаще добавлять товар в корзину?",
        "Are more shoppers adding items to their cart?",
      ),
      detail: t(
        "Сравните долю посещений с добавлением товара в корзину в двух версиях страницы.",
        "Compare the share of visits with a cart addition across both versions of the page.",
      ),
    };
  if (!check || /\w+_\w+|\s\/\s|[<>]|\b(?:CTR|CVR|CLS|INP)\b/i.test(check)) {
    return {
      question: outcome || item.title,
      detail: t(
        "Сравните, какая доля посетителей совершила целевое действие в каждой версии страницы. Используйте один источник трафика.",
        "Compare the share of visitors who completed the intended action on each version, using the same traffic source.",
      ),
    };
  }
  return { question: outcome || item.title, detail: check };
}
