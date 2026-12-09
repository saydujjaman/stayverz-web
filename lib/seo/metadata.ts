import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { SEO_DEFAULT_LOCALE, type SeoLocale } from "./locales";
import { absoluteUrl, localizedPath } from "./urls";

interface PageMetadataInput {
  title: string;
  description: string;
  /** Unprefixed path, e.g. /stays/dhaka. */
  path: string;
  /** Language of this page. */
  locale: SeoLocale;
  /** Languages with content for this page; only these get hreflang links. */
  locales: readonly SeoLocale[];
  imageUrl?: string | null;
}

/** hreflang links: one per language with content, and x-default (English) when English exists. */
export function languageAlternates(path: string, locales: readonly SeoLocale[]): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of locales) languages[locale] = absoluteUrl(localizedPath(path, locale));
  if (locales.includes(SEO_DEFAULT_LOCALE)) languages["x-default"] = absoluteUrl(path);
  return languages;
}

/** Title, description, canonical URL (per language), hreflang, Open Graph and Twitter tags for a public page. */
export function pageMetadata({ title, description, path, locale, locales, imageUrl }: PageMetadataInput): Metadata {
  const url = absoluteUrl(localizedPath(path, locale));
  const images = imageUrl ? [{ url: imageUrl }] : undefined;
  const alternateLocale = locales.filter((code) => code !== locale).map((code) => `${code}_BD`);
  return {
    title,
    description,
    alternates: { canonical: url, languages: languageAlternates(path, locales) },
    openGraph: { type: "website", siteName: siteConfig.name, locale: `${locale}_BD`, alternateLocale, title, description, url, images },
    twitter: { card: imageUrl ? "summary_large_image" : "summary", title, description, images: imageUrl ? [imageUrl] : undefined },
    robots: { index: true, follow: true },
  };
}

/** Metadata for a slug that does not exist: not indexed. */
export function notFoundMetadata(title: string): Metadata {
  return { title, robots: { index: false, follow: true } };
}
