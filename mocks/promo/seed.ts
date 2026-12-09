import type { AuditActor } from "@/types/admin";
import type { PromoBanner, PromoPlacement, PromoPlacementInput } from "@/types/promo";
import type { DailyCounter } from "./store";

/*
 * Sample placements and banners for development. Images are the repository's
 * own sample photos (public/dev-samples); real banners use media-library
 * uploads served from the backend CDN.
 */

const SYSTEM: AuditActor = { id: "adm_seed", name: "Stayverz Marketing", role: "super_admin" };
const at = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

const PLACEMENTS: PromoPlacementInput[] = [
  { key: "homepage_hero", name: "Homepage hero", description: "Large banner at the top of the homepage.", location: "Homepage, top", devices: ["desktop", "mobile"], desktopWidth: 1920, desktopHeight: 600, mobileWidth: 750, mobileHeight: 900, maxActive: 3, mode: "rotation", rotationSeconds: 7, active: true },
  { key: "homepage_promo", name: "Homepage promo strip", description: "Slim strip between homepage sections.", location: "Homepage, middle", devices: ["desktop", "mobile"], desktopWidth: 1600, desktopHeight: 300, mobileWidth: 750, mobileHeight: 360, maxActive: 1, mode: "priority", rotationSeconds: 6, active: true },
  { key: "homepage_offers", name: "Homepage featured offers", description: "Up to three offer cards.", location: "Homepage, offers row", devices: ["desktop", "mobile"], desktopWidth: 800, desktopHeight: 500, mobileWidth: 750, mobileHeight: 470, maxActive: 3, mode: "priority", rotationSeconds: 6, active: true },
  { key: "search_top", name: "Search results top", description: "Above the first search result.", location: "Search results, top", devices: ["desktop", "mobile"], desktopWidth: 1200, desktopHeight: 200, mobileWidth: 750, mobileHeight: 300, maxActive: 1, mode: "priority", rotationSeconds: 6, active: true },
  { key: "search_inline", name: "Search results inline", description: "Between result rows.", location: "Search results, after row 6", devices: ["desktop", "mobile"], desktopWidth: 1200, desktopHeight: 240, mobileWidth: 750, mobileHeight: 400, maxActive: 2, mode: "rotation", rotationSeconds: 8, active: true },
  { key: "listing_details", name: "Listing details", description: "Below the listing description.", location: "Room page (/rooms/…)", devices: ["desktop", "mobile"], desktopWidth: 1200, desktopHeight: 300, mobileWidth: 750, mobileHeight: 420, maxActive: 1, mode: "priority", rotationSeconds: 6, active: true },
  { key: "destination_pages", name: "Category and destination pages", description: "Under the page introduction.", location: "/stays/… and /categories/…", devices: ["desktop", "mobile"], desktopWidth: 1200, desktopHeight: 300, mobileWidth: 750, mobileHeight: 420, maxActive: 1, mode: "priority", rotationSeconds: 6, active: true },
];

export function seedPlacements(): PromoPlacement[] {
  return PLACEMENTS.map((placement, index) => ({ ...placement, id: `plc_${index + 1}`, liveCount: 0, updatedAt: at(-60), updatedBy: SYSTEM }));
}

const image = (file: string) => ({ mediaId: null, url: `/dev-samples/listings/${file}`, width: 1600, height: 1067 });

export function seedBanners(): PromoBanner[] {
  const base = { version: 1, createdAt: at(-20), updatedAt: at(-2), updatedBy: SYSTEM, publishedBy: SYSTEM, audience: "everyone" as const, location: "", subtitle: "", mobileImage: null, displayOrder: 0 };
  return [
    { ...base, id: "pb_winter", internalName: "Winter beach escapes – destination pages", title: "Winter by the sea", subtitle: "Beach stays in Cox's Bazar from ৳2,500 a night.", desktopImage: image("lounge-balcony.jpg"), alt: "Balcony lounge facing the sea", ctaLabel: "See beach stays", ctaUrl: "/stays/coxs-bazar", locale: "en", startsAt: at(-10), endsAt: at(40), state: "published", status: "published", priority: 80, placements: ["destination_pages", "homepage_hero"], campaign: "winter-2026", publishedAt: at(-10) },
    { ...base, id: "pb_winter_bn", internalName: "Winter beach escapes – Bangla", title: "শীতে সমুদ্রের কাছে", subtitle: "কক্সবাজারে প্রতি রাত ৳২,৫০০ থেকে।", desktopImage: image("lounge-balcony.jpg"), alt: "সমুদ্রমুখী বারান্দা", ctaLabel: "বিচ স্টে দেখুন", ctaUrl: "/bn/stays/coxs-bazar", locale: "bn", startsAt: at(-10), endsAt: at(40), state: "published", status: "published", priority: 80, placements: ["destination_pages"], campaign: "winter-2026", publishedAt: at(-10) },
    { ...base, id: "pb_city", internalName: "City breaks – listing details", title: "Long weekend in the city", subtitle: "Save 10% on stays of 3 nights or more.", desktopImage: image("city-balcony.jpg"), alt: "City apartment balcony at dusk", ctaLabel: "Explore Dhaka", ctaUrl: "/stays/dhaka", locale: "en", startsAt: at(-5), endsAt: at(25), state: "published", status: "published", priority: 60, placements: ["listing_details"], campaign: "city-breaks", publishedAt: at(-5) },
    { ...base, id: "pb_eid", internalName: "Eid 2027 – homepage hero", title: "Eid holidays, sorted", subtitle: "Book early for family homes.", desktopImage: image("living-room.jpg"), alt: "Bright family living room", ctaLabel: "Plan your Eid stay", ctaUrl: "/stays", locale: "en", startsAt: at(30), endsAt: at(60), state: "published", status: "scheduled", priority: 90, placements: ["homepage_hero"], campaign: "eid-2027", publishedAt: at(-1) },
    { ...base, id: "pb_draft", internalName: "Host referral – search top (draft)", title: "Become a host", subtitle: "", desktopImage: null, alt: "", ctaLabel: "", ctaUrl: "", locale: "en", startsAt: null, endsAt: null, state: "draft", status: "draft", priority: 50, placements: ["search_top"], campaign: "", publishedAt: null, publishedBy: null },
    { ...base, id: "pb_monsoon", internalName: "Monsoon sale – ended", title: "Monsoon sale", subtitle: "", desktopImage: image("bedroom.jpg"), alt: "Bedroom with rain outside", ctaLabel: "Book now", ctaUrl: "/stays", locale: "en", startsAt: at(-120), endsAt: at(-60), state: "published", status: "expired", priority: 40, placements: ["homepage_promo"], campaign: "monsoon-2026", publishedAt: at(-120) },
  ];
}

/** Thirty days of plausible counts for the live and expired banners (deterministic). */
export function seedDaily(): [string, DailyCounter][] {
  const rows: [string, DailyCounter][] = [];
  const plan: [string, string, number][] = [["pb_winter", "destination_pages", 900], ["pb_winter", "homepage_hero", 2400], ["pb_winter_bn", "destination_pages", 380], ["pb_city", "listing_details", 650]];
  for (let day = 29; day >= 0; day -= 1) {
    const date = new Date(Date.now() - day * 86_400_000).toISOString().slice(0, 10);
    plan.forEach(([bannerId, placement, base], index) => {
      if (bannerId === "pb_city" && day > 5) return;
      if (bannerId !== "pb_city" && day > 10) return;
      const impressions = Math.round(base * (0.8 + (((day + 3) * (index + 7)) % 11) / 25));
      const clicks = Math.round(impressions * (0.012 + (((day + index) % 5) / 400)));
      rows.push([`${date}|${bannerId}|${placement}`, { date, bannerId, placement, impressions, clicks }]);
    });
  }
  return rows;
}
