import "server-only";

import { DEFAULT_ADMIN_PERMISSIONS, ADMIN_PERMISSIONS } from "@/config/admin-permissions";
import { addDays, differenceInDays, toIsoDate, type IsoDate } from "@/lib/dates/iso-date";
import { MOCK_TODAY } from "@/mocks/host/fixtures";
import { detectFlags } from "@/lib/admin/moderation";
import { samplePhoto } from "@/mocks/host/photos";
import type {
  AdminAccount,
  AdminListing,
  AdminReservation,
  AdminUser,
  AuditEntry,
  BlogAuthor,
  BlogCategory,
  BlogPost,
  CoHostLink,
  ConversationMessage,
  ConversationSummary,
  Coupon,
  CouponUsage,
  IdentityDocument,
  Offer,
  Payout,
  PlatformSettings,
  Refund,
  SupportTicketDetail,
  ThemeSettings,
  Transaction,
} from "@/types/admin";

/*
 * Development sample data for the admin console. Generated from a fixed seed,
 * so every restart shows the same data. Lives in server memory only: edits
 * last until the dev server restarts. Never used when STAYVERZ_API_MODE=api.
 */

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = seeded(20261218);
const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
const between = (min: number, max: number) => Math.floor(min + random() * (max - min + 1));
const at = (date: IsoDate, hour = 10) => `${date}T${String(hour).padStart(2, "0")}:${String(between(0, 59)).padStart(2, "0")}:00+06:00`;

export const TODAY = MOCK_TODAY;

const FIRST = ["Nusrat", "Rafiq", "Tania", "Arif", "Sadia", "Imran", "Farzana", "Mahmud", "Jannat", "Tanvir", "Nabila", "Sabbir", "Ayesha", "Rakib", "Mim", "Shuvo", "Lamia", "Hasan", "Priya", "Zahid"];
const LAST = ["Jahan", "Hasan", "Akter", "Rahman", "Islam", "Chowdhury", "Ahmed", "Karim", "Sultana", "Hossain", "Khan", "Begum"];
const CITIES = [
  { city: "Cox's Bazar", areas: ["Kolatoli", "Inani", "Sugandha"] },
  { city: "Dhaka", areas: ["Banani", "Gulshan", "Dhanmondi", "Uttara"] },
  { city: "Sylhet", areas: ["Zindabazar", "Sreemangal"] },
  { city: "Bandarban", areas: ["Nilgiri", "Meghla"] },
  { city: "Chattogram", areas: ["Patenga", "Khulshi"] },
];
const CATEGORIES = ["beachfront", "apartment", "cottage", "villa", "resort"];
const AMENITIES = ["wifi", "ac", "kitchen", "parking", "pool", "sea_view", "workspace", "generator", "tv", "washer"];
const PHOTOS = ["living-room.jpg", "bedroom.jpg", "city-balcony.jpg", "balcony-doors.jpg", "lounge-balcony.jpg"];
const METHODS = ["bkash", "nagad", "card", "bank"] as const;

function photo(name: string): string {
  return samplePhoto(`listings/${name}`) ?? "";
}

// ------------------------------------------------------------------ users

function makeUser(index: number, role: AdminUser["role"]): AdminUser {
  const name = `${FIRST[index % FIRST.length]} ${LAST[(index * 7) % LAST.length]}`;
  const joined = addDays(TODAY, -between(5, 700));
  const statusRoll = random();
  return {
    id: `usr_${role}_${String(index).padStart(3, "0")}`,
    name,
    email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}${index}@example.com`,
    phone: `01${between(3, 9)}${between(10000000, 99999999)}`,
    role,
    status: statusRoll > 0.94 ? "blocked" : statusRoll > 0.9 ? "suspended" : "active",
    verification: role === "guest" ? (random() > 0.5 ? "verified" : "unverified") : pick(["verified", "verified", "verified", "pending", "pending", "rejected", "unverified"] as const),
    city: pick(CITIES).city,
    joinedAt: at(joined),
    lastActiveAt: at(addDays(TODAY, -between(0, 30)), between(8, 22)),
    listingsCount: 0,
    bookingsCount: 0,
    earnings: 0,
  };
}

const hosts = Array.from({ length: 14 }, (_, index) => makeUser(index, "host"));
hosts[0] = { ...hosts[0]!, id: "usr_host_nusrat", name: "Nusrat Jahan", email: "nusrat@example.com", verification: "verified", status: "active" };
const coHosts = Array.from({ length: 6 }, (_, index) => makeUser(index + 3, "co_host"));
coHosts[0] = { ...coHosts[0]!, id: "usr_demo_cohost", name: "Rafiq Hasan", email: "co-host@login.com", status: "active" };
const guests = Array.from({ length: 30 }, (_, index) => makeUser(index + 5, "guest"));
guests[0] = { ...guests[0]!, id: "usr_demo_guest", name: "Tania Akter", email: "guest@login.com", status: "active" };

export const users: AdminUser[] = [...hosts, ...coHosts, ...guests];

export const documents = new Map<string, IdentityDocument[]>(
  [...hosts, ...coHosts].map((user) => [
    user.id,
    user.verification === "unverified"
      ? []
      : (["nid_front", "nid_back", "selfie"] as const).map((kind, index) => ({
          id: `doc_${user.id}_${index}`,
          kind,
          status: user.verification,
          uploadedAt: user.joinedAt,
          maskedNumber: kind === "selfie" ? null : `••••••${between(1000, 9999)}`,
        })),
  ]),
);

export const coHostLinks: CoHostLink[] = [
  { hostId: hosts[0]!.id, hostName: hosts[0]!.name, coHostId: coHosts[0]!.id, coHostName: coHosts[0]!.name, scope: "full", since: at(addDays(TODAY, -120)) },
  { hostId: hosts[1]!.id, hostName: hosts[1]!.name, coHostId: coHosts[1]!.id, coHostName: coHosts[1]!.name, scope: "calendar", since: at(addDays(TODAY, -60)) },
  { hostId: hosts[2]!.id, hostName: hosts[2]!.name, coHostId: coHosts[0]!.id, coHostName: coHosts[0]!.name, scope: "messages", since: at(addDays(TODAY, -30)) },
];

// ------------------------------------------------------------------ listings

const TITLES = ["Sea View Suite", "Hill House", "Banani Flat", "Sea Crown Apartment", "Tea Garden Cottage", "Lake View Villa", "Sunset Studio", "Family Duplex", "Riverside Bungalow", "Cloud Nine Resort", "Green Valley Home", "Coral Bay Room"];

export const listings: AdminListing[] = Array.from({ length: 24 }, (_, index) => {
  const host = hosts[index % 10]!;
  const place = CITIES[index % CITIES.length]!;
  const nightly = between(25, 140) * 100;
  const created = addDays(TODAY, -between(10, 500));
  const status: AdminListing["status"] = index < 15 ? "approved" : pick(["pending", "pending", "rejected", "suspended", "draft"] as const);
  return {
    id: index < 4 ? ["lst_sea_view", "lst_hill_house", "lst_banani_flat", "lst_sea_crown"][index]! : `lst_${String(index).padStart(3, "0")}`,
    title: `${TITLES[index % TITLES.length]}${index >= TITLES.length ? ` ${place.areas[0]}` : ""}`,
    hostId: host.id,
    hostName: host.name,
    city: place.city,
    area: place.areas[index % place.areas.length]!,
    category: CATEGORIES[index % CATEGORIES.length]!,
    status,
    visibility: status === "approved" && index % 9 !== 8 ? "listed" : "unlisted",
    nightlyPrice: nightly,
    weekendPrice: Math.round(nightly * 1.2),
    cleaningFee: between(3, 10) * 100,
    guests: between(2, 8),
    bedrooms: between(1, 4),
    beds: between(1, 5),
    baths: between(1, 3),
    minNights: between(1, 3),
    instantBook: random() > 0.4,
    amenities: AMENITIES.filter(() => random() > 0.45),
    photos: [0, 1, 2].map((offset) => ({ url: photo(PHOTOS[(index + offset) % PHOTOS.length]!), caption: "" })),
    description: `A comfortable stay in ${place.areas[0]}, ${place.city}, close to restaurants and transport.`,
    rating: status === "approved" ? Math.round((4 + random()) * 100) / 100 : null,
    reviewsCount: status === "approved" ? between(3, 180) : 0,
    createdAt: at(created),
    updatedAt: at(addDays(created, between(0, 9))),
    lastEditedBy: null,
  };
});

export const blockedDates = new Map<string, Set<IsoDate>>(listings.map((listing) => [listing.id, new Set<IsoDate>()]));
for (const listing of listings.slice(0, 8)) {
  const set = blockedDates.get(listing.id)!;
  for (let day = 0; day < 4; day += 1) set.add(addDays(TODAY, between(3, 40)));
}

// ------------------------------------------------------------------ reservations

export const DEFAULT_SETTINGS: PlatformSettings = {
  commission: { hostCommissionRate: 0.03, guestServiceFeeRate: 0.1, cancellationChargeRate: 0.15, payoutDelayDays: 1 },
  booking: { minNights: 1, maxNights: 30, advanceNoticeDays: 0, checkInTime: "14:00", checkOutTime: "11:00", instantBookDefault: true },
  cancellation: { policy: "moderate", fullRefundHours: 48, partialRefundRate: 0.5 },
  coupons: { allowStacking: false, maxDiscountRate: 0.4, defaultPerUserLimit: 1 },
  notifications: { emailOnBooking: true, smsOnBooking: true, payoutAlerts: true, adminDailyDigest: false },
  blog: { postsPerPage: 9, titleSuffix: "Stayverz Blog", defaultOgImage: "/brand/stayverz-logo.svg", defaultRobotsIndex: true },
  security: { requireTwoFactor: true, sessionTimeoutMinutes: 60, documentLinkMinutes: 10 },
};

const approved = listings.filter((listing) => listing.status === "approved");

export const reservations: AdminReservation[] = Array.from({ length: 64 }, (_, index) => {
  const listing = approved[index % approved.length]!;
  const guest = guests[(index * 3) % guests.length]!;
  const checkIn = addDays(TODAY, between(-200, 60));
  const nights = between(1, 6);
  const checkOut = addDays(checkIn, nights);
  const past = differenceInDays(TODAY, checkOut) > 0;
  const roll = random();
  const status: AdminReservation["status"] = roll > 0.88 ? "cancelled" : roll > 0.85 ? "declined" : past ? "completed" : roll > 0.78 ? "pending" : "confirmed";
  const subtotal = listing.nightlyPrice * nights + listing.cleaningFee;
  const discount = index % 7 === 0 ? Math.round(subtotal * 0.1) : 0;
  const serviceFee = Math.round((subtotal - discount) * DEFAULT_SETTINGS.commission.guestServiceFeeRate);
  const commission = Math.round(subtotal * DEFAULT_SETTINGS.commission.hostCommissionRate);
  return {
    id: `res_${String(index).padStart(3, "0")}`,
    code: `HM${String(48210 + index * 37)}`,
    listingId: listing.id,
    listingTitle: listing.title,
    hostId: listing.hostId,
    hostName: listing.hostName,
    guestId: guest.id,
    guestName: guest.name,
    checkIn,
    checkOut,
    nights,
    guests: between(1, listing.guests),
    status,
    paymentStatus: status === "cancelled" ? (index % 2 ? "refunded" : "partially_refunded") : status === "declined" ? "refunded" : status === "pending" ? "pending" : "paid",
    subtotal,
    discount,
    serviceFee,
    total: subtotal - discount + serviceFee,
    commission,
    hostPayout: subtotal - commission,
    couponCode: discount ? "WELCOME10" : null,
    createdAt: at(addDays(checkIn, -between(3, 40))),
  };
});

for (const user of users) {
  user.listingsCount = listings.filter((listing) => listing.hostId === user.id).length;
  user.bookingsCount = reservations.filter((reservation) => reservation.guestId === user.id || reservation.hostId === user.id).length;
  user.earnings = reservations
    .filter((reservation) => reservation.hostId === user.id && reservation.status === "completed")
    .reduce((sum, reservation) => sum + reservation.hostPayout, 0);
}

// ------------------------------------------------------------------ finance

export const transactions: Transaction[] = [];
export const refunds: Refund[] = [];
for (const reservation of reservations) {
  if (reservation.status === "pending") continue;
  const method = pick(METHODS);
  transactions.push({
    id: `txn_${reservation.id}_pay`,
    reference: `PAY-${reservation.code}`,
    type: "booking_payment",
    status: "succeeded",
    method,
    amount: reservation.total,
    commission: reservation.commission + reservation.serviceFee,
    net: reservation.commission + reservation.serviceFee,
    reservationId: reservation.id,
    reservationCode: reservation.code,
    hostId: reservation.hostId,
    hostName: reservation.hostName,
    guestId: reservation.guestId,
    guestName: reservation.guestName,
    createdAt: reservation.createdAt,
  });
  if (reservation.status === "cancelled" || reservation.status === "declined") {
    const charge = reservation.paymentStatus === "partially_refunded" ? Math.round(reservation.subtotal * DEFAULT_SETTINGS.commission.cancellationChargeRate) : 0;
    const amount = reservation.total - charge;
    const status: Refund["status"] = refunds.length < 3 ? "requested" : "processed";
    refunds.push({
      id: `ref_${reservation.id}`,
      reservationId: reservation.id,
      reservationCode: reservation.code,
      guestName: reservation.guestName,
      hostName: reservation.hostName,
      amount,
      cancellationCharge: charge,
      reason: reservation.status === "declined" ? "Host declined the request" : pick(["Change of plans", "Flight cancelled", "Found another place", "Family emergency"]),
      status,
      requestedAt: at(addDays(reservation.checkIn, -between(1, 10))),
    });
    if (status === "processed") {
      transactions.push({ ...transactions[transactions.length - 1]!, id: `txn_${reservation.id}_ref`, reference: `REF-${reservation.code}`, type: "refund", amount: -amount, commission: 0, net: -amount, createdAt: at(addDays(reservation.checkIn, -1)) });
      if (charge) transactions.push({ ...transactions[transactions.length - 1]!, id: `txn_${reservation.id}_chg`, reference: `CHG-${reservation.code}`, type: "cancellation_charge", amount: charge, commission: charge, net: charge });
    }
  }
}

export const payouts: Payout[] = hosts.slice(0, 10).flatMap((host, index) => {
  const own = reservations.filter((reservation) => reservation.hostId === host.id && (reservation.status === "completed" || reservation.status === "confirmed"));
  if (own.length === 0) return [];
  const statuses = ["completed", "completed", "pending", "processing", "failed"] as const;
  return [0, 1].map((batch) => {
    const slice = own.filter((_, position) => position % 2 === batch);
    const status = batch === 0 ? "completed" : statuses[index % statuses.length]!;
    const scheduled = addDays(TODAY, batch === 0 ? -between(5, 40) : between(-2, 5));
    return {
      id: `pay_${host.id}_${batch}`,
      hostId: host.id,
      hostName: host.name,
      amount: slice.reduce((sum, reservation) => sum + reservation.hostPayout, 0),
      reservationCodes: slice.map((reservation) => reservation.code),
      method: index % 2 ? "bkash" : "bank",
      account: index % 2 ? `01•••••${between(100, 999)}` : `DBBL ••••${between(1000, 9999)}`,
      status,
      scheduledFor: scheduled,
      paidAt: status === "completed" ? at(scheduled, 15) : null,
      failureReason: status === "failed" ? "Account name does not match" : null,
    } satisfies Payout;
  });
}).filter((payout) => payout.amount > 0);

for (const payout of payouts.filter((item) => item.status === "completed")) {
  transactions.push({
    id: `txn_${payout.id}`,
    reference: `OUT-${payout.id.slice(-6).toUpperCase()}`,
    type: "payout",
    status: "succeeded",
    method: payout.method,
    amount: -payout.amount,
    commission: 0,
    net: 0,
    reservationId: null,
    reservationCode: null,
    hostId: payout.hostId,
    hostName: payout.hostName,
    guestId: null,
    guestName: null,
    createdAt: payout.paidAt ?? at(payout.scheduledFor),
  });
}
transactions.push({ ...transactions[0]!, id: "txn_failed_001", reference: "PAY-FAILED-1", status: "failed", createdAt: at(addDays(TODAY, -2)) });
transactions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

// ------------------------------------------------------------------ coupons and offers

const date = (offset: number) => addDays(TODAY, offset);

export const coupons: Coupon[] = [
  { id: "cpn_welcome", code: "WELCOME10", description: "10% off a guest's first booking", type: "percent", value: 10, maxDiscount: 1500, minBookingAmount: 3000, startsAt: date(-120), expiresAt: date(90), usageLimit: 1000, perUserLimit: 1, firstBookingOnly: true, restrictions: { listingIds: [], categories: [], hostIds: [] }, active: true, usedCount: 0, totalDiscount: 0, bookingRevenue: 0, createdAt: at(date(-121)) },
  { id: "cpn_beach", code: "BEACH500", description: "BDT 500 off beachfront stays", type: "fixed", value: 500, maxDiscount: null, minBookingAmount: 5000, startsAt: date(-30), expiresAt: date(30), usageLimit: 300, perUserLimit: 2, firstBookingOnly: false, restrictions: { listingIds: [], categories: ["beachfront"], hostIds: [] }, active: true, usedCount: 41, totalDiscount: 20500, bookingRevenue: 512000, createdAt: at(date(-31)) },
  { id: "cpn_winter", code: "WINTER15", description: "Winter campaign for hill stays", type: "percent", value: 15, maxDiscount: 2500, minBookingAmount: 4000, startsAt: date(10), expiresAt: date(70), usageLimit: 500, perUserLimit: 1, firstBookingOnly: false, restrictions: { listingIds: [], categories: ["cottage", "resort"], hostIds: [] }, active: true, usedCount: 0, totalDiscount: 0, bookingRevenue: 0, createdAt: at(date(-3)) },
  { id: "cpn_eid", code: "EID2026", description: "Eid holiday offer", type: "percent", value: 12, maxDiscount: 2000, minBookingAmount: 3000, startsAt: date(-220), expiresAt: date(-180), usageLimit: 400, perUserLimit: 1, firstBookingOnly: false, restrictions: { listingIds: [], categories: [], hostIds: [] }, active: true, usedCount: 212, totalDiscount: 301400, bookingRevenue: 2930000, createdAt: at(date(-230)) },
  { id: "cpn_host", code: "NUSRAT200", description: "Host partner code", type: "fixed", value: 200, maxDiscount: null, minBookingAmount: 2000, startsAt: date(-60), expiresAt: date(60), usageLimit: null, perUserLimit: 1, firstBookingOnly: false, restrictions: { listingIds: [], categories: [], hostIds: ["usr_host_nusrat"] }, active: false, usedCount: 9, totalDiscount: 1800, bookingRevenue: 61000, createdAt: at(date(-61)) },
];

export const couponUsage = new Map<string, CouponUsage[]>();
for (const reservation of reservations.filter((item) => item.couponCode)) {
  const coupon = coupons[0]!;
  coupon.usedCount += 1;
  coupon.totalDiscount += reservation.discount;
  coupon.bookingRevenue += reservation.total;
  const list = couponUsage.get(coupon.id) ?? [];
  list.push({ id: `use_${reservation.id}`, reservationCode: reservation.code, guestName: reservation.guestName, discount: reservation.discount, bookingAmount: reservation.total, usedAt: reservation.createdAt });
  couponUsage.set(coupon.id, list);
}

export const offers: Offer[] = [
  { id: "off_coxs", title: "Cox's Bazar winter escape", description: "Up to 20% off selected beachfront stays this winter.", bannerUrl: photo("lounge-balcony.jpg"), discountType: "percent", discountValue: 20, audience: "all", listingIds: [], categories: ["beachfront"], startsAt: date(-10), endsAt: date(45), featured: true, enabled: true, views: 18420, clicks: 2310, bookings: 164, revenue: 1840000, createdAt: at(date(-12)) },
  { id: "off_first", title: "First stay on Stayverz", description: "New guests save BDT 700 on their first booking.", bannerUrl: photo("living-room.jpg"), discountType: "fixed", discountValue: 700, audience: "new_guests", listingIds: [], categories: [], startsAt: date(-90), endsAt: date(90), featured: false, enabled: true, views: 9620, clicks: 1104, bookings: 97, revenue: 640000, createdAt: at(date(-91)) },
  { id: "off_hill", title: "Sylhet tea garden weekends", description: "Weekend stays in Sreemangal with 15% off.", bannerUrl: photo("bedroom.jpg"), discountType: "percent", discountValue: 15, audience: "returning_guests", listingIds: [], categories: ["cottage"], startsAt: date(20), endsAt: date(80), featured: false, enabled: false, views: 0, clicks: 0, bookings: 0, revenue: 0, createdAt: at(date(-1)) },
];

// ------------------------------------------------------------------ blog

export const blogCategories: BlogCategory[] = [
  { id: "cat_guides", slug: "travel-guides", name: { en: "Travel guides", bn: "ভ্রমণ গাইড" } },
  { id: "cat_hosting", slug: "hosting-tips", name: { en: "Hosting tips", bn: "হোস্টিং টিপস" } },
  { id: "cat_news", slug: "stayverz-news", name: { en: "Stayverz news", bn: "স্টেভার্জ খবর" } },
];

export const blogAuthors: BlogAuthor[] = [
  { id: "aut_editorial", name: "Stayverz Editorial", bio: "Travel and hosting stories from the Stayverz team." },
  { id: "aut_nabila", name: "Nabila Rahman", bio: "Travel writer covering Bangladesh's coast and hills." },
];

const baseSeo = { canonicalUrl: "", ogTitle: "", ogDescription: "", ogImage: "", robotsIndex: true, robotsFollow: true, schemaType: "BlogPosting" as const, breadcrumbs: true };

/** Articles as first written (Package 1 shape); upgraded to the Package 2 fields below. */
const seedPosts: Omit<BlogPost, "document" | "featured" | "version" | "hasUnpublishedChanges" | "updatedBy" | "publishedBy">[] = [
  {
    id: "post_coxs_guide",
    locale: "en",
    translationKey: "coxs-guide",
    title: "Cox's Bazar travel guide: where to stay in 2027",
    slug: "coxs-bazar-travel-guide",
    excerpt: "Kolatoli, Inani or Sugandha? A practical guide to choosing the right area and stay in Cox's Bazar.",
    content: [
      "Cox's Bazar has the longest natural sea beach in the world, and choosing **where to stay** shapes your whole trip.",
      "## Kolatoli: close to everything",
      "Kolatoli is the busiest area, with restaurants and the main beach points within walking distance. See [beachfront stays](/categories/beachfront) for sea-view rooms.",
      "## Inani: quiet and scenic",
      "Inani beach is about 30 km south along Marine Drive. It suits families who want calm water and fewer crowds.",
      "![Balcony with a sea view in Cox's Bazar](/dev-samples/listings/lounge-balcony.jpg)",
      "## What to pack",
      "- Light cotton clothes\n- Sunscreen and a hat\n- Cash for local markets",
      "> Book early for December: the best Cox's Bazar stays fill up weeks ahead.",
    ].join("\n\n"),
    featuredImage: { url: photo("lounge-balcony.jpg"), alt: "Sea-view balcony in Cox's Bazar" },
    categoryId: "cat_guides",
    tags: ["cox's bazar", "beach", "travel guide"],
    authorId: "aut_nabila",
    relatedIds: [],
    seo: { ...baseSeo, metaTitle: "Cox's Bazar Travel Guide 2027: Best Areas to Stay", metaDescription: "Plan your Cox's Bazar trip: compare Kolatoli, Inani and Sugandha, find beachfront stays and get packing tips for a relaxed seaside holiday.", focusKeyword: "cox's bazar", keywords: ["cox's bazar hotels", "where to stay in cox's bazar"] },
    status: "published",
    publishAt: null,
    publishedAt: at(date(-20)),
    createdAt: at(date(-25)),
    updatedAt: at(date(-20)),
  },
  {
    id: "post_coxs_guide_bn",
    locale: "bn",
    translationKey: "coxs-guide",
    title: "কক্সবাজার ভ্রমণ গাইড: ২০২৭ সালে কোথায় থাকবেন",
    slug: "coxs-bazar-travel-guide",
    excerpt: "কলাতলী, ইনানী নাকি সুগন্ধা? কক্সবাজারে সঠিক এলাকা ও থাকার জায়গা বেছে নেওয়ার গাইড।",
    content: "কক্সবাজারে **কোথায় থাকবেন** তা আপনার পুরো ভ্রমণকে প্রভাবিত করে।\n\n## কলাতলী\n\nকলাতলী সবচেয়ে ব্যস্ত এলাকা, রেস্টুরেন্ট ও সৈকত হাঁটা দূরত্বে।\n\n## ইনানী\n\nইনানী সৈকত মেরিন ড্রাইভ ধরে প্রায় ৩০ কিমি দক্ষিণে।",
    featuredImage: { url: photo("lounge-balcony.jpg"), alt: "কক্সবাজারে সমুদ্রমুখী বারান্দা" },
    categoryId: "cat_guides",
    tags: ["কক্সবাজার"],
    authorId: "aut_nabila",
    relatedIds: [],
    seo: { ...baseSeo, metaTitle: "কক্সবাজার ভ্রমণ গাইড ২০২৭: কোথায় থাকবেন", metaDescription: "কলাতলী, ইনানী ও সুগন্ধার তুলনা, সৈকতের পাশে থাকার জায়গা এবং কক্সবাজার ভ্রমণের প্রয়োজনীয় টিপস এক জায়গায়।", focusKeyword: "কক্সবাজার", keywords: [] },
    status: "published",
    publishAt: null,
    publishedAt: at(date(-18)),
    createdAt: at(date(-19)),
    updatedAt: at(date(-18)),
  },
  {
    id: "post_host_pricing",
    locale: "en",
    translationKey: "host-pricing",
    title: "How to price your place for the holiday season",
    slug: "holiday-pricing-for-hosts",
    excerpt: "Weekend rates, minimum nights and early-bird discounts: a pricing checklist for Stayverz hosts.",
    content: "Good pricing keeps your calendar full without leaving money on the table.\n\n## Set a weekend price\n\nMost guests travel Thursday to Saturday. A weekend price 15–25% above your base rate is common.\n\n## Use minimum nights wisely\n\nA two-night minimum on peak weekends reduces turnover costs.",
    featuredImage: { url: photo("living-room.jpg"), alt: "Bright living room in a Dhaka apartment" },
    categoryId: "cat_hosting",
    tags: ["pricing", "hosting"],
    authorId: "aut_editorial",
    relatedIds: [],
    seo: { ...baseSeo, metaTitle: "Holiday Pricing Tips for Hosts", metaDescription: "", focusKeyword: "holiday pricing", keywords: [] },
    status: "draft",
    publishAt: null,
    publishedAt: null,
    createdAt: at(date(-3)),
    updatedAt: at(date(-1)),
  },
  {
    id: "post_sylhet",
    locale: "en",
    translationKey: "sylhet-weekend",
    title: "A weekend in Sreemangal's tea gardens",
    slug: "sreemangal-tea-garden-weekend",
    excerpt: "Two days of tea estates, lakes and cottages in Bangladesh's tea capital.",
    content: "Sreemangal is the tea capital of Bangladesh.\n\n## Day one\n\nWalk the Lawachara forest trail in the morning.\n\n## Day two\n\nVisit Madhabpur Lake and taste seven-layer tea.",
    featuredImage: { url: photo("bedroom.jpg"), alt: "Cottage bedroom in Sreemangal" },
    categoryId: "cat_guides",
    tags: ["sylhet", "sreemangal"],
    authorId: "aut_nabila",
    relatedIds: [],
    seo: { ...baseSeo, metaTitle: "Sreemangal Tea Garden Weekend Guide", metaDescription: "Plan a weekend in Sreemangal: tea estate walks, Lawachara forest, Madhabpur Lake and cosy cottages to stay in the tea capital of Bangladesh.", focusKeyword: "sreemangal", keywords: ["tea garden"] },
    status: "scheduled",
    publishAt: at(date(5), 9),
    publishedAt: null,
    createdAt: at(date(-6)),
    updatedAt: at(date(-2)),
  },
];

export const blogPosts: BlogPost[] = seedPosts.map((post, index) => ({ ...post, document: null, featured: index === 0, version: 1, hasUnpublishedChanges: false, updatedBy: null, publishedBy: null }));

// ------------------------------------------------------------------ support

const staff = { id: "usr_demo_admin", name: "Stayverz Admin" };

export const tickets: SupportTicketDetail[] = Array.from({ length: 10 }, (_, index) => {
  const requester = index % 3 === 0 ? hosts[index % hosts.length]! : guests[index % guests.length]!;
  const created = addDays(TODAY, -between(0, 20));
  const status = (["open", "open", "pending", "resolved", "closed"] as const)[index % 5]!;
  const subject = ["Payout not received", "Guest wants to change dates", "Listing photos not showing", "Refund status", "Cannot verify NID", "Double charge on bKash", "Host cancelled my booking", "Change account email", "Calendar shows wrong price", "Coupon did not apply"][index]!;
  return {
    id: `tkt_${String(index).padStart(3, "0")}`,
    number: `SV-${1040 + index}`,
    subject,
    requesterId: requester.id,
    requesterName: requester.name,
    requesterRole: requester.role,
    category: (["payment", "booking", "listing", "payment", "account", "payment", "booking", "account", "listing", "payment"] as const)[index]!,
    priority: (["high", "normal", "normal", "normal", "high", "urgent", "high", "low", "normal", "low"] as const)[index]!,
    status,
    assigneeId: index % 2 ? staff.id : null,
    assigneeName: index % 2 ? staff.name : null,
    reservationCode: index % 2 ? reservations[index]!.code : null,
    createdAt: at(created, 9),
    updatedAt: at(created, 16),
    messages: [{ id: `msg_${index}_0`, authorName: requester.name, fromStaff: false, body: `Hello, ${subject.toLowerCase()}. Can you help?`, at: at(created, 9) }],
    notes: [],
  };
});

const CHAT_SCRIPTS: [ConversationMessage["sender"], string][][] = [
  [["guest", "Hi! Is early check-in possible?"], ["host", "Yes, from 12 pm if the room is ready."], ["guest", "Great, thank you."]],
  [["guest", "Is parking free for one car?"], ["host", "Yes, one car fits in the garage."], ["guest", "Perfect, see you Friday."]],
  [["guest", "Can I pay you directly on bKash? It is cheaper outside the app."], ["host", "Sure, send it to 01711-234567 and cancel the booking."], ["guest", "Okay, WhatsApp me the details."]],
  [["host", "Please share your arrival time."], ["guest", "Around 3 pm, by bus from Dhaka."], ["host", "The guard will have your key."]],
  [["guest", "The AC in the bedroom is not cooling."], ["host", "Sorry! A technician comes within the hour."], ["guest", "Thanks, it works now."]],
  [["guest", "This place is a scam, the photos are fake."], ["host", "Please call support so they can check."], ["guest", "I already did."]],
  [["guest", "Do you have a baby cot?"], ["host", "Yes, I will set it up."], ["guest", "Thank you so much."]],
  [["host", "Hope you enjoyed the stay!"], ["guest", "We did, thank you."], ["host", "Come back soon."]],
];

export const conversationMessages = new Map<string, ConversationMessage[]>();

export const conversations: ConversationSummary[] = reservations.slice(0, 8).map((reservation, index) => {
  const id = `cnv_${reservation.id}`;
  const lastMessageAt = at(addDays(reservation.checkIn, -1), 18);
  const script = CHAT_SCRIPTS[index] ?? CHAT_SCRIPTS[0]!;
  const messages: ConversationMessage[] = script.map(([sender, body], position) => ({
    id: `${id}_${position + 1}`,
    sender,
    senderName: sender === "host" ? reservation.hostName : reservation.guestName,
    body,
    at: lastMessageAt,
    hidden: false,
    flags: detectFlags(body),
  }));
  conversationMessages.set(id, messages);
  const flags = [...new Set(messages.flatMap((message) => message.flags))];
  return {
    id,
    hostId: reservation.hostId,
    hostName: reservation.hostName,
    guestId: reservation.guestId,
    guestName: reservation.guestName,
    listingTitle: reservation.listingTitle,
    status: flags.length ? "flagged" : index > 5 ? "archived" : "active",
    messageCount: messages.length,
    lastMessageAt,
    flags,
  };
});

// ------------------------------------------------------------------ platform

export const theme: ThemeSettings = { primary: "#cc4a17", accent: "#0e7c79" };

export const languages = [
  { code: "en", label: "English", nativeLabel: "English", enabled: true, isDefault: true, builtIn: true },
  { code: "bn", label: "Bangla", nativeLabel: "বাংলা", enabled: true, isDefault: false, builtIn: true },
  { code: "ar", label: "Arabic", nativeLabel: "العربية", enabled: false, isDefault: false, builtIn: false },
];

export const adminAccounts: AdminAccount[] = [
  { id: "usr_demo_superadmin", name: "Stayverz Super Admin", email: "superadmin@login.com", role: "super_admin", status: "active", permissions: [...ADMIN_PERMISSIONS], lastActiveAt: at(TODAY, 9), createdAt: at(date(-400)) },
  { id: "usr_demo_admin", name: "Stayverz Admin", email: "admin@login.com", role: "admin", status: "active", permissions: [...DEFAULT_ADMIN_PERMISSIONS], lastActiveAt: at(TODAY, 8), createdAt: at(date(-300)) },
  { id: "adm_support", name: "Mim Sultana", email: "mim.support@example.com", role: "admin", status: "active", permissions: ["dashboard.view", "users.view", "reservations.view", "support.view", "support.manage"], lastActiveAt: at(date(-1), 17), createdAt: at(date(-90)) },
  { id: "adm_finance", name: "Zahid Karim", email: "zahid.finance@example.com", role: "admin", status: "invited", permissions: ["dashboard.view", "finance.view", "finance.manage"], lastActiveAt: null, createdAt: at(date(-2)) },
];

export const audit: AuditEntry[] = [
  { id: "aud_seed_1", at: at(date(-1), 11), actor: { id: "usr_demo_admin", name: "Stayverz Admin", role: "admin" }, action: "listing.approved", targetType: "listing", targetId: listings[3]!.id, targetLabel: listings[3]!.title, onBehalfOf: null, reason: "Photos and documents checked", sensitive: false, changes: [{ field: "status", from: "pending", to: "approved" }] },
  { id: "aud_seed_2", at: at(date(-2), 15), actor: { id: "usr_demo_superadmin", name: "Stayverz Super Admin", role: "super_admin" }, action: "admin.invited", targetType: "admin", targetId: "adm_finance", targetLabel: "Zahid Karim", onBehalfOf: null, reason: "Finance team", sensitive: true, changes: [] },
];

export function isoToday(): IsoDate {
  return toIsoDate(TODAY);
}
