import "server-only";

/*
 * File: services/index.ts — picks the data source for each area of the web app.
 *
 * Why: STAYVERZ_API_MODE switches between sample data ("mock") and the Stayverz API ("api"). The app is moved
 * to the Stayverz API area by area (config/live-areas.ts). In "api" mode:
 *   - live areas use services/stayverz/* (the real API);
 *   - other areas keep the sample data during development, so every screen still opens, and the console shows
 *     a "some screens use sample data" badge; a production build never serves sample data, so there they use
 *     the older HTTP adapters (services/http/*), which are replaced area by area.
 */
import { serverEnv } from "@/config/env";
import { LIVE_AREAS } from "@/config/live-areas";
import { stayverzAdminLive, stayverzOpsLive } from "./stayverz/admin";
import { stayverzAuthService } from "./stayverz/auth";
import { stayverzUsers } from "./stayverz/users";
import { stayverzListings } from "./stayverz/listings";
import { stayverzReservations } from "./stayverz/bookings";
import type { AuthService, HostServices, PlatformService, PreferenceService, SeoService } from "./contracts";
import type { AdminService, PublicBlogService } from "./admin-contract";
import { disabledAuthService } from "./disabled-auth";
import type { AdminOpsService } from "./admin-ops-contract";
import { httpAdminService, httpPublicBlogService } from "./http/admin";
import { httpAdminOpsService } from "./http/admin-ops";
import { mockAdminOpsService } from "./mock/admin-ops";
import { mockAdminService, mockPublicBlogService } from "./mock/admin";
import type { CmsService, PublicContentService } from "./cms-contract";
import { httpCmsService, httpPublicContentService } from "./http/cms";
import { mockCmsService, mockPublicContentService } from "./mock/cms";
import type { PromoService, PublicPromoService } from "./promo-contract";
import { httpPromoService, httpPublicPromoService } from "./http/promo";
import { mockPromoService, mockPublicPromoService } from "./mock/promo";
import type { BrandingService, PublicBrandingService } from "./branding-contract";
import { httpBrandingService, httpPublicBrandingService } from "./http/branding";
import { mockBrandingService, mockPublicBrandingService } from "./mock/branding";
import { httpAuthService, httpHostServices, httpSeoService } from "./http";
import { httpPlatformService } from "./http/platform";
import { httpPreferenceService } from "./http/preferences";
import { DEMO_ACCOUNTS } from "@/mocks/auth/demo-accounts";
import type { Role } from "@/types/auth";
import { mockAuthService } from "./mock/auth";
import { mockPlatformService } from "./mock/platform";
import { mockPreferenceService } from "./mock/preferences";
import { mockHostServices, mockSeoService } from "./mock";

/**
 * Mode-selected implementations behind lib/api (STAYVERZ_API_MODE). UI code
 * does not import this module: it calls the typed functions in lib/api.
 */

/**
 * True when an area that is NOT live yet should use sample data: always in "mock" mode, and in "api" mode
 * outside production (hybrid development). False → the older HTTP adapter.
 */
function sampleData(): boolean {
  return serverEnv.dataSource === "mock" || !serverEnv.isProduction;
}

/** True when the area talks to the Stayverz API (api mode, and the area is listed as live). */
export function isLive(area: keyof typeof LIVE_AREAS): boolean {
  return serverEnv.dataSource === "api" && LIVE_AREAS[area];
}

/** True when some screens still show sample data (the console's badge). */
export function usesSampleData(): boolean {
  return serverEnv.dataSource === "mock" || !serverEnv.isProduction;
}

/** Host data services for the configured data source. Server-side only. */
export function hostServices(): HostServices {
  return sampleData() ? mockHostServices : httpHostServices;
}

/** Public SEO data for the configured data source. */
export function seoService(): SeoService {
  return sampleData() ? mockSeoService : httpSeoService;
}

/** Admin console data for the configured data source. Server-side only. */
export function adminService(): AdminService {
  const base = sampleData() ? mockAdminService : httpAdminService;
  if (!isLive("adminAccess")) return base;
  // live: who is signed in, permissions, two-step sign-in and (when listed) the dashboard; the rest as before
  return {
    ...base,
    me: stayverzAdminLive.me,
    overview: isLive("adminDashboard") ? stayverzAdminLive.overview : base.overview,
    twoFactor: { ...base.twoFactor, ...stayverzAdminLive.twoFactor },
  };
}

/**
 * The Users area (hosts, guests, a member's profile and identity check). Live on its own: other sample-data
 * areas keep using adminService().users, so their sample people still match their sample bookings.
 */
export function adminUsersService(): AdminService["users"] {
  return isLive("users") ? stayverzUsers : adminService().users;
}

/** The Listings area (list, review queue, moderation, calendar): live on its own, like Users. */
export function adminListingsService(): AdminService["listings"] {
  return isLive("listings") ? stayverzListings : adminService().listings;
}

/** The Reservations area (bookings list and booking page): live on its own, like Users and Listings (web Sprint 5). */
export function adminReservationsService(): AdminService["reservations"] {
  return isLive("reservations") ? stayverzReservations : adminService().reservations;
}

/** Admin operations (approvals, resolution centre, referrals, providers, reports). Server-side only. */
export function adminOpsService(): AdminOpsService {
  const base = sampleData() ? mockAdminOpsService : httpAdminOpsService;
  return isLive("adminDashboard") ? { ...base, overview: stayverzOpsLive.overview } : base;
}

/** Public blog data (published articles only). */
export function publicBlogService(): PublicBlogService {
  return sampleData() ? mockPublicBlogService : httpPublicBlogService;
}

/** Content management: website pages, revisions, media (Package 2). Server-side only. */
export function cmsService(): CmsService {
  return sampleData() ? mockCmsService : httpCmsService;
}

/** Public website pages (published languages only). */
export function publicContentService(): PublicContentService {
  return sampleData() ? mockPublicContentService : httpPublicContentService;
}

/** Platform config and dictionaries for the configured data source. */
export function platformService(): PlatformService {
  return sampleData() ? mockPlatformService : httpPlatformService;
}

/** Saved user preferences: not on the Stayverz API yet (comes with Account settings), so the cookie only. */
export function preferenceService(): PreferenceService {
  return serverEnv.authMode === "api" && !sampleData() ? httpPreferenceService : mockPreferenceService;
}

export function authService(): AuthService {
  switch (serverEnv.authMode) {
    case "mock":
      return mockAuthService;
    case "api":
      // the Stayverz API (live area "auth"); the older adapter is kept only for reference
      return LIVE_AREAS.auth ? stayverzAuthService : httpAuthService;
    case "disabled":
      return disabledAuthService;
  }
}

/** The order the login page's demo account selector lists the roles in. */
const DEMO_ACCOUNT_ORDER: readonly Role[] = ["admin", "super_admin", "host", "co_host", "guest"];

/** Demo sign-ins to list on the login page; empty unless the mock auth adapter is on. */
export function demoAccounts(): { role: Role; email: string }[] {
  if (serverEnv.authMode !== "mock") return [];
  return DEMO_ACCOUNT_ORDER.map((role) => ({ role, email: DEMO_ACCOUNTS[role].email }));
}

/** The demo accounts' shared password, for the login page; null unless mock sign-in is on outside production. */
export function demoPassword(): string | null {
  if (serverEnv.authMode !== "mock" || serverEnv.isProduction) return null;
  return serverEnv.demoPassword;
}

export function promoService(): PromoService {
  return sampleData() ? mockPromoService : httpPromoService;
}

export function publicPromoService(): PublicPromoService {
  return sampleData() ? mockPublicPromoService : httpPublicPromoService;
}

export function brandingService(): BrandingService {
  return sampleData() ? mockBrandingService : httpBrandingService;
}

export function publicBrandingService(): PublicBrandingService {
  return sampleData() ? mockPublicBrandingService : httpPublicBrandingService;
}
