/*
 * File: config/live-areas.ts — which parts of the web app already use the real Stayverz API.
 *
 * Why: the app was built against sample data. It is moved to the Stayverz API one area per sprint. With
 * STAYVERZ_API_MODE=api, an area listed here as true talks to the API; every other area keeps using the
 * sample data (mocks/) and the console shows a "sample data" badge so nobody mistakes it for real figures.
 * With STAYVERZ_API_MODE=mock everything is sample data, as before.
 *
 * Web Sprint 1: sign-in (with two-step), the signed-in person and their permissions, the admin dashboard,
 * and help on every page with guided tours. Web Sprint 2: the Users area. Web Sprint 3: Listings.
 */
export const LIVE_AREAS = {
  /** Sign-in, sign-out, session renewal, the signed-in person (GET /v1/me). */
  auth: true,
  /** The staff member's profile, permissions and two-step sign-in (GET /v1/me, /v1/me/mfa…). */
  adminAccess: true,
  /** The admin dashboard figures and queues (GET /v1/admin/dashboard). */
  adminDashboard: true,
  /** Help on every page and guided tours (GET /v1/help/pages/:key, /v1/help/tours). */
  help: true,
  /**
   * Web Sprint 2: hosts and guests lists, a member's profile and identity check, and the staff actions on them
   * (GET/POST/PATCH /v1/admin/users…, /v1/admin/verifications…). Screens of other areas that pick a person
   * (new booking, gift cards …) keep their sample people until their own area moves.
   */
  users: true,
  /**
   * Web Sprint 3: listings list and review queue, a listing's page, approve / send back / reject / suspend /
   * reinstate, hide or show, and the host's calendar (GET/POST/PUT /v1/admin/listings…). Creating or editing a
   * listing for a host is not on the API yet and is hidden.
   */
  listings: true,
  // not yet: reservations, finance, approvals, content, promos, branding, support, settings …
} as const;

export type LiveArea = keyof typeof LIVE_AREAS;
