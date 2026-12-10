# Web Sprint 5 — Reservations on the Stayverz API

`config/live-areas.ts` now lists `reservations: true` (API Sprint 49). Needs `reservations.view`; acting needs
`reservations.manage` (API: `bookings.read` / `bookings.manage`).

**Bookings list** (`/admin/reservations`)
- Search by code, guest or host name, email, phone or listing title; stay dates (from / to); sort by code, guest,
  dates or total.
- Tabs: All, Needs attention (requests, unpaid holds, identity checks), Upcoming, Staying now, Past, Cancelled —
  each with how many bookings it has.
- The API's own status and payment words (e.g. "Waiting for payment", "Refund pending"); "Change waiting" when a
  change request is open.

**Booking page** (`/admin/reservations/:id`)
- The stay (times, party, rooms, listing and address, cancellation policy, instant or request), guest and host with
  email and phone, the guest's message.
- Money: every price line, total, credit / gift card used, still to pay, refunded; Stayverz commission and the host
  payout with its state.
- Payments, refunds, change requests and the full history; open follow-ups and holds shown at the top.
- **Change dates**: new check-in / check-out / guests. Before confirming, the dialog shows the API's figures: now →
  after, the guest's total, the host's payout, the difference and what happens to the money.
- **Cancel**: on behalf of Stayverz (full refund), the guest (cancellation policy) or the host (full refund, counts as
  the host's cancellation). The dialog shows paid so far and the refund before confirming.
- Both need a reason (kept in the audit log). The buttons only show when the API says the action is possible.

**Elsewhere**
- A member's page has its bookings tab back (host: bookings on their listings; guest: their trips).
- Booking for a guest is hidden while bookings are live (not on the API yet).

New: `components/admin/preview-dialog.tsx` (a dialog that previews an action before confirming it).
