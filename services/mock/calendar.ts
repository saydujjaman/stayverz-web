import "server-only";

import { eachDate, firstDayOfMonth, lastDayOfMonth, monthOf, type IsoMonth } from "@/lib/dates/iso-date";
import { LISTING_IDS, MOCK_TODAY } from "@/mocks/host/fixtures";
import { basePrice, listingCalendar, nightsOf } from "@/mocks/host/calendar-store";
import type { CalendarCell, CalendarMonthView } from "@/types/calendar";
import type { CalendarService } from "../contracts";

/** Sample month calendar (handoff 03.1). */
export const mockCalendarService: CalendarService = {
  async getMonth(listingId, month): Promise<CalendarMonthView | null> {
    const id = listingId ?? LISTING_IDS.seaView;
    const calendar = listingCalendar(id);
    if (!calendar) return null;
    const shownMonth: IsoMonth = month ?? monthOf(MOCK_TODAY);

    const booked = new Map(calendar.stays.flatMap((stay) => nightsOf(stay).map((night) => [night, stay] as const)));
    const imported = new Map(calendar.imported.flatMap((stay) => nightsOf(stay).map((night) => [night, stay] as const)));

    const cells: CalendarCell[] = eachDate(firstDayOfMonth(shownMonth), lastDayOfMonth(shownMonth)).map((date) => {
      const price = calendar.prices.get(date) ?? basePrice(calendar, date);
      const stay = booked.get(date);
      const external = imported.get(date);
      if (date < MOCK_TODAY) return { date, state: "past", label: null, price: null, reservationHref: null };
      if (stay) return { date, state: "booked", label: stay.guest, price: null, reservationHref: stay.reservationHref };
      if (external) return { date, state: "imported", label: external.source, price: null, reservationHref: null };
      if (calendar.blocked.has(date)) return { date, state: "blocked", label: "Blocked", price: null, reservationHref: null };
      return { date, state: "open", label: null, price, reservationHref: null };
    });

    return {
      listingId: id,
      listingShortTitle: calendar.shortTitle,
      month: shownMonth,
      today: MOCK_TODAY,
      assistant:
        shownMonth === "2026-12" && id === LISTING_IDS.seaView
          ? {
              id: "cal_nye",
              title: "31 Dec is your busiest night",
              body: "New Year's Eve fills up fast in Cox's Bazar. Raise that night to BDT 9,000?",
              actions: [
                { label: "Raise to 9,000", kind: "link", href: `/host/calendar/nights?listing=${id}&start=2026-12-31&end=2026-12-31` },
                { label: "Keep mine", kind: "dismiss", href: null },
              ],
            }
          : null,
      cells,
      sync: {
        text: "Booking.com and Google Calendar are connected · last sync 4 min ago",
        link: { label: "Sync other calendars", href: `/host/calendar/sync?listing=${id}` },
      },
    };
  },
};
