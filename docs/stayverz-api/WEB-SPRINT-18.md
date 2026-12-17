# Web Sprint 18 — redesigned Users, Staff & roles and Listings pages

On API Sprint 62 (`GET /v1/admin/users/overview`, `GET /v1/admin/listings/overview`, `role=provider|cohost`).

## Users (`/admin/users`)

The sidebar's **Users** and **Verification** both open this page (it used to send people on to Hosts).
`features/admin/components/people-directory.tsx`.

- Header: **Add co-host** and **Add user** open the same forms as "Add new" (Add user starts with Host chosen on
  the Hosts tab, Service provider on the Service providers tab). Only with `users.create`.
- Tiles: Members (new in the last 30 days, against the 30 before), Hosts (service providers among them), Guests
  (members verified), ID checks waiting, Suspended. Each opens its tab.
- Tabs (`?show=`): All · Hosts · Guests · Service providers · Co-hosts · ID check waiting, with counts. Then status
  tabs, search and sort. Staff are not listed here (they are under Staff & roles).
- Table: person, type chips (Host / Guest / Service provider / Co-host · number of listings), ID check, status,
  listings, bookings, earned (host) or spent (guest), joined, actions.
- On the Hosts and ID-check tabs, staff with `users.verify` can confirm or refuse several checks at once.
- Older links still work: `?role=host|guest`, `?verification=pending`. `/admin/hosts` and `/admin/guests` still
  open; their "Create host / guest" buttons now open the Add user form.

## Staff & roles (`/admin/admins`)

- Header: Role templates, Staff activity, **Custom access** (the older form: a new staff account with exactly
  chosen permissions) and **Invite staff** (the "Add new" form: an existing member with an allowed work email
  gets a role).
- Tiles and tabs (`?show=`): Staff, Active, Two-step sign-in off (amber when anyone has it off), Disabled.
- Table: member, role and template, access, two-step sign-in, last active, status, Edit access / Disable.

## Listings (`/admin/listings`)

- Header: **Add property** (choose the host, then the basics; opens the new draft) — with the live API, for
  `listings.moderate`. With sample data the older "Create on behalf" page stays.
- Tiles: All listings (started this week), Waiting for review (how many for more than 48 hours), Live, Hidden,
  Suspended (rejected count). Each opens its status tab; the status tabs show counts.
- Cards / table view, search and bulk actions are unchanged.

## Files

- `features/admin/components/people-directory.tsx` (new), `app/[lang]/admin/users/page.tsx`
- `app/[lang]/admin/admins/page.tsx`, `app/[lang]/admin/listings/page.tsx`
- `features/admin/components/add-new.tsx` (`AddFormButton`), `admin-accounts.tsx` (label/variant),
  `user-list.tsx`
- `services/stayverz/people.ts` (new), `services/stayverz/users.ts` (roles provider / co-host, account type),
  `types/admin.ts`
- `config/admin-navigation.ts` (Verification → `/admin/users?show=verification`)
- `messages/en.json`, `messages/bn.json`: `admin.people.*`, `admin.staffPage.*`, `admin.listingsPage.*`
  (4025 texts)
