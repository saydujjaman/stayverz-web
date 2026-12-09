# Figma source analysis

Sources:
- **Source 1:** `Stayverz — Product UI.fig` (local Figma file, exported 2026-12-05 06:53 UTC). The binary canvas was decoded directly, so the values below come from the file itself, not from rendered images.
- **Source 2:** `design_asset/final_host_ui.zip` (identical, file for file, to the earlier "Stayverz — Product UI.zip"). It holds 2 SVG exports: `F · Host account settings` and `SHORT · Host journey · 5 steps (proposal, originals not touched)`.

Neither source was modified.

## Key finding

The `.fig` file contains the **complete Host Dashboard**, desktop and mobile, as a developer handoff. Its read-me (`11 · Host · Desktop / HANDOFF · Host journey · Desktop (for developers) / 00 · Read me first`, "HANDOFF · v1 · 29 Nov 2026") says:

> "This section is the final design for developers. Build from these frames only. Older rows (Row A, Row B, 01D, 01E) are history. Every click on these frames is linked in prototype mode. Each frame has a note under it."

The two SVGs in the ZIP are **not** that handoff. One is a short-onboarding *proposal*; the other is the "F · Host account settings" section. Calendar, Reservations, the Listings list, Messages and every mobile screen exist only in the `.fig`.

## 1. Pages and frames in the .fig

28 pages and about 239,500 nodes. Pages that matter for the host:

| Page | What it holds |
|---|---|
| 00 · Cover | Page list and screen counts |
| 01 · Design System | Logo (Mark, Icon, Lockup, Stayverz), app icon, brand icons, logo lockup options |
| 02 · Components | A Text styles · B Colours · C Spacing and radius · D Buttons · E Inputs · F Selection controls · G Tabs, badges and chips · H Feedback and overlays · I Icons (77) · App kit |
| 03 · Handoff | A How to read this file · B Layout and breakpoints · C Colour and type tokens · D Components · E Main flows · F States, formats and copy rules · G Assets |
| **11 · Host · Desktop** | HANDOFF (final), SHORT (proposal), F · Host account settings, "B · After" (earlier versions V1, V2, V3 and "My Style"), Archive |
| **21 · Host · Mobile** | HANDOFF · Mobile web (final, 390 px), SHORT mobile proposal, "For Afzal bhai", B · After |
| 41 · Host · App | Native app (393×852): handoff, short journey, B · After |
| Others | Guest, Admin and Provider (desktop, mobile, app), email/SMS, Photo Booth, explorations, user journeys |

### HANDOFF · Host journey · Desktop (1440 px), final per its read-me
- **00** Read me first
- **01 Onboarding:** D00–D14 (16 frames), plus popups and toasts
- **02 Today:** 02.1 Today, 02.2 Nothing today, 02.3 Bell open
- **03 Calendar:** 03.1 Calendar (month, one listing), 03.2 Edit nights, 03.3 Sync other sites
- **04 Listings:** 04.1 Listings, 04.2 Edit · Overview, 04.3 Photos, 04.4 Pricing, 04.5 Rules and check-in, 04.6 Rooms (hotel/resort), 04.7 Deals, 04.8 Create a deal
- **05 Reservations:** 05.1 Upcoming, 05.2 Past, 05.3 Details, 05.4 Booking request, 05.5 Decline, 05.6 Cancel (host), 05.7 Date change, 05.8 No-show, 05.9 Damage claim, 05.10 Review a guest, 05.11 Report a guest
- **06 Messages:** 06.1 Messages, 06.2 Assistant auto-reply, 06.3 Send a quotation
- **07 Earnings:** 07.1 Earnings, 07.2 Add payout method, 07.3 Tax and statements, 07.4 Performance
- **08 Account:** 08.1 Account, 08.2 Reviews · Respond, 08.3 Notifications, 08.4 Co-hosts and team, 08.5 Host profile, 08.6 Invite a host, 08.7 Login and security
- **09 Assistant panel:** 09.1 Today · Assistant open, 09.2 How the panel works
- **10 States and feedback:** toast, dialog, empty, loading, error
- Every screen has a dev note: purpose, where you come from, where each click goes, and the rules.

### HANDOFF · Host journey · Mobile web (390 px)
The same numbering: M02.1–M02.3 Today and Notifications, **M03.1–M03.3 Calendar**, M04.1–M04.8 Listings, M05.1–M05.11 Reservations, M06.1–M06.3 Inbox, M07.1–M07.4 Earnings, M08.1–M08.7 Menu and account, M09 Assistant bottom sheet, M10 States (confirm sheet, toast, others).

Other host sections (`B · After`, V2/V3, "Current version (My Style)") hold earlier iterations, including a Multi-calendar V2 and a Year view. Per the read-me they are history, not to build.

## 1b. Status of every host section (final vs draft)

| Section (page 11 / 21) | Status, per the file's own labels | Use |
|---|---|---|
| HANDOFF · Host journey · Desktop (for developers) | **FINAL**: "This section is the final design for developers. Build from these frames only." (v1, 29 Nov 2026) | Primary desktop source |
| HANDOFF · Host journey · Mobile web (for developers) | **FINAL**: "the final mobile web design for developers. Same content and rules as the desktop handoff." | Primary mobile source (390 px) |
| F · Host account settings (also in the ZIP) | No final/draft label. Caption: "Same layout as the guest account… New pages are marked in the caption." It marks Personal info, Privacy, Language and region, and Who can book as "(new)". | Supplementary; it overlaps handoff 07 and 08 (see conflicts) |
| SHORT · Host journey · 5 steps (also in the ZIP) | **PROPOSAL**: "From 8 steps to 5… The original handoff is not touched." | Not final. Onboarding is out of scope anyway |
| B · After (new Stayverz design): V2, V3, "Current version (My Style)", 00–07 rows | Earlier iterations. The handoff read-me says "Older rows… are history". The generic "How to read this file" says V2 sections are current, but the host handoff supersedes this for the host. | Do not build |
| Archive · Not used | History | Do not build |
| 41 · Host · App (native) | Separate native app | Out of scope |

Host screens to build (all FINAL, desktop and mobile):

| # | Desktop | Mobile |
|---|---|---|
| Nav | Top bar: logo, Today · Reservations · Calendar · Listings · Messages · Earnings, Assistant button, Switch to travelling, bell, profile photo | Top bar (logo or back plus page name, Assistant, bell) and bottom tab bar: Today · Reservations · Calendar · Inbox · Menu |
| 02 | 02.1 Today, 02.2 Nothing today, 02.3 Bell open | M02.1, M02.2, M02.3 Notifications page |
| 03 | 03.1 Calendar, 03.2 Edit nights, 03.3 Sync other sites | M03.1–M03.3 |
| 04 | 04.1 Listings, 04.2–04.6 Edit listing (Overview, Photos, Pricing, Rules and check-in, Rooms), 04.7 Deals, 04.8 Create a deal | M04.1–M04.8 |
| 05 | 05.1 Upcoming, 05.2 Past, 05.3 Details, 05.4 Request, 05.5 Decline, 05.6 Cancel, 05.7 Date change, 05.8 No-show, 05.9 Damage claim, 05.10 Review guest, 05.11 Report guest | M05.1–M05.11 |
| 06 | 06.1 Messages, 06.2 Assistant auto-reply, 06.3 Quotation | M06.1 Inbox, M06.1b Chat, M06.2, M06.3 |
| 07 | 07.1 Earnings, 07.2 Add payout method, 07.3 Tax and statements, 07.4 Performance | M07.1–M07.4 |
| 08 | 08.1 Account, 08.2 Reviews · Respond, 08.3 Notifications, 08.4 Co-hosts and team, 08.5 Host profile, 08.6 Invite a host, 08.7 Login and security | M08.1 Menu, M08.2–M08.7 |
| 09 | 09.1 Assistant panel open (380 px right), 09.2 How it works | M09.1 bottom sheet (90% height), M09.2 |
| 10 | 10.1 States and feedback (toast, dialog, empty, loading, error) | M10.1 Confirm sheet, M10.2 Toast, M10.3 Other states |

Total: 50 desktop frames and 51 mobile frames, each with a dev note giving clicks and rules.

## 2. Font family and weights

- **English: Inter.** Weights used: Regular, Medium, Semi Bold, Bold. Extra Bold, Black and Medium Italic appear rarely, outside the host handoff text styles.
- **Bangla: Hind Siliguri** (Regular, Medium, SemiBold) per the host read-me, and **Noto Sans Bengali** (Regular, SemiBold, Bold) in the text styles. This is a conflict, see section 8.
- Montserrat ExtraBold appears once (logo exploration).
- **Font files:** a `.fig` never embeds fonts, and none are in the ZIP. Inter, Hind Siliguri and Noto Sans Bengali are all open-source (SIL OFL) Google Fonts, so they can be loaded with `next/font` without substituting anything.

## 3. Typography (Figma text styles)

| Style | Font | Size | Line height | Letter spacing |
|---|---|---|---|---|
| Hero | Inter Bold | 44 | 1.10 | −3% |
| Display | Inter Bold | 32 | 1.15 | −3% |
| Heading 2 | Inter Semi Bold | 24 | 1.25 | −2% |
| Heading 3 | Inter Semi Bold | 18 | 1.35 | −1% |
| Body | Inter Regular | 15 | 1.55 | 0 |
| Body strong | Inter Semi Bold | 15 | 1.55 | 0 |
| Small | Inter Regular | 13 | 1.50 | 0 |
| Small strong | Inter Semi Bold | 13 | 1.50 | 0 |
| Caption | Inter Medium | 12 | 1.40 | 0 |
| Label | Inter Semi Bold | 11 | 1.30 | +8% |
| Button | Inter Semi Bold | 15 | 1.00 | 0 |
| Button small | Inter Semi Bold | 14 | 1.00 | 0 |
| Price | Inter Semi Bold | 18 | 1.30 | −1% |
| Bangla / Body | Noto Sans Bengali Regular | 15 | 1.70 | 0 |
| Bangla / Heading | Noto Sans Bengali SemiBold | 24 | 1.40 | 0 |

Many frames also use local sizes outside the styles, for example 14 px Medium with 21 px line height, 13 px with 19.5 px, and 12 px Semi Bold with 18 px. These will be read per screen.

## 4. Colour palette and tokens (Figma variables)

| Variable | Value |
|---|---|
| brand/orange-50 | #FDEEE8 |
| brand/orange-600 | #EC5A24 |
| brand/orange-700 (= action/primary) | #CC4A17 |
| brand/orange-800 (= action/primary-hover) | #A8380F |
| accent/teal-50 | #E7F4F3 |
| accent/teal-600 | #0E7C79 |
| accent/teal-700 | #0A5F5D |
| ink/900 | #171717 |
| ink/700 | #33383B |
| ink/500 | #6B7177 (and #5C6268 in a second set, see conflicts) |
| ink/300 | #A6ABB0 |
| line/200 | #E6E8EA |
| surface/50 | #F6F7F8 |
| surface/placeholder | #D9DCE0 |
| base/white | #FFFFFF |
| support/success-50 / 600 / 700 | #E8F5EE / #2E9E6B / #217A52 |
| support/star-amber | #F5A623 |
| status/warn-50 / 600 | #FDF3E1 / #A8620A |
| status/danger-50 / 600 | #FBEBEB / #C93A3A |

- **Spacing:** 4, 8, 12, 16, 24, 32, 48, 64.
- **Radius:** 8, 12, 16, 24, pill 999.
- **Layout (03 · Handoff > B):**
  - Desktop frame 1440, content max 1318 with 16 px side padding, header 82 px sticky, tablet layout below 1100 px.
  - Mobile web frame 390, 16 px gutter, mobile layout below 900 px, fixed bottom tab bar 64 px.
- **Host read-me:** page 1440, content 900, Assistant panel 380 px on the right, radius 8 / 10 / 12, one primary button per screen.

## 5. Components and variants (02 · Components)

- **Buttons:** Style (Primary, Outline, Ghost, Dark, Danger) × State (Default, Hover, Pressed, Focus, Disabled, Loading) × Size (Medium, Small).
- **Inputs:** Default, Hover, Focus, Filled, Error, Disabled.
- **Selection controls:** checkbox, radio and toggle.
- **Tabs, badges and chips:** Selected/Default, with and without count.
- **Feedback and overlays:** toast, dialog, sheet.
- **Tab bars:** Active = Home, Bookings, Calendar, Chat, Account, My places, Offerings, Saved.
- **Icons:** 77 named icons (Icon / bell, calendar, wallet and so on), plus Light/Dark modes.
- **01 · Design System:** Logo / Mark, Icon, Lockup, Stayverz, plus ListingCard.

## 6. Screens available in the ZIP (Source 2)

- `F · Host account settings`: 9 tabs and about 40 modal states.
- `SHORT · Host journey · 5 steps (proposal)`: short onboarding, plus "C · Where the moved items live now" (07.2, 07.3, 04.4, 04.5, 04.2) and "D · After each click".

## 7. Screens missing from both sources

- None of the core host screens are missing. Calendar, Reservations, the Listings list, Messages, Earnings, Account, the Assistant panel, states and all mobile versions are in the `.fig` handoff.
- **Tablet (390–1100 px) has no frames.** Only the rule "tablet layout below 1100 px (3 columns)" and "mobile below 900 px" are given.
- The read-me points to a **clickable HTML prototype in `ui-prototype/`** as "the source of truth for exact CSS values". It is not in either source.

## 8. Conflicts and unavailable information

1. **Which design is final (decided 2026-12-05).** The `.fig` developer handoff is the primary source. The ZIP SVGs are supplementary.
2. **Earnings (reported, behaviour unchanged).** The final handoff clearly defines nav Earnings as its own page: dev note 07.1 says "You get here from: Earnings in the nav", and 08.1 Account > Payout methods also links to 07.1. The existing decision is that nav Earnings opens Account settings > Hisab khata (from F, which has no final label). Kept as decided until you choose otherwise.
3. **Account.** The handoff has 08.1 Account (a hub with 7 sub-screens). F has Account settings with 9 tabs. The two overlap: notifications, login and security, co-hosts, payouts.
4. **Saturday pricing (unconfirmed, no rule implemented).** The handoff business rule is "Weekend in Bangladesh = Thursday and Friday nights", and its sample listing is "BDT 6,500 (Thu–Fri BDT 7,500)". By implication Saturday would be a weeknight, but it is never stated. The SHORT proposal's pricing label says "Sun to Wed", which leaves Saturday out.
5. **Bangla font (documented, unresolved).** Figma text styles "Bangla / Body" (Noto Sans Bengali Regular 15/1.7) and "Bangla / Heading" (Noto Sans Bengali SemiBold 24/1.4). The host handoff read-me "Tokens" line says "Inter for English, Hind Siliguri for Bangla". Actual usage in the file: Hind Siliguri 55 text nodes (Medium 31, Regular 22, SemiBold 2), Noto Sans Bengali 44 (Regular 27, Bold 16, SemiBold 1). Needs the client's choice. No Bangla font will be added until then.
6. **ink/500.** It has two values in two variable sets: #6B7177 (used 24k times) and #5C6268 (637 times).
7. **Header and content width.** The generic layout page says header 82 px and content 1318. The host read-me says content 900, and the SVG measures a 72 px top bar. These may describe guest vs host pages, to confirm per frame.
8. **Radius scale.** The layout page lists 8/12/16/24. The host read-me lists 8/10/12, and buttons measure 10.
9. **Mobile navigation vs desktop.** On mobile, Listings, Earnings and Account live in Menu, and "Messages" is called "Inbox". This is consistent with the handoff, noted so it isn't mistaken for a mismatch.

## What still needs a step from you

- **Export the two handoff sections as images or SVG**, since rendering a `.fig` directly isn't possible here: `11 · Host · Desktop > HANDOFF · Host journey · Desktop (for developers)` (sections 02–10) and `21 · Host · Mobile > HANDOFF · Host journey · Mobile web (for developers)` (sections 02–10). PNG at 1x per frame is enough, and SVG also works.
- Or, if you have it, the `ui-prototype/` HTML prototype.
- Figma Dev Mode is not needed for fonts, styles or variables. Those are all extracted above.

## Implementation plan (awaiting approval)

Nothing is coded until this plan is approved and the handoff frames are exported.

0. **Exports needed first:** in Figma, select `11 · Host · Desktop > HANDOFF · Host journey · Desktop (for developers)` sections 02–10, and `21 · Host · Mobile > HANDOFF · Host journey · Mobile web (for developers)` sections 02–10. Export each frame as PNG 1x (or SVG) into `design_asset/handoff/desktop/` and `design_asset/handoff/mobile/`. Dev-note frames are optional, since their text is already extracted.
1. **Tokens and type:** set colours, spacing, radius and the 13 text styles from the Figma variables and styles. Load Inter (400/500/600/700) with `next/font`. Bangla font waits for the client.
2. **Layout:** desktop top bar (exact per frame) with the 900 px content column and 380 px Assistant panel. Mobile top bar and bottom tab bar (Today · Reservations · Calendar · Inbox · Menu) below 900 px. Tablet (900–1100 px) uses the desktop layout narrowed, since there are no tablet frames; anything beyond that will be asked first. This replaces the earlier invented sidebar, bottom bar, More sheet and menus, after checking references.
3. **Shared components from 02 · Components:** buttons (5 styles × states × 2 sizes), inputs, selection controls, tabs/badges/chips, toast, dialog, sheet, icons (the 77 Figma icons as SVG, replacing lucide where they differ), empty/loading/error (10.1).
4. **Screens in handoff order**, each desktop then mobile, compared against its export, with tsc and lint after each: 02 Today, 03 Calendar (month grid for one listing, Saturday-first, click or drag to open Edit nights, Sync sheet, imported bookings grey and read-only), 04 Listings, 05 Reservations, 06 Messages, 07 Earnings (see conflict 2), 08 Account, 09 Assistant panel and bottom sheet (UI only, mock replies), 10 States.
5. **Data:** mock services behind the existing service interfaces, using the handoff's sample data (Nusrat Jahan, Sea-view flat Kolatoli, Hill house Himchori, "today" = Fri 18 Dec 2026 for fixtures). No Saturday pricing rule. Every action goes through services with the dev-note rules (for example, the Assistant never sends money or date changes by itself).
6. **QA:** visual comparison per frame at 1440 and 390, a responsive check at 320–1920, then tsc, lint and build. Update `docs/implementation-status.md`.

Open decisions for you: conflict 2 (Earnings), 3 (Account vs F settings), 4 (Saturday), 5 (Bangla font).

## Update: decisions and exported assets (2026-12-05)

- **Earnings:** the top-nav Earnings opens the handoff's own Earnings page (07.1). Account follows the handoff's 08 screens. The 9-tab "F · Host account settings" is not built as its own page; it is a supplementary reference only.
- **Pricing categories:** no weekday rule is hardcoded. Each listing's `weekendWeekdays` and each night's `priceCategory` come from the API. Mock data uses Thursday and Friday, as the handoff's sample listing shows. Calendar weeks start on Sunday, as in handoff frame 03.1 (decided 2026-12-05); a display convention only.
- **Fonts:** Inter (400, 500, 600, 700) is loaded with `next/font/google` into the single `--font-brand` variable. No Bangla font is loaded yet. The family is decided per screen from the final frames' actual Bangla text, once those frames are exported. No font files are included in any ZIP; both candidates (Hind Siliguri, Noto Sans Bengali) are OFL Google Fonts.
- **Extracted ZIPs** (`design_asset/_extracted/`, originals untouched):
  - `Design system.zip`: logo, app icon, brand icons, design-system overview boards.
  - `components.zip`: A–I component boards (text styles, colours, spacing and radius, buttons, inputs, selection controls, tabs/badges/chips, feedback and overlays, icons) and the app kit.
  - `handoff.zip`: only the "03 · Handoff" documentation page (A–G). It does **not** contain the host screen frames (sections 02–10, desktop and mobile).
  - `final_host_ui.zip`: the F settings and SHORT proposal frames.
- **Still needed:** exports of `11 · Host · Desktop > HANDOFF · Host journey · Desktop (for developers)` and `21 · Host · Mobile > HANDOFF · Host journey · Mobile web (for developers)`, sections 02–10.
