/**
 * Language setup. English and Bangla ship with the app (dictionaries in
 * `messages/`); the backend can enable more languages and serve their
 * dictionaries without a deploy (see docs/I18N_ARCHITECTURE.md).
 */

export const BUILT_IN_LOCALES = ["en", "bn"] as const;
export type BuiltInLocale = (typeof BUILT_IN_LOCALES)[number];

/** A language code such as "en" or "bn" (lowercase ISO 639-1, optional region: "pt-br"). */
export type LocaleCode = string;

/** The URL language: unprefixed public URLs are English, and English is the fallback for every missing text. */
export const DEFAULT_LOCALE: BuiltInLocale = "en";

/** Server-readable language preference for areas without a language in the URL. */
export const LOCALE_COOKIE = "stayverz_locale";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

const LOCALE_CODE = /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/;

export function isLocaleCode(value: string): boolean {
  return LOCALE_CODE.test(value);
}

export function isBuiltInLocale(value: string): value is BuiltInLocale {
  return BUILT_IN_LOCALES.some((locale) => locale === value);
}

export interface LanguageInfo {
  code: LocaleCode;
  /** Name in the language itself, shown in the switcher: "English", "বাংলা". */
  nativeName: string;
  englishName: string;
  direction: "ltr" | "rtl";
  /** Intl locale for dates. */
  dateLocale: string;
  /** Intl locale for numbers and money. */
  numberLocale: string;
}

/** Built-in language details, used when the backend sends none. */
export const BUILT_IN_LANGUAGES: Record<BuiltInLocale, LanguageInfo> = {
  en: { code: "en", nativeName: "English", englishName: "English", direction: "ltr", dateLocale: "en-GB", numberLocale: "en-IN" },
  bn: { code: "bn", nativeName: "বাংলা", englishName: "Bangla", direction: "ltr", dateLocale: "bn-BD", numberLocale: "bn-BD" },
};
