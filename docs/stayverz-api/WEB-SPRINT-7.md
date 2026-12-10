# Web Sprint 7 — Settings on the Stayverz API

`config/live-areas.ts` now lists `settings: true` (API Sprint 51). Needs `settings.view` (API: settings.read);
changes need `settings.manage` (API: settings.write); security settings need a super admin.

- **Settings list** (`/admin/settings`): every platform setting by group (Bookings, Payments and fees, Host payouts,
  Security …), searchable, with a "Changed by staff" tab. Each shows the value in effect in people's units — taka,
  percent, hours / days, Yes / No, day names — the default when staff changed it, and how many categories, hosts or
  listings have their own value. **Edit** and **Back to default** right in the list.
- **One setting** (`/admin/settings/payout~min_amount_paisa` — "~" stands for the dots of the key): the value in
  effect, default, who changed it and when, where it can be set; **own values** for a category, host or listing (add
  with the ID from that page's address, change, remove); and the **history** of every change.
- Values are typed as people read them and converted for the API (percent → basis points, taka → paisa); the form
  checks the same limits as the API.
- **Finance → Commission rates** links to the billing, booking and payout settings.
- Languages and translations keep their sample-data screen until their own sprint.
