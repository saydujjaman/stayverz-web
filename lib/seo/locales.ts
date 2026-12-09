import { DEFAULT_LOCALE } from "@/i18n/config";

/**
 * The only languages with public, indexable pages: English (unprefixed URLs)
 * and Bangla (/bn/...). Fixed in code on purpose and never derived from the
 * language registry, so a language Admin adds for the application UI can
 * never create public routes, canonicals, hreflang or sitemap entries.
 *
 * SEO helpers take `SeoLocale`, not a plain language code, so passing a
 * registry language to them is a type error.
 */
export const SEO_LOCALES = ["en", "bn"] as const;

export type SeoLocale = (typeof SEO_LOCALES)[number];

/** English is the public default and the x-default, whatever the application default is. */
export const SEO_DEFAULT_LOCALE = DEFAULT_LOCALE satisfies SeoLocale;

export function isSeoLocale(value: string): value is SeoLocale {
  return SEO_LOCALES.some((locale) => locale === value);
}

/** The SEO languages among `codes`, in SEO order. */
export function seoLocalesOf(codes: readonly string[]): SeoLocale[] {
  return SEO_LOCALES.filter((locale) => codes.includes(locale));
}
