import type { Locale } from "../../i18n/constants.ts";
import type { Signal } from "../scraping/signals.ts";

export const models = [
  "custom_production",
  "ecommerce",
  "b2b_saas",
  "b2b_services",
  "local_services",
  "general",
] as const;
export type Model = (typeof models)[number];
export type Geo = "RU_CIS" | "GLOBAL";
const profiles = {
  custom_production: {
    ru: ["Визит", "Выбор сюжета или фактуры", "Запрос расчёта или макета", "Заказ и оплата"],
    en: [
      "Visit",
      "Design or material selection",
      "Estimate or mockup request",
      "Order and payment",
    ],
    actions: ["Рассчитать по размерам", "Получить макет", "Заказать образец", "Выбрать фактуру"],
    english: ["Get a custom quote", "Get a mockup", "Order a sample", "Choose a finish"],
    forbidden: [
      "регистрац",
      "активац",
      "триал",
      "онбординг",
      "registration",
      "sign up",
      "signup",
      "activation",
      "trial",
      "onboarding",
      "SAL",
      "SQL",
    ],
  },
  ecommerce: {
    ru: ["Визит", "Карточка товара", "Корзина", "Оформление заказа", "Оплата"],
    en: ["Visit", "Product page", "Cart", "Checkout", "Payment"],
    actions: ["В корзину", "Смотреть каталог", "Выбрать товар"],
    english: ["Add to cart", "Buy now", "View catalog", "Choose a product"],
    forbidden: ["демо", "demo", "активац", "activation", "SAL", "SQL"],
  },
  b2b_saas: {
    ru: ["Визит", "Регистрация или демо", "Активация", "Оплата подписки"],
    en: ["Visit", "Sign up or demo", "Activation", "Subscription payment"],
    actions: [
      "Попробовать бесплатно",
      "Запросить демо",
      "Создать аккаунт",
      "Посмотреть возможности",
    ],
    english: ["Start free trial", "Request a demo", "Create account", "Explore features"],
    forbidden: [
      "корзин",
      "доставк",
      "замер",
      "шоурум",
      "монтаж",
      "installation",
      "cart",
      "shipping",
      "delivery",
      "showroom",
      "site measurement",
    ],
  },
  b2b_services: {
    ru: ["Визит", "Заявка", "Квалифицированный лид (SAL/SQL)", "Договор"],
    en: ["Visit", "Inquiry", "Qualified lead (SAL/SQL)", "Contract"],
    actions: ["Получить КП", "Обсудить проект", "Запросить аудит", "Рассчитать стоимость"],
    english: ["Request a proposal", "Discuss a project", "Request an audit", "Get a quote"],
    forbidden: [
      "корзин",
      "активация продукта",
      "бесплатный триал",
      "cart",
      "product activation",
      "free trial",
    ],
  },
  general: {
    ru: ["Визит", "Взаимодействие со страницей", "Целевое действие"],
    en: ["Visit", "Page interaction", "Target action"],
    actions: [],
    english: [],
    forbidden: [],
  },
  local_services: {
    ru: ["Визит", "Звонок, запись или сообщение", "Визит на точку", "Оплата"],
    en: ["Visit", "Call, booking or message", "On-site visit", "Payment"],
    actions: ["Записаться онлайн", "Узнать цену в WhatsApp", "Выбрать время", "Позвонить"],
    english: ["Book online", "Get pricing via WhatsApp", "Choose a time", "Call now"],
    forbidden: [
      "регистрац",
      "активац",
      "registration",
      "signup",
      "sign up",
      "activation",
      "SAL",
      "SQL",
      "подпис",
      "subscription",
      "subscription LTV",
    ],
  },
};

export function profile(model: Model, locale: Locale, language: string, guest: boolean) {
  const p = profiles[model];
  const ru = language === "ru" || (language === "und" && locale === "ru");
  return {
    stages: p[locale],
    actions: ru ? p.actions : p.english,
    forbidden: [
      ...p.forbidden,
      ...(guest && model === "ecommerce" ? ["регистрац", "registration", "sign up", "signup"] : []),
    ],
  };
}

export function geoFor(url: string, text: string, tags: string[]): Geo {
  const cyrillic = text.match(/\p{Script=Cyrillic}/gu)?.length ?? 0;
  const regional =
    /₽|\+7\s*\(?\d|8[\s(-]*800|yandex\.(ru|by|kz|com)\/(maps|sprav|map-widget)/i.test(text) ||
    tags.includes("Yandex Maps");
  return /\.(ru|xn--p1ai|by|kz)\.?$/i.test(new URL(url).hostname) ||
    (regional && cyrillic > (text.match(/[a-z]/gi)?.length ?? 0))
    ? "RU_CIS"
    : "GLOBAL";
}
export function trackingProfile(geo: Geo, model: Model) {
  const ru = geo === "RU_CIS";
  const analytics: Signal = ru ? "Яндекс.Метрика" : "GA4";
  const pixels: Signal[] = ru
    ? ["VK / Top.Mail.Ru", "Яндекс.Директ"]
    : ["Meta Pixel", "Google Ads"];
  if (!ru && model.startsWith("b2b_")) pixels.push("LinkedIn");
  if (!ru && model === "ecommerce") pixels.push("TikTok");
  const advanced: Signal[] = ru
    ? ["Calltouch / Roistat", "Mango / CoMagic", "Server-side / CAPI"]
    : ["Server-side / CAPI"];
  const rows: Signal[] = [analytics, "GTM", ...pixels, ...advanced];
  if (ru) rows.push("Telegram / WhatsApp");
  return { analytics, pixels, advanced, rows };
}
