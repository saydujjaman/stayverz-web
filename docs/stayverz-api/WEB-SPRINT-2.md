# Web Sprint 2 — Users area on the Stayverz API

Hosts, guests, a member's profile and identity check (KYC), and the staff actions on them now use the Stayverz
API (API Sprint 46). `config/live-areas.ts` lists `users: true`.

## What is live

| Screen | What works with real data | API |
|---|---|---|
| Hosts, Guests (`/admin/hosts`, `/admin/guests`) | search, status and identity-check filters, sort (newest, name, listings, bookings, earnings, spent), counts on the cards | `GET /v1/admin/users` |
| Member page (`/admin/users/:id`) | Overview, Personal (with the private staff note), Identity check tab | `GET /v1/admin/users/:id` |
| Identity check | view the NID number and pictures (every view is recorded), accept, refuse with a reason, bulk accept/refuse on Hosts | `/v1/admin/verifications/:id`, `/approve`, `/reject` |
| Actions | suspend / reactivate, edit name, phone, city and address, send password help | `/suspend`, `/reactivate`, `PATCH`, `/password-reset` |
| New host / guest (`/admin/users/new`) | opens the account; the person sets a password with "Forgot password" | `POST /v1/admin/users` |

## What the words mean with the API

- **Host** = has at least one listing. A host account opened by staff shows under Guests until it has a listing.
- **Invited** = sign-up not finished; **Blocked** = a closed account. "Block" and "Suspend" are the same on the API,
  so only Suspend shows.
- **Bookings** = paid stays; **Earnings** = host earnings after commission; **Spent** = guest payments. Money comes
  in paisa and is shown in taka.

## Kept back on purpose (their areas move later)

Listings, reservations, calendar, earnings history, payments, referral, wallet, co-hosts and activity tabs; the
"Book for guest" button; "Unverify"; profile photos. They are hidden while users are live, so a real member is
never shown next to sample bookings. Other sample-data screens that pick a person (new booking, gift cards …) keep
their sample people until their own area moves.
