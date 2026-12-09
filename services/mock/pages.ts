import "server-only";

import { listingPage } from "@/mocks/host/pages-listings";
import { morePage } from "@/mocks/host/pages-more";
import { reservationPage } from "@/mocks/host/pages-reservations";
import { isIsoDate } from "@/lib/dates/iso-date";
import { ApiError } from "@/lib/api/errors";
import { saveNights } from "@/mocks/host/calendar-store";
import type { FormOutcome, FormSubmission, PageView } from "@/types/page";
import type { PageService } from "../contracts";

type Outcome = FormOutcome | ((submission: FormSubmission) => FormOutcome);

const OUTCOMES: Record<string, Outcome> = {
  "listing.visibility": ({ values }) => ({
    message: values.visible === "on" ? "Your listing is live again." : "Listing paused. Booked stays still go ahead.",
    redirectTo: null,
  }),
  "listing.pricing": { message: "Pricing saved.", redirectTo: "/host/listings/lst_sea_view" },
  "listing.rules": { message: "Rules saved.", redirectTo: "/host/listings/lst_sea_view" },
  "listing.rooms": { message: "Room numbers saved.", redirectTo: null },
  "photos.add": { message: "Photo added. It shows after our quick check.", redirectTo: null },
  "deal.save": ({ intent }) => ({
    message: intent === "publish" ? "Deal published." : "Saved as draft. Finish it from Deals.",
    redirectTo: "/host/listings/deals",
  }),
  "reservation.request": { message: "Booking confirmed. Imran gets a message now.", redirectTo: "/host/reservations" },
  "reservation.decline": { message: "Request declined. Imran was not charged.", redirectTo: "/host/reservations" },
  "reservation.cancel": { message: "Booking cancelled. Tania gets a full refund.", redirectTo: "/host/reservations" },
  "reservation.date-change": ({ intent }) => ({
    message: intent === "accept" ? "Change accepted. Joy's stay is now 28 – 31 Dec." : "Change declined. The booking stays as it was.",
    redirectTo: "/host/reservations",
  }),
  "reservation.no-show": { message: "Marked as no-show. Mahmud can reply within 24 hours.", redirectTo: "/host/reservations?tab=past" },
  "reservation.damage": ({ intent }) => ({
    message: intent === "send" ? "Claim sent. Tonmoy has 72 hours to reply." : "Draft saved.",
    redirectTo: "/host/reservations?tab=past",
  }),
  "reservation.review": { message: "Review posted.", redirectTo: "/host/reservations?tab=past" },
  "reservation.report": { message: "Report sent. We reply within 24 hours.", redirectTo: "/host/reservations?tab=past" },
  "messages.auto-reply": { message: "Auto-reply settings saved.", redirectTo: null },
  "messages.quotation": { message: "Quotation sent. 6 – 11 Jan is held for 24 hours.", redirectTo: "/host/messages" },
  "earnings.payout-method": { message: "Code sent to 01819-XXX245.", redirectTo: "/host/earnings" },
  "earnings.tax": { message: "Tax details saved.", redirectTo: null },
  "account.pause": { message: "All listings paused. Booked stays still go ahead.", redirectTo: null },
  "account.review-reply": ({ intent }) => ({ message: intent === "post" ? "Reply posted." : "Skipped for now.", redirectTo: null }),
  "account.notifications": { message: "Notification settings saved.", redirectTo: "/host/account" },
  "account.team": { message: "Team permissions saved.", redirectTo: null },
  "account.profile": { message: "Profile saved.", redirectTo: "/host/account" },
  "account.two-step": ({ values }) => ({
    message: values.twoStep === "on" ? "2-step verification is on." : "2-step verification is off.",
    redirectTo: null,
  }),
  "account.devices": { message: "Logged out.", redirectTo: null },
  "calendar.sync": { message: "Calendar connected. We check it every 15 minutes.", redirectTo: null },
};

function text(value: string | string[] | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function saveCalendarNights({ formId, values }: FormSubmission): FormOutcome {
  const [, listingId = "", start = "", end = ""] = formId.split(":");
  if (!isIsoDate(start) || !isIsoDate(end)) throw new ApiError("validation", "Choose the nights again.", 422);
  const digits = text(values.price).replace(/[^0-9]/g, "");
  const price = digits ? Number(digits) : null;
  if (price !== null && (price < 500 || price > 200000)) {
    throw new ApiError("validation", "Enter a nightly price between BDT 500 and BDT 2,00,000.", 422);
  }
  const availability = text(values.availability);
  const saved = saveNights(listingId, start, end, {
    availability: availability === "blocked" || availability === "available" ? availability : null,
    price,
    note: text(values.note) || null,
  });
  if (!saved) throw new ApiError("not_found", "We couldn't find this listing's calendar.", 404);
  return { message: "Nights saved.", redirectTo: `/host/calendar?listing=${listingId}&month=${start.slice(0, 7)}` };
}

/** Sample screens from the handoff, addressed by path under /host. */
export const mockPageService: PageService = {
  async get(path, query): Promise<PageView | null> {
    switch (path[0]) {
      case "listings":
        return listingPage(path, query);
      case "reservations":
        return reservationPage(path, query);
      default:
        return morePage(path, query);
    }
  },

  async submit(submission): Promise<FormOutcome> {
    const key = submission.formId.split(":")[0] ?? submission.formId;
    if (key === "calendar.nights") return saveCalendarNights(submission);
    const outcome = OUTCOMES[key];
    if (!outcome) return { message: "Saved.", redirectTo: null };
    return typeof outcome === "function" ? outcome(submission) : outcome;
  },
};
