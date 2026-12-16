# Web Sprint 12 — Book for a guest on the Stayverz API

With Reservations live (`config/live-areas.ts`), "Book for guest" (`/admin/reservations/new`) now books on the
Stayverz API (API Sprint 56). Needs `reservations.create` (API: `bookings.manage`). The wizard's screens are
unchanged; only what they talk to changed.

- **Place**: the live listings (published). **Guest**: any active member — a host can stay somewhere too.
- **Dates and people**: checked by the API with the same rules as when the guest books: minimum and maximum stay,
  advance notice, guests and pets, taken nights (listed), the host's own listing, an inactive guest, the guest's
  first-booking discount. Problems are listed together, with the API's own words under them.
- **Price**: nights, fees, discounts, service fee, total, the host's estimated payout; and whether it books at once
  (the dates are held while payment comes in) or goes to the host as a request (when the guest lacks the host's
  Instant Book requirements, or the place is request-only).
- **Payment**: *Pending* (the guest pays in the app before the hold runs out) or *Paid* (staff took the money; it is
  recorded at once as `CASH-<code>` or `STAFF-<code>` and the stay is confirmed). A request can only be pending.
- **Confirm**: a reason (5–300 characters), kept in the booking history ("booked by staff") and the audit log.
- "Book for guest" shows again on the reservations list, a listing's page and card, and a member's page.
