import type { MetadataRoute } from "next";
import type { SeoSitemapEntry, SitemapSegment } from "@/types/seo";
import { seoLocalesOf } from "./locales";
import { languageAlternates } from "./metadata";
import { absoluteUrl, localizedPath, sitemapPath } from "./urls";

/** Google's limit per sitemap file. Listing sitemaps split into pages of this size when the backend reports more (TBD). */
export const SITEMAP_LIMIT = 50_000;

/**
 * One URL per public SEO language (en, bn) with content, each listing its language alternates.
 * Languages without content are left out, so no untranslated page is indexed.
 */
export function toSitemap(segment: SitemapSegment, entries: readonly SeoSitemapEntry[]): MetadataRoute.Sitemap {
  const urls: MetadataRoute.Sitemap = [];
  for (const entry of entries) {
    const path = sitemapPath(segment, entry);
    if (!path) continue;
    const locales = seoLocalesOf(entry.locales);
    const languages = languageAlternates(path, locales);
    for (const locale of locales) {
      urls.push({
        url: absoluteUrl(localizedPath(path, locale)),
        lastModified: entry.updatedAt,
        changeFrequency: segment === "listings" ? "daily" : "weekly",
        alternates: { languages },
      });
    }
  }
  return urls.slice(0, SITEMAP_LIMIT);
}
