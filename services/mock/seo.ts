import "server-only";

import { DEFAULT_LOCALE } from "@/i18n/config";
import { SEO_BN, SEO_CATEGORIES, SEO_DISTRICTS, SEO_LISTINGS } from "@/mocks/public/seo";
import type { SeoArea, SeoCategory, SeoDistrict, SeoListing, SeoListingSummary } from "@/types/seo";
import type { SeoService } from "../contracts";

/*
 * Sample SEO data in English, with Bangla for the items in SEO_BN. An item
 * without content in the requested language is "not found", like the API.
 */

const isBn = (locale: string) => locale === "bn";
const known = (locale: string) => locale === DEFAULT_LOCALE || isBn(locale);

const districtLocales = (slug: string) => (SEO_BN.districts[slug] ? [DEFAULT_LOCALE, "bn"] : [DEFAULT_LOCALE]);
const areaLocales = (district: string, area: string) => (SEO_BN.districts[district]?.areas[area] ? [DEFAULT_LOCALE, "bn"] : [DEFAULT_LOCALE]);
const categoryLocales = (slug: string) => (SEO_BN.categories[slug] ? [DEFAULT_LOCALE, "bn"] : [DEFAULT_LOCALE]);
const listingLocales = (slug: string) => (SEO_BN.listings[slug] ? [DEFAULT_LOCALE, "bn"] : [DEFAULT_LOCALE]);

function districtIn(locale: string, slug: string): SeoDistrict | null {
  const base = SEO_DISTRICTS.find((item) => item.slug === slug);
  if (!base || !districtLocales(slug).includes(locale)) return null;
  const bn = isBn(locale) ? SEO_BN.districts[slug] : undefined;
  const areas: SeoArea[] = base.areas
    .filter((area) => areaLocales(slug, area.slug).includes(locale))
    .map((area) => ({ ...area, name: bn?.areas[area.slug] ?? area.name, locales: areaLocales(slug, area.slug) }));
  return { ...base, name: bn?.name ?? base.name, division: bn?.division ?? base.division, areas, locales: districtLocales(slug) };
}

function categoryIn(locale: string, slug: string): SeoCategory | null {
  const base = SEO_CATEGORIES.find((item) => item.slug === slug);
  if (!base || !categoryLocales(slug).includes(locale)) return null;
  const bn = isBn(locale) ? SEO_BN.categories[slug] : undefined;
  return { ...base, name: bn?.name ?? base.name, description: bn?.description ?? base.description, locales: categoryLocales(slug) };
}

function listingIn(locale: string, slug: string): SeoListing | null {
  const base = SEO_LISTINGS.find((item) => item.slug === slug);
  if (!base || !listingLocales(slug).includes(locale)) return null;
  if (!isBn(locale)) return { ...structuredClone(base), locales: listingLocales(slug) };
  const bn = SEO_BN.listings[slug];
  const district = SEO_BN.districts[base.districtSlug];
  return {
    ...structuredClone(base),
    title: bn?.title ?? base.title,
    description: bn?.description ?? base.description,
    amenities: bn?.amenities ?? base.amenities,
    districtName: district?.name ?? base.districtName,
    areaName: district?.areas[base.areaSlug] ?? base.areaName,
    categoryName: SEO_BN.categories[base.categorySlug]?.name ?? base.categoryName,
    locales: listingLocales(slug),
  };
}

function summary({ slug, title, districtSlug, areaSlug, categorySlug, nightlyFrom, updatedAt, locales }: SeoListingSummary): SeoListingSummary {
  return { slug, title, districtSlug, areaSlug, categorySlug, nightlyFrom, updatedAt, locales };
}

function listingsIn(locale: string, keep: (listing: SeoListingSummary) => boolean): SeoListingSummary[] {
  return SEO_LISTINGS.flatMap((item) => {
    const listing = listingIn(locale, item.slug);
    return listing && keep(listing) ? [summary(listing)] : [];
  });
}

const latest = (items: readonly { updatedAt: string }[]) => items.map((item) => item.updatedAt).sort().at(-1) ?? "2026-11-01T00:00:00.000Z";

function intro(locale: string, place: string): string {
  return isBn(locale) ? `${place}-এ বুক করার মতো ফ্ল্যাট, রুম ও রিসোর্ট।` : `Flats, rooms and resorts to book in ${place}.`;
}

export const mockSeoService: SeoService = {
  async districts(locale) {
    if (!known(locale)) return [];
    return SEO_DISTRICTS.flatMap((item) => districtIn(locale, item.slug) ?? []);
  },

  async locationPage(districtSlug, areaSlug, locale) {
    const district = districtIn(locale, districtSlug);
    if (!district) return null;
    const area = areaSlug === null ? null : (district.areas.find((item) => item.slug === areaSlug) ?? undefined);
    if (area === undefined) return null;
    const listings = listingsIn(locale, (item) => item.districtSlug === district.slug && (!area || item.areaSlug === area.slug));
    const place = area ? `${area.name}, ${district.name}` : district.name;
    return { district, area, intro: intro(locale, place), listings };
  },

  async categories(locale) {
    if (!known(locale)) return [];
    return SEO_CATEGORIES.flatMap((item) => categoryIn(locale, item.slug) ?? []);
  },

  async categoryPage(categorySlug, locale) {
    const category = categoryIn(locale, categorySlug);
    if (!category) return null;
    return { category, intro: category.description, listings: listingsIn(locale, (item) => item.categorySlug === category.slug) };
  },

  async listing(slug, locale) {
    return listingIn(locale, slug);
  },

  async sitemap(segment) {
    const updatedAt = latest(SEO_LISTINGS);
    switch (segment) {
      case "locations":
        return SEO_DISTRICTS.flatMap((district) => [
          { slugs: [district.slug], updatedAt, locales: districtLocales(district.slug) },
          ...district.areas.map((area) => ({ slugs: [district.slug, area.slug], updatedAt, locales: areaLocales(district.slug, area.slug) })),
        ]);
      case "categories":
        return SEO_CATEGORIES.map((category) => ({ slugs: [category.slug], updatedAt, locales: categoryLocales(category.slug) }));
      case "listings":
        return SEO_LISTINGS.map((listing) => ({ slugs: [listing.slug], updatedAt: listing.updatedAt, locales: listingLocales(listing.slug) }));
    }
  },
};
