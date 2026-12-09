# Web Sprint 3 — Listings on the Stayverz API

The Listings area now uses the Stayverz API (API Sprint 47). `config/live-areas.ts` lists `listings: true`.

## What is live

| Screen | With real data | API |
|---|---|---|
| Listings (`/admin/listings`) | cards and table, status tabs (in review, approved, hidden, rejected, suspended, draft), search by title/city/area, sort, bulk approve / reject / suspend | `GET /v1/admin/listings` |
| Listing page (`/admin/listings/:id`) | all photos, details, prices, description and amenities (read-only), the note sent to the host, what is still missing | `GET /v1/admin/listings/:id` |
| Moderation | approve, send back for changes, reject, suspend, reinstate | `/approve`, `/request-changes`, `/reject`, `/suspend`, `/unsuspend` |
| Hide / show | unlist and list again | `/unlist`, `/relist` |
| Calendar on the listing page | see booked and blocked nights, block or open nights for the host (bookings never change) | `GET/PUT /v1/admin/listings/:id/calendar` |
| Member page → Listings tab | a host's real listings | `GET /v1/admin/listings?hostId=` |

## Differences from the sample data

- A rejected listing is fixed and sent again by the host: there is no "approve" on it.
- Reinstating a suspended listing brings it back hidden; the host (or staff with "List") shows it again.

## Kept back (moves later)

Creating or editing a listing for the host, the separate Calendar page, booking for a guest from a listing, the
listing's reservations and activity panels.
