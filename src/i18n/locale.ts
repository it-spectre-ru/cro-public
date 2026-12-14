import { DEFAULT_LOCALE, LOCALES, type Locale } from "./constants.ts";

export function parseLocale(value: unknown): Locale | undefined {
  return LOCALES.find((locale) => locale === value);
}

export function resolveLocale(value: unknown): Locale {
  return parseLocale(value) ?? DEFAULT_LOCALE;
}
