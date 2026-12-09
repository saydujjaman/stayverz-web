/**
 * Public, indexable data for location, category and listing pages, in one
 * language. `locales` lists the languages that have real content for the
 * item: only those get a URL, hreflang and sitemap entry.
 */

export interface SeoArea {
  slug: string;
  name: string;
  listingCount: number;
  locales: string[];
}

export interface SeoDistrict {
  slug: string;
  name: string;
  division: string;
  listingCount: number;
  areas: SeoArea[];
  locales: string[];
}

export interface SeoCategory {
  slug: string;
  name: string;
  description: string;
  listingCount: number;
  locales: string[];
}

export interface SeoListingSummary {
  slug: string;
  title: string;
  districtSlug: string;
  areaSlug: string;
  categorySlug: string;
  /** Lowest nightly price in whole BDT. */
  nightlyFrom: number;
  /** ISO 8601 timestamp. */
  updatedAt: string;
  locales: string[];
}

export interface SeoListing extends SeoListingSummary {
  description: string;
  districtName: string;
  areaName: string;
  categoryName: string;
  guests: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  rating: { value: number; count: number } | null;
  geo: { latitude: number; longitude: number } | null;
  imageUrl: string | null;
}

export interface SeoLocationPage {
  district: SeoDistrict;
  area: SeoArea | null;
  intro: string;
  listings: SeoListingSummary[];
}

export interface SeoCategoryPage {
  category: SeoCategory;
  intro: string;
  listings: SeoListingSummary[];
}

export const SITEMAP_SEGMENTS = ["locations", "categories", "listings"] as const;

export type SitemapSegment = (typeof SITEMAP_SEGMENTS)[number];

/** One indexable page: its slugs (e.g. ["coxs-bazar", "kolatoli"]) and last change. The frontend builds the URL. */
export interface SeoSitemapEntry {
  slugs: string[];
  updatedAt: string;
  /** Languages with content for this page. */
  locales: string[];
}
