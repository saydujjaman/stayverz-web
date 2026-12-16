# Web Sprint 15 — the redesigned dashboard (Figma, Dec 2026)

With the dashboard live (`adminDashboard` in `config/live-areas.ts`), `/admin/dashboard` now follows the new
design, on API Sprint 59 (`GET /v1/admin/dashboard?period=…`). With sample data the old dashboard stays.

| Design part | What it shows |
|---|---|
| Header | "Last 30 days · 9 Nov – 8 Dec 2026 · All of Bangladesh"; period switch 7 / 30 / 90 days and Custom (two dates); **Export** (CSV of everything on the page); **Add new** (the shortcuts this person may use: book for a guest, new coupon, write an article …) |
| Six cards | Gross booking value, bookings, commission revenue, active listings, new users, cancellations; each with the change against the period just before (cancellations in percentage points, red when up) |
| Gross booking value | 12 months in ৳ lakh, this month highlighted with stripes (still filling), change against last month, this year so far, monthly average, best month |
| Needs your attention | the queues for this person's role, oldest first, with a detail line: oldest identity check waiting, bookings on hold over 24 h, payout money waiting, claims over ৳10,000, support cases past SLA, and the rest |
| Recent bookings | six newest: guest and code, listing, dates, amount, readable status ("On hold · ID check", "Awaiting payment", "Cancelled · guest") |
| Bookings by type | stays (homes, units) and services (services, experiences) among bookings made in the period |
| Who cancelled | guest, host, Stayverz (policy override) and "206 of 3,214 bookings cancelled · 6.4%" |

Money uses the Bangladeshi way: crore above ৳1 crore, lakh above ৳1 lakh. Every part the person may not see is
left out. The period is in the address (`?period=7d`, `?period=custom&from=2026-11-01&to=2026-11-30`), so a view
can be bookmarked or shared with a colleague.

Not in this sprint (design differences still open): the new sidebar order and sections (Operations, Support &
resolution, Money, Platform) with counts, the top bar (search with ⌘K, "All systems normal", notifications) and the
signed-in person at the bottom of the sidebar.

Files: `services/stayverz/dashboard.ts`, `features/admin/components/live-dashboard.tsx`,
`features/admin/components/dashboard-export.tsx`, `app/[lang]/admin/dashboard/page.tsx`,
`messages/en.json`, `messages/bn.json` (`admin.dash.*`).
