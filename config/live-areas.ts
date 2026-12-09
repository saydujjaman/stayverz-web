/*
 * File: config/live-areas.ts — which parts of the web app already use the real Stayverz API.
 *
 * Why: the app was built against sample data. It is moved to the Stayverz API one area per sprint. With
 * STAYVERZ_API_MODE=api, an area listed here as true talks to the API; every other area keeps using the
 * sample data (mocks/) and the console shows a "sample data" badge so nobody mistakes it for real figures.
 * With STAYVERZ_API_MODE=mock everything is sample data, as before.
 *
 * Web Sprint 1: sign-in (with two-step), the signed-in person and their permissions, the admin dashboard,
 * and help on every page with guided tours.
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
  // not yet: users, listings, reservations, finance, approvals, content, promos, branding, support, settings …
} as const;

export type LiveArea = keyof typeof LIVE_AREAS;
