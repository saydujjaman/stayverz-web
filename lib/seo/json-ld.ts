import { siteConfig } from "@/config/site";
import type { SeoListing, SeoListingSummary } from "@/types/seo";
import { absoluteUrl, localizedPath, seoPaths } from "./urls";
import type { SeoLocale } from "./locales";

/** schema.org JSON-LD builders. Only facts from the API are included; nothing is guessed. */

export type JsonLd = Record<string, unknown>;

export interface Crumb {
  name: string;
  path: string;
}

export function breadcrumbList(crumbs: readonly Crumb[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.name, item: absoluteUrl(crumb.path) })),
  };
}

export function place(name: string, path: string, region: string): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Place",
    name,
    url: absoluteUrl(path),
    address: { "@type": "PostalAddress", addressRegion: region, addressCountry: "BD" },
  };
}

export function listingItemList(name: string, listings: readonly SeoListingSummary[], locale: SeoLocale): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: listings.map((listing, index) => ({ "@type": "ListItem", position: index + 1, url: absoluteUrl(localizedPath(seoPaths.listing(listing.slug), locale)), name: listing.title })),
  };
}

/** A listing as a LodgingBusiness with its nightly offer and, when there are reviews, its rating. */
export function lodgingBusiness(listing: SeoListing, locale: SeoLocale, priceRange: string): JsonLd {
  const url = absoluteUrl(localizedPath(seoPaths.listing(listing.slug), locale));
  return {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    "@id": url,
    inLanguage: locale,
    name: listing.title,
    description: listing.description,
    url,
    image: listing.imageUrl ?? undefined,
    address: { "@type": "PostalAddress", addressLocality: listing.areaName, addressRegion: listing.districtName, addressCountry: "BD" },
    geo: listing.geo ? { "@type": "GeoCoordinates", latitude: listing.geo.latitude, longitude: listing.geo.longitude } : undefined,
    amenityFeature: listing.amenities.map((name) => ({ "@type": "LocationFeatureSpecification", name, value: true })),
    numberOfRooms: listing.bedrooms,
    priceRange,
    makesOffer: { "@type": "Offer", priceCurrency: "BDT", price: listing.nightlyFrom, url, seller: { "@type": "Organization", name: siteConfig.name } },
    aggregateRating: listing.rating ? { "@type": "AggregateRating", ratingValue: listing.rating.value, reviewCount: listing.rating.count } : undefined,
  };
}

/** Serialises JSON-LD for a <script> tag, escaping characters that could close it. */
export function serializeJsonLd(data: JsonLd | JsonLd[]): string {
  return JSON.stringify(data).replace(/</g, "\u003c").replace(/>/g, "\u003e").replace(/&/g, "\u0026");
}

/** Article structured data for a blog post (BlogPosting, Article or NewsArticle). */
export function articleSchema(input: {
  type: "BlogPosting" | "Article" | "NewsArticle";
  headline: string;
  description: string;
  path: string;
  imageUrl: string | null;
  datePublished: string | null;
  dateModified: string;
  authorName: string | null;
  keywords: string[];
  locale: SeoLocale;
}): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": input.type,
    headline: input.headline.slice(0, 110),
    description: input.description,
    mainEntityOfPage: absoluteUrl(input.path),
    url: absoluteUrl(input.path),
    inLanguage: input.locale,
    ...(input.imageUrl ? { image: [new URL(input.imageUrl, siteConfig.url).toString()] } : {}),
    ...(input.datePublished ? { datePublished: input.datePublished } : {}),
    dateModified: input.dateModified,
    ...(input.authorName ? { author: { "@type": "Person", name: input.authorName } } : {}),
    publisher: { "@type": "Organization", name: siteConfig.name, logo: { "@type": "ImageObject", url: absoluteUrl("/brand/stayverz-logo.svg") } },
    ...(input.keywords.length ? { keywords: input.keywords.join(", ") } : {}),
  };
}
