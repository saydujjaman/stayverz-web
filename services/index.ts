import "server-only";

import { serverEnv } from "@/config/env";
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

/** Host data services for the configured data source. Server-side only. */
export function hostServices(): HostServices {
  return serverEnv.dataSource === "mock" ? mockHostServices : httpHostServices;
}

/** Public SEO data for the configured data source. */
export function seoService(): SeoService {
  return serverEnv.dataSource === "mock" ? mockSeoService : httpSeoService;
}

/** Admin console data for the configured data source. Server-side only. */
export function adminService(): AdminService {
  return serverEnv.dataSource === "mock" ? mockAdminService : httpAdminService;
}

/** Admin operations (approvals, resolution centre, referrals, providers, reports). Server-side only. */
export function adminOpsService(): AdminOpsService {
  return serverEnv.dataSource === "mock" ? mockAdminOpsService : httpAdminOpsService;
}

/** Public blog data (published articles only). */
export function publicBlogService(): PublicBlogService {
  return serverEnv.dataSource === "mock" ? mockPublicBlogService : httpPublicBlogService;
}

/** Content management: website pages, revisions, media (Package 2). Server-side only. */
export function cmsService(): CmsService {
  return serverEnv.dataSource === "mock" ? mockCmsService : httpCmsService;
}

/** Public website pages (published languages only). */
export function publicContentService(): PublicContentService {
  return serverEnv.dataSource === "mock" ? mockPublicContentService : httpPublicContentService;
}

/** Platform config and dictionaries for the configured data source. */
export function platformService(): PlatformService {
  return serverEnv.dataSource === "mock" ? mockPlatformService : httpPlatformService;
}

/** Saved user preferences: the backend when real sign-in is on, otherwise none (cookie only). */
export function preferenceService(): PreferenceService {
  return serverEnv.authMode === "api" ? httpPreferenceService : mockPreferenceService;
}

export function authService(): AuthService {
  switch (serverEnv.authMode) {
    case "mock":
      return mockAuthService;
    case "api":
      return httpAuthService;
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
  return serverEnv.dataSource === "mock" ? mockPromoService : httpPromoService;
}

export function publicPromoService(): PublicPromoService {
  return serverEnv.dataSource === "mock" ? mockPublicPromoService : httpPublicPromoService;
}

export function brandingService(): BrandingService {
  return serverEnv.dataSource === "mock" ? mockBrandingService : httpBrandingService;
}

export function publicBrandingService(): PublicBrandingService {
  return serverEnv.dataSource === "mock" ? mockPublicBrandingService : httpPublicBrandingService;
}
