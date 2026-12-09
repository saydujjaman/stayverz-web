import "server-only";

import { apiRequest } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { isApiError } from "@/lib/api/errors";
import { arrayOf, parse } from "@/lib/api/schema";
import type { SeoService } from "../contracts";
import { categoryPageSchema, categorySchema, districtSchema, listingSchema, locationPageSchema, sitemapEntrySchema } from "./seo-schema";

const { seo } = endpoints;

async function orNull<T>(request: () => Promise<T>): Promise<T | null> {
  try {
    return await request();
  } catch (error) {
    if (isApiError(error) && error.code === "not_found") return null;
    throw error;
  }
}

const publicGet = (path: string, locale?: string) => apiRequest(path, { authenticated: false, locale, query: locale ? { locale } : undefined });

export const httpSeoService: SeoService = {
  async districts(locale) {
    return parse(arrayOf(districtSchema), await publicGet(seo.districts, locale));
  },
  async locationPage(districtSlug, areaSlug, locale) {
    return orNull(async () => parse(locationPageSchema, await publicGet(seo.location(districtSlug, areaSlug), locale)));
  },
  async categories(locale) {
    return parse(arrayOf(categorySchema), await publicGet(seo.categories, locale));
  },
  async categoryPage(categorySlug, locale) {
    return orNull(async () => parse(categoryPageSchema, await publicGet(seo.category(categorySlug), locale)));
  },
  async listing(slug, locale) {
    return orNull(async () => parse(listingSchema, await publicGet(seo.listing(slug), locale)));
  },
  async sitemap(segment) {
    return parse(arrayOf(sitemapEntrySchema), await publicGet(seo.sitemap(segment)));
  },
};
