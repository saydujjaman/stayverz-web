# Web Sprint 17 — the redesigned sidebar and top bar (Figma, Dec 2026)

On API Sprint 61 (`GET /v1/admin/dashboard/nav`).

## Sidebar

The design's groups and order (`config/admin-navigation.ts`):

| Group | Items |
|---|---|
| (top) | Dashboard, Reports |
| Operations | Users, **Verification** (count), **Listings** (count), Bookings ▾ (Reservations, Calendar, Book for a guest), Categories & fields ▾ (Categories, Listing fields), Services, Partners |
| Support & resolution | **Messages** ▾ (count; Support cases, Live chat, Conversations, Moderation), **StayCare** (count) |
| Money | Finance & invoices ▾ (Overview, Transactions, Payouts, Refunds), **Approvals** (count), Discounts & campaigns, Deals, Gift cards, Referrals |
| Platform | Settings, Staff & roles ▾ (Staff, Activity, My sign-in & security), Content ▾ (Website content, Blog, Media library, Promo banners), Website & SEO, AI assistants, Audit log |

- Counts: identity checks waiting, listings to review, open support cases, claims to decide, approvals waiting;
  each only with its permission; nothing shows at 0; "99+" above 99. On the icon rail a dot shows instead.
- Items with ▾ open and close; an item opens by itself when one of its pages is open.
- Verification is the users list filtered to pending checks (`/admin/users?verification=pending`); only one of
  Users and Verification is highlighted at a time.
- Items and sub-pages the person may not open are hidden, as before.
- Not listed yet (no console page): Notifications, RunSys, API integration.

## Top bar

- Search on the left with **⌘K** (Ctrl K on Windows) from anywhere; "/" still works.
- **All systems normal** (green), **Some systems are slow** (amber) or **System problem** (red); hovering shows
  each check: database (with its answer time), cache, background jobs, messages waiting to be sent.
- The signed-in person's initials on the right (opens My sign-in & security).

Counts and status come from one call per page (`services/stayverz/nav.ts`); if it fails, the console still opens,
without counts or status.

Files: `config/admin-navigation.ts`, `components/admin/admin-nav.tsx`, `components/admin/admin-shell.tsx`,
`components/admin/global-search.tsx`, `services/stayverz/nav.ts`, `messages/en.json`, `messages/bn.json`
(`admin.nav.*`, `admin.systemStatus.*`, `admin.search.placeholder`).
