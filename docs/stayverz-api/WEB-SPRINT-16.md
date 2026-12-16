# Web Sprint 16 — "Add to Stayverz" (Figma, Dec 2026)

The dashboard's **Add new** opens **Add to Stayverz**: 15 things staff can create, in four groups (People; Stays and
bookings; Money and support; Growth and website). On API Sprint 60.

Clicking an item:
- **without its permission**: a red note says "You don't have permission to add a …"; nothing opens
  (permissions per item: `config/add-new.ts`; the API checks again on save)
- **User**: full name, mobile number (they sign in with a code sent to it), optional email, account type (guest,
  host, service provider = a host who lists services), "send the invite now by SMS and email". Opens the new user.
- **Co-host**: choose the host (search), the co-host's mobile or email (an existing Stayverz member), which of the
  host's listings, and what they can do (calendar and prices, guest messages, bookings, listing details, earnings).
  Added straight away; co-hosts never get payout details.
- **Staff member**: work email of an existing account (only `@stayverz.com` by default: setting
  `staff.email_domains`) and a role; they must set up two-step sign-in before they can open anything.
- **Property**: choose the host (verified hosts show a check; an unverified host can get a draft only; "Add new
  host" opens Add user with Host chosen), then type, name, city, area and description. Saves a draft owned by
  the host and opens it; photos and prices come next.
- **Booking, Block dates, Support case, Campaign, Coupon, Partner, Page or banner, Report, Listing**: open their
  existing pages. **Invoice** and **Settlement file**: "coming in a later update".

People added by staff sign in with a code (API `POST /v1/auth/code`, `/v1/auth/code/verify`); the guest and host
apps will use it when they are built.

Files: `services/stayverz/add-new.ts`, `features/admin/add-new-actions.ts`, `features/admin/components/add-new.tsx`,
`config/add-new.ts`, `features/admin/components/live-dashboard.tsx`, `app/[lang]/admin/dashboard/page.tsx`,
`messages/en.json`, `messages/bn.json` (`admin.addNew.*`).
