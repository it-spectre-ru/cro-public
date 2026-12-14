import { createInstance } from "i18next";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "./constants.ts";
import { resources } from "./resources.ts";

function createLocaleInstance(locale: Locale) {
  const instance = createInstance();
  void instance.init({
    resources,
    lng: locale,
    supportedLngs: LOCALES,
    fallbackLng: DEFAULT_LOCALE,
    ns: Object.keys(resources[locale]),
    defaultNS: "common",
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}

const instances = {
  en: createLocaleInstance("en"),
  ru: createLocaleInstance("ru"),
} satisfies Record<Locale, ReturnType<typeof createInstance>>;

export function getLocaleInstance(locale: Locale) {
  return instances[locale];
}

export { LOCALES, type Locale } from "./constants.ts";
export { parseLocale, resolveLocale } from "./locale.ts";
