import type { IsoDate, IsoMonth } from "@/lib/dates/iso-date";
import type { AssistantSuggestion } from "./assistant";
import type { ViewLink } from "./view";

/** What a night shows on the month grid; the backend decides it. */
export type NightState = "past" | "open" | "booked" | "blocked" | "imported";

export interface CalendarCell {
  date: IsoDate;
  state: NightState;
  /** Guest first name, "Blocked", or the source of an imported booking. */
  label: string | null;
  price: number | null;
  reservationHref: string | null;
}

/** Handoff 03.1: month calendar for one listing. */
export interface CalendarMonthView {
  listingId: string;
  listingShortTitle: string;
  month: IsoMonth;
  today: IsoDate;
  assistant: AssistantSuggestion | null;
  cells: CalendarCell[];
  sync: { text: string; link: ViewLink } | null;
}
