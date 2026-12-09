import { siteConfig } from "@/config/site";
import type { SeoSitemapEntry, SitemapSegment } from "@/types/seo";
import { SEO_DEFAULT_LOCALE, type SeoLocale } from "./locales";

/** Public URL patterns. Changing one here changes links, canonicals and the sitemap together. */
export const seoPaths = {
  district: (district: string) => `/stays/${district}`,
  area: (district: string, area: string) => `/stays/${district}/${area}`,
  category: (category: string) => `/categories/${category}`,
  listing: (slug: string) => `/rooms/${slug}`,
  blogPost: (slug: string) => `/blog/${slug}`,
  page: (slug: string) => `/pages/${slug}`,
};

/** Public SEO sections with a language in the URL: English unprefixed, Bangla under /bn/. Other areas use the saved preference. */
const LOCALIZED_ROOTS = ["/stays", "/categories", "/rooms", "/blog", "/pages"] as const;

export function isLocalizedPublicPath(path: string): boolean {
  return LOCALIZED_ROOTS.some((root) => path === root || path.startsWith(`${root}/`));
}

/** The URL of a page in a language: `/stays/dhaka` → `/bn/stays/dhaka`. Non-public paths never get a prefix. */
export function localizedPath(path: string, locale: SeoLocale): string {
  if (locale === SEO_DEFAULT_LOCALE || !isLocalizedPublicPath(path)) return path;
  return `/${locale}${path}`;
}

/** Splits a leading language code off a pathname, if it is one of `codes`. */
export function splitLocalePrefix(pathname: string, codes: readonly string[]): { prefix: string | null; rest: string } {
  const [, first = "", ...rest] = pathname.split("/");
  if (!codes.includes(first)) return { prefix: null, rest: pathname };
  return { prefix: first, rest: `/${rest.join("/")}` };
}

export function absoluteUrl(path: string): string {
  return new URL(path, siteConfig.url).toString();
}

/** The page path for one sitemap entry, or null if its slugs do not fit the segment. */
export function sitemapPath(segment: SitemapSegment, { slugs }: SeoSitemapEntry): string | null {
  const [first, second] = slugs;
  if (!first) return null;
  switch (segment) {
    case "locations":
      return second ? seoPaths.area(first, second) : seoPaths.district(first);
    case "categories":
      return seoPaths.category(first);
    case "listings":
      return seoPaths.listing(first);
  }
}
