import "server-only";

import type { PageView } from "@/types/page";
import { LISTING_IDS } from "./fixtures";
import {
  back,
  banner,
  choice,
  chips,
  field,
  fields,
  go,
  link,
  linkbar,
  option,
  options,
  row,
  rows,
  segments,
  stat,
  stats,
  submit,
  suggestion,
  tag,
  tagged,
  toggle,
} from "./page-kit";
import { samplePhoto } from "./photos";

interface ListingInfo {
  id: string;
  title: string;
  shortTitle: string;
  hotel: boolean;
}

const LISTINGS: Record<string, ListingInfo> = {
  [LISTING_IDS.seaView]: { id: LISTING_IDS.seaView, title: "Sea-view 2-bedroom flat, 5 min to Laboni Beach", shortTitle: "Sea-view 2-bedroom flat", hotel: false },
  [LISTING_IDS.hillHouse]: { id: LISTING_IDS.hillHouse, title: "Hill house with garden", shortTitle: "Hill house with garden", hotel: false },
  [LISTING_IDS.seaCrown]: { id: LISTING_IDS.seaCrown, title: "Hotel Sea Crown, Kolatoli", shortTitle: "Hotel Sea Crown, Kolatoli", hotel: true },
};

const base = (id: string) => `/host/listings/${id}`;

function listingTabs(listing: ListingInfo, active: string) {
  const items = [
    { label: "Overview", href: base(listing.id) },
    { label: "Photos", href: `${base(listing.id)}/photos` },
    { label: "Pricing", href: `${base(listing.id)}/pricing` },
    { label: "Rules", href: `${base(listing.id)}/rules` },
    ...(listing.hotel ? [{ label: "Rooms", href: `${base(listing.id)}/rooms` }] : []),
    { label: "Deals", href: "/host/listings/deals" },
  ];
  return segments(items, active);
}

function listingsIndex(): PageView {
  return {
    back: null,
    eyebrow: null,
    title: "Your listings",
    subtitle: "3 places · 2 live, 1 draft",
    headerAction: { label: "Add a place", href: "/host/listings/new" },
    assistant: suggestion("lst_hill_92", "Hill house can reach 92", "Add a bathroom photo and say what the generator covers. That adds 8 points.", [
      { label: "Fix now", href: `${base(LISTING_IDS.hillHouse)}/photos` },
      { label: "Later" },
    ]),
    blocks: [
      linkbar("1 deal is live · Winter beach break, 15% off", link("Manage deals", "/host/listings/deals")),
      rows([
        row("lst_sea", null, "Sea-view 2-bedroom flat, 5 min to Laboni Beach", "Kolatoli · BDT 6,500 a night · score 92", { kind: "tag-link", tag: tag("Live", "teal"), link: link("Edit", base(LISTING_IDS.seaView)) }, { thumbnail: { src: samplePhoto("listings/living-room.jpg"), alt: "Sea-view flat" } }),
        row("lst_hill", null, "Hill house with garden", "Himchori · BDT 11,200 a night · score 84", { kind: "tag-link", tag: tag("Live", "teal"), link: link("Edit", base(LISTING_IDS.hillHouse)) }, { thumbnail: { src: samplePhoto("listings/balcony-doors.jpg"), alt: "Hill house" } }),
        row("lst_hotel", null, "Hotel Sea Crown, Kolatoli", "Kolatoli · 32 rooms in 4 types", { kind: "tag-link", tag: tag("Live", "teal"), link: link("Edit", `${base(LISTING_IDS.seaCrown)}/rooms`) }, { thumbnail: { src: samplePhoto("listings/lounge-balcony.jpg"), alt: "Hotel Sea Crown" } }),
        row("lst_banani", null, "Family flat in Banani", "Dhaka · step 5 of 8 · saved 2 days ago", { kind: "tag-link", tag: tag("Draft", "neutral"), link: link("Continue", "/host/listings") }, { thumbnail: { src: null, alt: "Family flat in Banani" } }),
      ]),
    ],
    form: null,
  };
}

function overview(listing: ListingInfo): PageView {
  const href = base(listing.id);
  return {
    back: link("Your listings", "/host/listings"),
    eyebrow: null,
    title: listing.title,
    subtitle: "Kolatoli, Cox's Bazar · Live since 22 Nov",
    headerAction: null,
    assistant: suggestion("lst_score", "Raise your score from 92 to 96", "Check the Bangla description. Guests who read Bangla first book more often.", [
      { label: "Check Bangla", href: `${href}/photos` },
      { label: "Later" },
    ]),
    blocks: [
      listingTabs(listing, href),
      stats([stat("Listing score", "92", "Strong"), stat("Views this month", "1,240", "+22%"), stat("Booked", "74%", "of open nights")]),
      rows(
        [
          row("type", "home", "Type and location", "Flat · Kolatoli, Cox's Bazar", go("Edit", href)),
          row("rooms", "guests", "Rooms and guests", "4 guests · 2 bedrooms · 4 beds · 2 baths", go("Edit", href)),
          row("amenities", "bolt", "Amenities and safety", "15 amenities · full generator backup", go("Edit", href)),
          row("photos", "photos", "Photos", "12 photos in 4 rooms", go("Edit", `${href}/photos`)),
          row("title", "tag", "Title and description", "English and Bangla", go("Edit", href)),
          row("price", "wallet", "Price and discounts", "BDT 6,500 · 3 discounts · Moderate", go("Edit", `${href}/pricing`)),
          row("rules", "key", "Rules and check-in", "Book now · check-in 2 pm · caretaker", go("Edit", `${href}/rules`)),
        ],
        { title: "Your listing" },
      ),
      rows([row("visible", "eye", "Show on Stayverz", "Turn off to pause. Booked stays still go ahead.", toggle("visible", true, "listing.visibility"))], { title: "Listing status" }),
    ],
    form: null,
  };
}

function photosPage(listing: ListingInfo): PageView {
  const room = (id: string, title: string, items: { label: string; file?: string; flag?: ReturnType<typeof tag> }[]) => ({
    kind: "photos" as const,
    title,
    description: null,
    action: null,
    addLabel: "Add photo",
    items: items.map((item, index) => ({ id: `${id}_${index}`, label: item.label, src: item.file ? samplePhoto(`listings/${item.file}`) : null, flag: item.flag ?? null })),
  });
  return {
    back: link(listing.shortTitle, base(listing.id)),
    eyebrow: null,
    title: "Photos",
    subtitle: "12 photos in 4 rooms. Drag to reorder. The first one is your cover.",
    headerAction: null,
    assistant: suggestion("lst_dark", "Bedroom 1, photo 2 is too dark", "Open the curtains and turn on the lights, then take it again.", [{ label: "Retake" }, { label: "Keep it" }]),
    blocks: [
      listingTabs(listing, `${base(listing.id)}/photos`),
      room("balcony", "Balcony and view", [
        { label: "Balcony · sunset", file: "lounge-balcony.jpg", flag: tag("Cover", "primary") },
        { label: "Balcony · day", file: "city-balcony.jpg" },
        { label: "Sea view" },
      ]),
      room("living", "Living room", [{ label: "Sofa and TV", file: "living-room.jpg" }, { label: "Dining corner" }, { label: "Kitchen" }]),
      room("bed1", "Bedroom 1", [{ label: "Queen bed", file: "bedroom.jpg" }, { label: "Wardrobe", flag: tag("Too dark", "warning") }, { label: "Bedside and lamp" }]),
      room("bath", "Bathroom", [{ label: "Shower" }, { label: "Basin" }, { label: "Towels and toiletries" }]),
      banner("Real photos only. Our team removes photos taken from websites or other listings."),
    ],
    form: null,
  };
}

function pricingPage(listing: ListingInfo): PageView {
  return {
    back: link(listing.shortTitle, base(listing.id)),
    eyebrow: null,
    title: "Pricing and discounts",
    subtitle: "Guests see one total price. No hidden fees.",
    headerAction: null,
    assistant: suggestion("lst_weekend", "Weekend price looks low", "Thu–Fri nights in Kolatoli go for BDT 8,000 in December. You could earn BDT 4,000 more this month.", [
      { label: "Set BDT 8,000" },
      { label: "Keep 7,500" },
    ]),
    blocks: [
      listingTabs(listing, `${base(listing.id)}/pricing`),
      fields(
        [
          field("weeknightPrice", "Sun to Wed", "BDT 6,500"),
          field("weekendPrice", "Thu and Fri (weekend)", "BDT 7,500"),
          field("extraGuestFee", "Extra guest after 4", "BDT 500 per night"),
        ],
        { title: "Nightly price" },
      ),
      rows(
        [
          row("weekly", "tag", "Weekly stay · 7 nights or more", "10% off · guests see BDT 5,850 a night", toggle("weekly", true)),
          row("monthly", "tag", "Monthly stay · 28 nights or more", "20% off", toggle("monthly", true)),
          row("early", "clock", "Booked 30 days ahead", "5% off", toggle("early", true)),
          row("lastMinute", "bolt", "Last-minute · 3 days or less", "Off", toggle("lastMinute", false)),
        ],
        { title: "Discounts" },
      ),
      options(
        "cancellation",
        "moderate",
        [
          option("flexible", "Flexible", "Full refund until the day before"),
          option("moderate", "Moderate", "Full refund until 3 days before, then 50%"),
          option("strict", "Non-refundable", "No refund. Guests get 10% off"),
        ],
        { title: "Cancellation policy", columns: 3 },
      ),
      banner("You get paid after midnight on the check-in day. Minimum payout is BDT 500."),
    ],
    form: { id: "listing.pricing", buttons: [back("Cancel", base(listing.id)), submit("Save pricing")] },
  };
}

function rulesPage(listing: ListingInfo): PageView {
  return {
    back: link(listing.shortTitle, base(listing.id)),
    eyebrow: null,
    title: "Rules and check-in",
    subtitle: "Clear rules mean fewer questions and better reviews.",
    headerAction: null,
    assistant: suggestion("lst_parking", "Guests ask about parking", "4 guests asked this month. Add a line about the car park so I can answer for you.", [
      { label: "Add parking" },
      { label: "Not now" },
    ]),
    blocks: [
      listingTabs(listing, `${base(listing.id)}/rules`),
      options(
        "bookingMode",
        "instant",
        [option("instant", "Book now", "Guests book straight away. Best for most hosts"), option("request", "Ask first", "You have 24 hours to accept each request")],
        { title: "How guests book" },
      ),
      fields(
        [
          field("checkIn", "Check-in from", "2:00 pm"),
          field("checkOut", "Check-out by", "11:00 am"),
          field("lateCheckIn", "Late check-in until", "11:00 pm"),
          field("quietHours", "Quiet hours", "10:00 pm to 7:00 am"),
        ],
        { title: "Check-in and check-out" },
      ),
      rows(
        [
          row("families", "guests", "Families and children welcome", "Cot available on request", toggle("families", true)),
          row("visitors", "home", "Visitors during the day", "Up to 2 visitors until 9 pm", toggle("visitors", true)),
          row("smoking", "warning", "Smoking", "Only on the balcony", toggle("smoking", false)),
          row("parties", "bolt", "Parties and events", "Not allowed", toggle("parties", false)),
          row("pets", "star", "Pets", "Small pets with BDT 1,000 fee", toggle("pets", false)),
        ],
        { title: "House rules" },
      ),
      options(
        "entry",
        "caretaker",
        [
          option("caretaker", "Caretaker meets them", "Karim bhai · 01712-XXXXXX"),
          option("keybox", "Key box", "Code sent on check-in day"),
          option("frontDesk", "Front desk", "For hotels and resorts"),
        ],
        { title: "How guests get in", columns: 3 },
      ),
    ],
    form: { id: "listing.rules", buttons: [back("Cancel", base(listing.id)), submit("Save rules")] },
  };
}

function roomsPage(listing: ListingInfo): PageView {
  const numbers = ["301", "302", "303", "304", "305", "306", "401", "402", "403", "404", "405", "406"];
  return {
    back: link(listing.shortTitle, "/host/listings"),
    eyebrow: null,
    title: "Room types",
    subtitle: "Hotel Sea Crown · 32 rooms in 4 types. Guests pick a room type, you assign the room.",
    headerAction: null,
    assistant: suggestion("lst_suites", "Family suites sell out first", "They are full every Thu–Fri until January. Raise the weekend price to BDT 10,500?", [
      { label: "Raise to 10,500" },
      { label: "Keep it" },
    ]),
    blocks: [
      listingTabs(listing, `${base(listing.id)}/rooms`),
      stats([stat("Rooms", "32", "4 types"), stat("Booked tonight", "26", "81%"), stat("Average price", "BDT 5,400", "per night")]),
      rows(
        [
          row("deluxe", "bed", "Deluxe double · sea view", "12 rooms · 2 guests · BDT 6,500", go("Edit", `${base(listing.id)}/rooms`)),
          row("twin", "bed", "Deluxe twin", "8 rooms · 2 guests · BDT 5,500", go("Edit", `${base(listing.id)}/rooms`)),
          row("suite", "bed", "Family suite", "6 rooms · 4 guests · BDT 9,000", go("Edit", `${base(listing.id)}/rooms`)),
          row("standard", "bed", "Standard double", "6 rooms · 2 guests · BDT 3,800", tagged("2 left tonight", "warning")),
        ],
        { title: "Your room types", action: link("Add room type", `${base(listing.id)}/rooms`) },
      ),
      chips(
        "openRooms",
        numbers.map((number) => choice(number, number)),
        numbers.filter((number) => number !== "304" && number !== "403"),
        { title: "Room numbers · Deluxe double", description: "Block one room for repairs without closing the whole type." },
      ),
      banner("Room 304 and 403 are blocked for repairs until 5 Dec.", "warning"),
    ],
    form: { id: "listing.rooms", buttons: [submit("Save rooms")] },
  };
}

function dealsPage(query: Record<string, string>): PageView {
  const tab = query.tab ?? "live";
  return {
    back: null,
    eyebrow: null,
    title: "Deals",
    subtitle: "Discounts guests see on your listings and on the Stayverz Deals page.",
    headerAction: { label: "Create a deal", href: "/host/listings/deals/new" },
    assistant: suggestion("deal_working", "Winter deal is working", "It brought 4 bookings for January. Add Family flat in Banani when it goes live."),
    blocks: [
      segments(
        [
          { label: "Live · 1", href: "/host/listings/deals" },
          { label: "Scheduled · 1", href: "/host/listings/deals?tab=scheduled" },
          { label: "Ended · 1", href: "/host/listings/deals?tab=ended" },
        ],
        tab === "live" ? "/host/listings/deals" : `/host/listings/deals?tab=${tab}`,
      ),
      rows([
        row("winter", "tag", "Winter beach break · 15% off", "Sea-view flat, Hill house · 1 Jan – 28 Feb 2027 · 2+ nights", { kind: "tag-link", tag: tag("Live", "teal"), link: link("Edit", "/host/listings/deals/new") }),
        row("eid", "tag", "Eid stay · 10% off", "Hill house · 18 – 22 Mar 2027", { kind: "tag-link", tag: tag("Scheduled", "warning"), link: link("Edit", "/host/listings/deals/new") }),
        row("victory", "tag", "Victory Day weekend · BDT 1,000 off", "Sea-view flat · 16 – 17 Dec · ended", { kind: "tag-link", tag: tag("Ended", "neutral"), link: link("View", "/host/listings/deals/new") }),
      ]),
      banner("Deals stack with weekly and monthly discounts up to 40% in total. Guests always see the final price."),
    ],
    form: null,
  };
}

function createDealPage(): PageView {
  return {
    back: link("Deals", "/host/listings/deals"),
    eyebrow: null,
    title: "Create a deal",
    subtitle: "Deals show on your listing and in the Deals page for guests.",
    headerAction: null,
    assistant: suggestion("deal_january", "January is quiet in Cox's Bazar", "Deals of 15% or more get 2 times more views in Jan–Feb. This one looks right."),
    blocks: [
      options("dealType", "percent", [option("percent", "Percent off", "For example 15% off every night"), option("fixed", "Fixed amount off", "For example BDT 1,000 off the stay")], { title: "Deal type" }),
      fields(
        [
          field("discount", "Discount", "15%"),
          field("name", "Name guests see", "Winter beach break"),
          field("dates", "Stay dates", "1 Jan – 28 Feb 2027"),
          field("minNights", "Minimum nights", "2 nights"),
        ],
        { title: "Deal details" },
      ),
      rows(
        [
          row("seaView", "home", "Sea-view 2-bedroom flat", "Kolatoli · BDT 6,500 → BDT 5,525", toggle("listing_seaView", true)),
          row("hillHouse", "home", "Hill house with garden", "Himchori · BDT 11,200 → BDT 9,520", toggle("listing_hillHouse", true)),
          row("banani", "home", "Family flat in Banani", "Dhaka · draft, can be added when it is live", toggle("listing_banani", false)),
        ],
        { title: "Which listings" },
      ),
      options("audience", "everyone", [option("everyone", "Everyone", "All guests on Stayverz"), option("returning", "Returning guests", "Only guests who stayed with you before")], { title: "Who can use it" }),
      banner("Deals stack with weekly and monthly discounts up to 40% in total."),
    ],
    form: { id: "deal.save", buttons: [submit("Save as draft", "draft", "text"), submit("Publish deal", "publish")] },
  };
}

/** Sample listing screens (handoff 04.1–04.8). */
export function listingPage(path: readonly string[], query: Record<string, string>): PageView | null {
  const [, second, third] = path;
  if (!second) return listingsIndex();
  if (second === "deals") return third === "new" ? createDealPage() : third ? null : dealsPage(query);
  const listing = LISTINGS[second];
  if (!listing) return null;
  switch (third) {
    case undefined:
      return listing.hotel ? roomsPage(listing) : overview(listing);
    case "photos":
      return photosPage(listing);
    case "pricing":
      return pricingPage(listing);
    case "rules":
      return rulesPage(listing);
    case "rooms":
      return listing.hotel ? roomsPage(listing) : null;
    default:
      return null;
  }
}
