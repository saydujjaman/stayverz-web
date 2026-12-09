import "server-only";

import { addDays, eachDate, toIsoDate, weekdayOf, type IsoDate } from "@/lib/dates/iso-date";
import { LISTING_IDS } from "./fixtures";

interface StayFixture {
  guest: string;
  checkIn: IsoDate;
  checkOut: IsoDate;
  reservationHref: string | null;
}

interface ListingCalendar {
  shortTitle: string;
  weeknightPrice: number;
  weekendPrice: number;
  /** Weekdays (0 = Sunday) priced as weekend nights. Sample value from the handoff; the backend owns this rule. */
  weekendWeekdays: number[];
  stays: StayFixture[];
  imported: (StayFixture & { source: string })[];
  blocked: Set<IsoDate>;
  prices: Map<IsoDate, number>;
  notes: Map<IsoDate, string>;
}

const d = toIsoDate;

const calendars = new Map<string, ListingCalendar>([
  [
    LISTING_IDS.seaView,
    {
      shortTitle: "Sea-view flat",
      weeknightPrice: 6500,
      weekendPrice: 7500,
      weekendWeekdays: [4, 5],
      stays: [
        { guest: "Sadia", checkIn: d("2026-12-18"), checkOut: d("2026-12-20"), reservationHref: "/host/reservations/res_sadia" },
        { guest: "Tania", checkIn: d("2026-12-22"), checkOut: d("2026-12-24"), reservationHref: "/host/reservations/res_tania" },
        { guest: "Joy", checkIn: d("2026-12-27"), checkOut: d("2026-12-30"), reservationHref: "/host/reservations/res_joy/date-change" },
      ],
      imported: [{ guest: "Booking.com", source: "Booking.com", checkIn: d("2027-01-01"), checkOut: d("2027-01-03"), reservationHref: null }],
      blocked: new Set([d("2026-12-24"), d("2026-12-25")]),
      prices: new Map(),
      notes: new Map([[d("2026-12-24"), "Kitchen tiles being redone"]]),
    },
  ],
  [
    LISTING_IDS.hillHouse,
    {
      shortTitle: "Hill house",
      weeknightPrice: 11200,
      weekendPrice: 12500,
      weekendWeekdays: [4, 5],
      stays: [{ guest: "Rahim", checkIn: d("2026-12-18"), checkOut: d("2026-12-21"), reservationHref: "/host/reservations/res_rahim" }],
      imported: [],
      blocked: new Set(),
      prices: new Map(),
      notes: new Map(),
    },
  ],
]);

export function listingCalendar(listingId: string): ListingCalendar | null {
  return calendars.get(listingId) ?? null;
}

export function nightsOf(stay: StayFixture): IsoDate[] {
  return eachDate(stay.checkIn, addDays(stay.checkOut, -1));
}

export function basePrice(calendar: ListingCalendar, date: IsoDate): number {
  return calendar.weekendWeekdays.includes(weekdayOf(date)) ? calendar.weekendPrice : calendar.weeknightPrice;
}

/** Applies an Edit nights save. Booked and imported nights are never changed. */
export function saveNights(
  listingId: string,
  start: IsoDate,
  end: IsoDate,
  changes: { availability: "available" | "blocked" | null; price: number | null; note: string | null },
): boolean {
  const calendar = calendars.get(listingId);
  if (!calendar) return false;
  const occupied = new Set([...calendar.stays, ...calendar.imported].flatMap(nightsOf));
  for (const date of eachDate(start, end)) {
    if (occupied.has(date)) continue;
    if (changes.availability === "blocked") calendar.blocked.add(date);
    if (changes.availability === "available") calendar.blocked.delete(date);
    if (changes.price !== null) calendar.prices.set(date, changes.price);
    if (changes.note !== null) calendar.notes.set(date, changes.note);
  }
  return true;
}
