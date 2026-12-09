# Implementation status

Source of truth: `design_asset/HANDOFF · Host journey · Desktop (for developers).svg` (the final handoff). Mobile has no frames; it is adapted from the desktop handoff using the mobile structure in the `.fig` read-me.

## Built

| Handoff | Route | Notes |
|---|---|---|
| Header (all pages) | `app/host/layout.tsx` | Top bar, bell drop-down (02.3), Assistant panel (09.1, 380 px push; bottom sheet on mobile), profile photo → Account. Below 900 px: compact top bar and tabs Today · Reservations · Calendar · Inbox · Menu. |
| 02.1 Today | `/host/dashboard` | Compared with frame at 1440. 02.2 "Nothing today" is the same screen with backend-supplied sections. |
| 03.1 Calendar | `/host/calendar` | One listing, one month, weeks start on Sunday. Click or drag nights → 03.2. Booked nights open the booking; imported nights are read-only. Keyboard: arrows, Shift+arrows, Enter. |
| 03.2 Edit nights | `/host/calendar/nights` | Saves to the calendar service. |
| 03.3 Sync other sites | `/host/calendar/sync` | Connect opens the paste-link dialog (10.1 style). |
| 04.1–04.8 Listings | `/host/listings`, `/host/listings/[id]`, `/photos`, `/pricing`, `/rules`, `/rooms`, `/host/listings/deals`, `/deals/new` | |
| 05.1–05.11 Reservations | `/host/reservations` (tabs), `/host/reservations/[id]`, `/decline`, `/cancel`, `/date-change`, `/no-show`, `/damage`, `/review`, `/report` | |
| 06.1–06.3 Messages | `/host/messages` (inbox + chat; list → chat on mobile), `/host/messages/auto-reply`, `/host/messages/quote` | |
| 07.1–07.4 Earnings | `/host/earnings`, `/payout-methods/new`, `/tax`, `/performance` | Top-nav Earnings opens 07.1. |
| 08.1–08.7 Account | `/host/account` (also the mobile Menu), `/reviews`, `/notifications`, `/team`, `/profile`, `/invite`, `/security` | |
| 10.1 States | toast, dialog / bottom sheet, banners, skeleton | |
| Mobile notifications | `/host/notifications` | The bell opens this page below 900 px. |

## Checks

- `npx tsc --noEmit`, `npm run lint`, `npm run build`: pass.
- Visual comparison at 1440 against handoff frames: Today, Calendar, Edit nights, Listings, Pricing, Booking request, Messages.
- All 39 host routes render at 360 px without horizontal overflow; a subset was also checked at 430, 768, 1024 and 1920.

## Known gaps and decisions

- Edits that the handoff sends to onboarding steps (D03–D08: type, rooms, amenities, title, draft "Continue") stay on the listing; onboarding is out of scope.
- "Switch to travelling" has no target in the handoff; it is shown but does not navigate.
- Bangla font: not loaded. Figma text styles say Noto Sans Bengali, the read-me says Hind Siliguri; waiting for the client's choice.
- Weekend pricing comes from the API (`weekendWeekdays`); sample data uses Thursday and Friday.
- The mock "today" is Fri 18 Dec 2026 to match the handoff copy; the handoff calendar frame shows 17 Dec as not yet past.
- `/login` is a development sign-in screen (not in the handoff) kept so mock auth works; production sign-in belongs to the backend.
- Sample photos (rooms, people) are development-only; see `docs/sample-assets.md`.
