import type { SeoArea, SeoCategory, SeoDistrict, SeoListing } from "@/types/seo";

/**
 * Sample public data for the SEO routes until the backend provides it, in
 * English with Bangla translations for some items (the rest have no Bangla
 * page). No photos: usage rights are not confirmed.
 */

type Base<T> = Omit<T, "locales">;
type BaseDistrict = Omit<Base<SeoDistrict>, "areas"> & { areas: Base<SeoArea>[] };

export const SEO_DISTRICTS: BaseDistrict[] = [
  {
    slug: "coxs-bazar",
    name: "Cox's Bazar",
    division: "Chattogram",
    listingCount: 2,
    areas: [
      { slug: "kolatoli", name: "Kolatoli", listingCount: 1 },
      { slug: "inani", name: "Inani", listingCount: 1 },
    ],
  },
  {
    slug: "dhaka",
    name: "Dhaka",
    division: "Dhaka",
    listingCount: 1,
    areas: [{ slug: "gulshan", name: "Gulshan", listingCount: 1 }],
  },
];

export const SEO_CATEGORIES: Base<SeoCategory>[] = [
  { slug: "flats", name: "Flats", description: "Whole flats with a kitchen, for families and longer stays.", listingCount: 2 },
  { slug: "resorts", name: "Resorts", description: "Resorts and hotels with a front desk and daily cleaning.", listingCount: 1 },
];

export const SEO_LISTINGS: Base<SeoListing>[] = [
  {
    slug: "sea-view-2-bedroom-flat-kolatoli",
    title: "Sea-view 2-bedroom flat, 5 min to Laboni Beach",
    districtSlug: "coxs-bazar",
    areaSlug: "kolatoli",
    categorySlug: "flats",
    nightlyFrom: 6500,
    updatedAt: "2026-11-28T09:00:00.000Z",
    description: "A bright 2-bedroom flat on the 5th floor with a balcony over the Bay of Bengal. Lift, guard and full generator backup.",
    districtName: "Cox's Bazar",
    areaName: "Kolatoli",
    categoryName: "Flats",
    guests: 4,
    bedrooms: 2,
    bathrooms: 2,
    amenities: ["Generator backup", "Lift", "Security guard", "Air conditioning", "Wi-Fi"],
    rating: { value: 4.8, count: 32 },
    geo: { latitude: 21.4285, longitude: 91.9702 },
    imageUrl: null,
  },
  {
    slug: "inani-beach-resort-room",
    title: "Garden room at an Inani beach resort",
    districtSlug: "coxs-bazar",
    areaSlug: "inani",
    categorySlug: "resorts",
    nightlyFrom: 9000,
    updatedAt: "2026-11-20T09:00:00.000Z",
    description: "A quiet garden room a short walk from Inani Beach, with breakfast and a front desk open all day.",
    districtName: "Cox's Bazar",
    areaName: "Inani",
    categoryName: "Resorts",
    guests: 2,
    bedrooms: 1,
    bathrooms: 1,
    amenities: ["Breakfast", "Front desk", "Generator backup", "Air conditioning"],
    rating: null,
    geo: null,
    imageUrl: null,
  },
  {
    slug: "gulshan-serviced-flat",
    title: "Serviced 1-bedroom flat near Gulshan Lake",
    districtSlug: "dhaka",
    areaSlug: "gulshan",
    categorySlug: "flats",
    nightlyFrom: 7500,
    updatedAt: "2026-11-25T09:00:00.000Z",
    description: "A serviced flat for business trips, close to Gulshan Lake Park, with fast Wi-Fi and a desk.",
    districtName: "Dhaka",
    areaName: "Gulshan",
    categoryName: "Flats",
    guests: 2,
    bedrooms: 1,
    bathrooms: 1,
    amenities: ["Wi-Fi", "Workspace", "Lift", "IPS backup"],
    rating: { value: 4.6, count: 11 },
    geo: null,
    imageUrl: null,
  },
];

/** Bangla content by slug. Items without an entry have no Bangla page. */
export interface SeoTranslations {
  districts: Record<string, { name: string; division: string; areas: Record<string, string> }>;
  categories: Record<string, { name: string; description: string }>;
  listings: Record<string, { title: string; description: string; amenities: string[] }>;
}

export const SEO_BN: SeoTranslations = {
  districts: {
    "coxs-bazar": { name: "কক্সবাজার", division: "চট্টগ্রাম", areas: { kolatoli: "কলাতলী" } },
  },
  categories: {
    flats: { name: "ফ্ল্যাট", description: "রান্নাঘরসহ পুরো ফ্ল্যাট, পরিবার ও লম্বা থাকার জন্য।" },
  },
  listings: {
    "sea-view-2-bedroom-flat-kolatoli": {
      title: "সমুদ্রমুখী ২ বেডরুমের ফ্ল্যাট, লাবণী বিচ থেকে ৫ মিনিট",
      description: "৫ তলায় উজ্জ্বল ২ বেডরুমের ফ্ল্যাট, বঙ্গোপসাগরমুখী বারান্দা। লিফট, গার্ড ও পূর্ণ জেনারেটর ব্যাকআপ।",
      amenities: ["জেনারেটর ব্যাকআপ", "লিফট", "নিরাপত্তা প্রহরী", "এয়ার কন্ডিশনার", "ওয়াই-ফাই"],
    },
  },
};
