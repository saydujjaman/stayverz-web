import "server-only";

import { BUILT_IN_LANGUAGES, DEFAULT_LOCALE, isBuiltInLocale, isLocaleCode, type LanguageInfo, type LocaleCode } from "@/i18n/config";
import { getPlatformConfig } from "@/lib/api/platform-config";
import type { PlatformConfig } from "@/types/platform";

/**
 * The language registry: the one place that knows which application
 * languages exist. It is fed by the platform config (Admin-managed on the
 * backend; English and Bangla in mock mode). Components never list languages
 * themselves: they use translation keys and, for a switcher, this registry.
 *
 * Public SEO languages are separate and fixed in code (lib/seo/locales.ts):
 * nothing here can add a public URL language.
 */
export interface LanguageSettings {
  /** Enabled languages, in the backend's order. English is always included as the fallback. */
  languages: LanguageInfo[];
  /** Language for visitors without a saved preference in the application (dashboards, sign-in). */
  defaultLanguage: LocaleCode;
}

export function languageSettings(config: PlatformConfig): LanguageSettings {
  const languages: LanguageInfo[] = config.languages
    .filter((language) => language.enabled && isLocaleCode(language.code))
    .map(({ code, nativeName, englishName, direction, dateLocale, numberLocale }) => ({ code, nativeName, englishName, direction, dateLocale, numberLocale }));
  if (!languages.some((language) => language.code === DEFAULT_LOCALE)) languages.unshift(BUILT_IN_LANGUAGES[DEFAULT_LOCALE]);
  const defaultLanguage = languages.some((language) => language.code === config.defaultLanguage) ? config.defaultLanguage : DEFAULT_LOCALE;
  return { languages, defaultLanguage };
}

export async function getLanguageSettings(): Promise<LanguageSettings> {
  return languageSettings(await getPlatformConfig());
}

export async function isEnabledLanguage(code: string): Promise<boolean> {
  const { languages } = await getLanguageSettings();
  return languages.some((language) => language.code === code);
}

/**
 * The enabled language with this code. Built-in languages stay available for
 * the public SEO pages even if Admin disables them in the application; any
 * other unknown code gets English.
 */
export async function getLanguage(code: string | null | undefined): Promise<LanguageInfo> {
  const { languages } = await getLanguageSettings();
  const enabled = languages.find((language) => language.code === code);
  if (enabled) return enabled;
  return code && isBuiltInLocale(code) ? BUILT_IN_LANGUAGES[code] : BUILT_IN_LANGUAGES[DEFAULT_LOCALE];
}
