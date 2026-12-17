/*
 * File: config/permission-map.ts — turns Stayverz API permission codes into the admin console's permissions.
 *
 * Why: the console was designed with its own permission names (config/admin-permissions.ts, e.g. finance.view),
 * while the Stayverz API decides access with its role permissions (prisma/seed.ts in stayverz-api, e.g.
 * payments.read). GET /v1/me returns the signed-in staff member's API codes; this table says which console
 * permissions each one opens, so the menu and the pages show exactly what the API will allow.
 *
 * What it does: a console permission is granted when the person holds ANY of the API codes listed for it.
 * "*" (super admin) grants everything. The API still checks every request: this only shapes the screens.
 *
 * When the API gains a permission, add it here; a console permission with no API code stays hidden.
 */
import { ADMIN_PERMISSIONS, type AdminPermission } from "@/config/admin-permissions";

/** Console permission → the API permission codes that grant it (any one is enough). */
export const PERMISSION_MAP: Record<AdminPermission, readonly string[]> = {
  "dashboard.view": ["dashboard.view"],

  // people
  "users.view": ["users.read"],
  "users.create": ["users.write"],
  "users.manage": ["users.write", "users.suspend"],
  "users.verify": ["verifications.review"],
  "users.documents": ["verifications.review"],
  "users.password_reset": ["users.write"],
  "users.two_factor_reset": ["users.write"],

  // listings and bookings
  "listings.view": ["listings.review", "catalog.manage"],
  "listings.create": ["catalog.manage"],
  "listings.manage": ["catalog.manage"],
  "listings.moderate": ["listings.review"],
  "reservations.view": ["bookings.read"],
  "reservations.create": ["bookings.manage"],
  "reservations.manage": ["bookings.manage"],

  // money — finance.view matches what GET /v1/admin/dashboard needs for its money section
  "finance.view": ["payments.read", "ledger.read", "payouts.read"],
  "finance.manage": ["payouts.initiate", "payouts.recommend", "payouts.approve", "payouts.pay", "refunds.approve", "payments.reconcile"],
  "finance.commission": ["settings.write"],
  "finance.export": ["reports.read"],
  "approvals.view": ["approvals.act", "approvals.configure"],
  "approvals.act": ["approvals.act"],
  "approvals.configure": ["approvals.configure"],
  "resolution.manage": ["disputes.manage", "damage.approve"],
  "referrals.manage": ["referrals.manage"],
  "providers.manage": ["catalog.manage"],
  "reports.view": ["reports.read"],
  "reports.export": ["reports.read"],

  // promotions
  "coupons.manage": ["discounts.manage"],
  "coupons.delete": ["discounts.manage"],
  "promos.view": ["content.manage"],
  "promos.manage": ["content.manage"],
  "promos.publish": ["content.manage"],
  "promos.placements": ["content.manage"],

  // website content
  "blog.view": ["content.manage"],
  "blog.create": ["content.manage"],
  "blog.manage": ["content.manage"],
  "blog.publish": ["content.manage"],
  "blog.unpublish": ["content.manage"],
  "blog.restore": ["content.manage"],
  "blog.delete": ["content.manage"],
  "pages.view": ["content.manage", "help.pages"],
  "pages.create": ["content.manage"],
  "pages.edit": ["content.manage"],
  "pages.publish": ["content.manage"],
  "pages.unpublish": ["content.manage"],
  "pages.restore": ["content.manage"],
  "pages.delete": ["content.manage"],
  "media.manage": ["content.manage"],
  "branding.view": ["settings.read"],
  "branding.edit": ["settings.write"],
  "branding.upload": ["settings.write"],
  "branding.publish": ["settings.write"],
  "branding.rollback": ["settings.write"],

  // support
  "support.view": ["inbox.reply", "chat.monitor"],
  "support.manage": ["inbox.reply", "chat.moderate"],
  // web Sprint 9: reading a guest–host chat on the API needs chat.monitor (the API logs every look with a reason)
  "chat.private": ["chat.intercept", "chat.monitor"],

  // platform
  "settings.view": ["settings.read"],
  "settings.manage": ["settings.write"],
  "settings.critical": ["settings.write"],
  // web Sprint 11: the Languages page (Settings → Languages)
  "languages.manage": ["languages.manage"],
  // web Sprint 13: the AI assistants page (/admin/ai)
  "ai.manage": ["ai.manage"],
  // web Sprint 19 (API Sprint 63): API integration, super admins only
  "integrations.manage": ["integrations.manage"],
  "admins.manage": ["roles.write"],
  "audit.view": ["audit.read"],
};

/**
 * The console permissions for a list of API permission codes (from GET /v1/me). "*" → all of them.
 * Result is in the console's own order, so it is stable between requests.
 */
export function consolePermissions(apiCodes: readonly string[]): AdminPermission[] {
  if (apiCodes.includes("*")) return [...ADMIN_PERMISSIONS];
  const held = new Set(apiCodes);
  return ADMIN_PERMISSIONS.filter((permission) => PERMISSION_MAP[permission].some((code) => held.has(code)));
}
