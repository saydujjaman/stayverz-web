import { arrayOf, nullable, number, object, string, type Validator } from "@/lib/api/schema";
import type { SeoArea, SeoCategory, SeoCategoryPage, SeoDistrict, SeoListing, SeoListingSummary, SeoLocationPage, SeoSitemapEntry } from "@/types/seo";

const areaSchema: Validator<SeoArea> = object({ slug: string, name: string, listingCount: number, locales: arrayOf(string) });

export const districtSchema: Validator<SeoDistrict> = object({
  slug: string,
  name: string,
  division: string,
  listingCount: number,
  areas: arrayOf(areaSchema),
  locales: arrayOf(string),
});

export const categorySchema: Validator<SeoCategory> = object({ slug: string, name: string, description: string, listingCount: number, locales: arrayOf(string) });

const summaryShape = {
  slug: string,
  title: string,
  districtSlug: string,
  areaSlug: string,
  categorySlug: string,
  nightlyFrom: number,
  updatedAt: string,
  locales: arrayOf(string),
};

const summarySchema: Validator<SeoListingSummary> = object(summaryShape);

export const listingSchema: Validator<SeoListing> = object({
  ...summaryShape,
  description: string,
  districtName: string,
  areaName: string,
  categoryName: string,
  guests: number,
  bedrooms: number,
  bathrooms: number,
  amenities: arrayOf(string),
  rating: nullable(object({ value: number, count: number })),
  geo: nullable(object({ latitude: number, longitude: number })),
  imageUrl: nullable(string),
});

export const locationPageSchema: Validator<SeoLocationPage> = object({
  district: districtSchema,
  area: nullable(areaSchema),
  intro: string,
  listings: arrayOf(summarySchema),
});

export const categoryPageSchema: Validator<SeoCategoryPage> = object({
  category: categorySchema,
  intro: string,
  listings: arrayOf(summarySchema),
});

export const sitemapEntrySchema: Validator<SeoSitemapEntry> = object({ slugs: arrayOf(string), updatedAt: string, locales: arrayOf(string) });
