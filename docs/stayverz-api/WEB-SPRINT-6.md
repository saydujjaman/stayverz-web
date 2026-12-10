# Web Sprint 6 — Finance on the Stayverz API

`config/live-areas.ts` now lists `finance: true` (API Sprint 50). Needs `finance.view` (API: payments.read,
ledger.read or payouts.read); the buttons need `finance.manage`, and the API checks its own permission for each step.

- **Overview** (`/admin/finance`): money in, refunded (and still on its way), commission, guest service fees,
  platform revenue, cancellation charges kept, payouts in approval and paid, earnings ready for the next run and
  earnings of stays not started; 12 months of money in / commission / refunds; the rates in use (read-only — they
  are changed in Settings once that area moves).
- **Transactions** (`/admin/finance/transactions`): payments in, refunds and payouts out in one list; search by
  reference, booking code, host or guest; filter by kind, status and dates. A row opens the movement in full
  (a payment with its refunds and gateway IDs, a refund with its attempts, or the payout).
- **Refunds** (`/admin/finance/refunds`): opens on the open ones, with counts per status. **Try again** sends a
  failed refund to the gateway again; **Sent by hand** closes one paid by bank / bKash with its reference.
- **Payouts** (`/admin/finance/payouts`): opens on the ones in the approval steps; **Run payouts now** starts today's
  run. A row opens the new **payout page** (`/admin/finance/payouts/:id`): what it pays (each booking's earning), the
  host's account (masked) and contacts, who did each step, and only the next steps this person may take — Recommend,
  Approve, Send back (note), Mark paid (bank / bKash reference), Cancel (note). Four-eyes and host locks are explained.
