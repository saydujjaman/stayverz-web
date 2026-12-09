# Promo banners — analytics (Package 3)

## Events

The public site sends two event types to the Next.js relay `POST /promo/events` (same origin), which forwards them to `POST /public/promos/events`:

| Type | When |
|---|---|
| `impression` | The banner has been at least 50% visible for 1 second (IntersectionObserver). Once per banner per page view. |
| `click` | The banner link is activated. Sent immediately with `navigator.sendBeacon` so navigation does not lose it. |

Events are batched (flush after 3 s, at 20 events, and on `pagehide`). Each carries `bannerId`, `placement`, `sessionId`, `device` (by viewport width), `locale`. The relay validates every field, drops malformed events, caps a batch at 20 and a body at 16 KB, rejects other origins (403), and stamps `at` with server time. It always answers 204 so tracking never shows an error to visitors.

## De-duplication

- Key: `type | sessionId | bannerId | placement | floor(epoch_seconds / 1800)`.
- A repeated key within the same 30-minute bucket is accepted but not counted (`INSERT … ON CONFLICT DO NOTHING`).
- `sessionId` is a random UUID kept in `sessionStorage` (per tab, cleared when the tab closes).
- The mock implements exactly this (`services/mock/promo.ts` → `track`).

Bots: the backend should drop events from known crawler user agents and rate-limit per IP (suggested 120 events/min). Neither IP nor user agent is stored with the event.

## Aggregation and queries

- Accepted events increment `promo_daily_stats (date, banner_id, placement_key)`; the date is the Asia/Dhaka calendar day.
- `GET /admin/promos/analytics?from&to[&placement][&campaign][&bannerId]` reads only the aggregate table and returns totals, breakdowns by banner, placement and campaign, and a zero-filled daily series.
- `ctr = clicks / impressions` (0 when there are no impressions).
- The banner editor shows the last 30 days for that banner; the Analytics tab shows any range with placement and campaign filters.

## Privacy

No cookies, no user id, no IP address and no personal data are collected or stored. The session id cannot identify a person and expires with the tab. This keeps the public slot cacheable and avoids a consent requirement for this feature; confirm with the privacy policy owner (PROMO_BANNER_OPEN_QUESTIONS.md).

## Mock data

`mocks/promo/seed.ts` generates 30 days of deterministic counts for the live banners so the charts have data. Real events sent while browsing the public pages in mock mode are added on top.
