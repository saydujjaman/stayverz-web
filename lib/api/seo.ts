import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { publicBlogService, publicContentService, seoService } from "@/services";
import type { SeoPageRef } from "@/lib/seo/resolve";
import type { SeoCategory, SeoCategoryPage, SeoDistrict, SeoListing, SeoLocationPage, SeoSitemapEntry, SitemapSegment } from "@/types/seo";

/*
 * Public SEO data. Cached across requests and revalidated hourly (listings
 * change more often than locations); the backend can purge by tag later.
 */

export async function getSeoDistricts(locale: string): Promise<SeoDistrict[]> {
  "use cache";
  cacheLife("days");
  cacheTag("seo-locations");
  return seoService().districts(locale);
}

export async function getSeoLocationPage(districtSlug: string, areaSlug: string | null, locale: string): Promise<SeoLocationPage | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("seo-locations");
  return seoService().locationPage(districtSlug, areaSlug, locale);
}

export async function getSeoCategories(locale: string): Promise<SeoCategory[]> {
  "use cache";
  cacheLife("days");
  cacheTag("seo-categories");
  return seoService().categories(locale);
}

export async function getSeoCategoryPage(categorySlug: string, locale: string): Promise<SeoCategoryPage | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("seo-categories");
  return seoService().categoryPage(categorySlug, locale);
}

export async function getSeoListing(slug: string, locale: string): Promise<SeoListing | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("seo-listings", `seo-listing-${slug}`);
  return seoService().listing(slug, locale);
}

export async function getSitemapEntries(segment: SitemapSegment): Promise<SeoSitemapEntry[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(`seo-sitemap-${segment}`);
  return seoService().sitemap(segment);
}

const EXISTS_TTL_MS = 5 * 60 * 1000;
const EXISTS_MAX_ENTRIES = 1000;
const existsMemo = new Map<string, { exists: boolean; until: number }>();

async function lookUp(ref: SeoPageRef, locale: string): Promise<boolean> {
  const service = seoService();
  switch (ref.kind) {
    case "district":
      return (await service.locationPage(ref.district, null, locale)) !== null;
    case "area":
      return Boolean((await service.locationPage(ref.district, ref.area, locale))?.area);
    case "category":
      return (await service.categoryPage(ref.category, locale)) !== null;
    case "listing":
      return (await service.listing(ref.slug, locale)) !== null;
    case "blogPost":
      return (locale === "en" || locale === "bn") && (await publicBlogService().post(ref.slug, locale)) !== null;
    case "staticPage":
      return (locale === "en" || locale === "bn") && (await publicContentService().page(ref.slug, locale)) !== null;
  }
}

/**
 * Whether a public page's resource exists in this language. Used by the proxy before rendering,
 * so unknown slugs get a real 404 status (with Cache Components the page shell
 * commits to 200 before the page itself can check). Answers are kept in memory
 * for five minutes per server instance.
 */
export async function seoPageExists(ref: SeoPageRef, locale: string): Promise<boolean> {
  const key = `${locale}|${JSON.stringify(ref)}`;
  const now = Date.now();
  const known = existsMemo.get(key);
  if (known && known.until > now) return known.exists;
  const exists = await lookUp(ref, locale);
  if (existsMemo.size >= EXISTS_MAX_ENTRIES) existsMemo.clear();
  existsMemo.set(key, { exists, until: now + EXISTS_TTL_MS });
  return exists;
}
