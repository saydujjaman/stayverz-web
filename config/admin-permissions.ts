/**
 * Admin console permissions. The frontend uses them to show or hide screens
 * and actions; the backend must enforce the same permissions on every admin
 * endpoint (docs/ADMIN_API_CONTRACT.md). Hiding a button is not security.
 */
export const ADMIN_PERMISSIONS = [
  "dashboard.view",
  "users.view",
  "users.create",
  "users.manage",
  "users.verify",
  "users.documents",
  "users.password_reset",
  "users.two_factor_reset",
  "listings.view",
  "listings.create",
  "listings.manage",
  "listings.moderate",
  "reservations.view",
  "reservations.create",
  "reservations.manage",
  "finance.view",
  "finance.manage",
  "finance.commission",
  "finance.export",
  "approvals.view",
  "approvals.act",
  "approvals.configure",
  "resolution.manage",
  "referrals.manage",
  "providers.manage",
  "reports.view",
  "reports.export",
  "coupons.manage",
  "coupons.delete",
  "blog.view",
  "blog.create",
  "blog.manage",
  "blog.publish",
  "blog.unpublish",
  "blog.restore",
  "blog.delete",
  "pages.view",
  "pages.create",
  "pages.edit",
  "pages.publish",
  "pages.unpublish",
  "pages.restore",
  "pages.delete",
  "media.manage",
  "promos.view",
  "promos.manage",
  "promos.publish",
  "promos.placements",
  "branding.view",
  "branding.edit",
  "branding.upload",
  "branding.publish",
  "branding.rollback",
  "support.view",
  "support.manage",
  "chat.private",
  "settings.view",
  "settings.manage",
  "settings.critical",
  // web Sprint 11: languages and their texts (API languages.manage; content managers have it)
  "languages.manage",
  // web Sprint 13: the AI assistants page (API ai.manage): intents, FAQs, documents, examples, try
  "ai.manage",
  // web Sprint 19: API integration — keys, tests and logs of payment, SMS, AI, maps and ID companies (API
  // integrations.manage; super admins only)
  "integrations.manage",
  "admins.manage",
  "audit.view",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

/** Only a Super Admin can hold these; they cannot be granted to an Admin. */
export const SUPER_ADMIN_ONLY: readonly AdminPermission[] = ["settings.critical", "admins.manage", "approvals.configure", "users.two_factor_reset", "promos.placements", "integrations.manage"];

/**
 * Grantable to an Admin, but left out of a new Admin's defaults: core brand
 * identity changes are Super Admin work unless a Super Admin delegates them.
 */
export const SUPER_ADMIN_BY_DEFAULT: readonly AdminPermission[] = ["branding.edit", "branding.upload", "branding.publish", "branding.rollback"];

/** What a new Admin account gets unless a Super Admin changes it. */
export const DEFAULT_ADMIN_PERMISSIONS: readonly AdminPermission[] = ADMIN_PERMISSIONS.filter(
  (permission) => !SUPER_ADMIN_ONLY.includes(permission) && !SUPER_ADMIN_BY_DEFAULT.includes(permission),
);

/** Actions that need a written reason and are always written to the audit log as sensitive. */
export const SENSITIVE_PERMISSIONS: readonly AdminPermission[] = [
  "users.documents",
  "users.password_reset",
  "finance.manage",
  "finance.commission",
  "finance.export",
  "approvals.view",
  "approvals.act",
  "approvals.configure",
  "resolution.manage",
  "referrals.manage",
  "providers.manage",
  "reports.view",
  "reports.export",
  "chat.private",
  "settings.critical",
  "admins.manage",
  "integrations.manage",
  "users.two_factor_reset",
  "promos.placements",
  "branding.publish",
  "branding.rollback",
];

export function isAdminPermission(value: unknown): value is AdminPermission {
  return typeof value === "string" && ADMIN_PERMISSIONS.some((permission) => permission === value);
}

/** Template permissions plus individual grants, minus individual removals. */
export function effectivePermissions(base: readonly AdminPermission[], overrides: { granted: readonly AdminPermission[]; revoked: readonly AdminPermission[] }): AdminPermission[] {
  const next = new Set(base);
  for (const permission of overrides.granted) next.add(permission);
  for (const permission of overrides.revoked) next.delete(permission);
  return ADMIN_PERMISSIONS.filter((permission) => next.has(permission) && !SUPER_ADMIN_ONLY.includes(permission));
}

export function hasPermission(permissions: readonly AdminPermission[], permission: AdminPermission): boolean {
  return permissions.includes(permission);
}

/**
 * What kind of action each permission allows, shown in the permission editor
 * so a Super Admin can grant view, edit, delete, approve and export separately
 * for each module (ADM-14).
 */
export type PermissionAction = "view" | "create" | "edit" | "delete" | "approve" | "export" | "sensitive";

export const PERMISSION_ACTION: Record<AdminPermission, PermissionAction> = {
  "dashboard.view": "view",
  "users.view": "view",
  "users.create": "create",
  "users.manage": "edit",
  "users.verify": "approve",
  "users.documents": "sensitive",
  "users.password_reset": "sensitive",
  "users.two_factor_reset": "sensitive",
  "listings.view": "view",
  "listings.create": "create",
  "listings.manage": "edit",
  "listings.moderate": "approve",
  "reservations.view": "view",
  "reservations.create": "create",
  "reservations.manage": "edit",
  "finance.view": "view",
  "finance.manage": "edit",
  "finance.commission": "sensitive",
  "finance.export": "export",
  "approvals.view": "view",
  "approvals.act": "approve",
  "approvals.configure": "sensitive",
  "resolution.manage": "approve",
  "referrals.manage": "edit",
  "providers.manage": "approve",
  "reports.view": "view",
  "reports.export": "export",
  "coupons.manage": "edit",
  "coupons.delete": "delete",
  "blog.view": "view",
  "blog.create": "create",
  "blog.manage": "edit",
  "blog.publish": "approve",
  "blog.unpublish": "approve",
  "blog.restore": "edit",
  "blog.delete": "delete",
  "pages.view": "view",
  "pages.create": "create",
  "pages.edit": "edit",
  "pages.publish": "approve",
  "pages.unpublish": "approve",
  "pages.restore": "edit",
  "pages.delete": "delete",
  "media.manage": "edit",
  "promos.view": "view",
  "promos.manage": "edit",
  "promos.publish": "approve",
  "promos.placements": "sensitive",
  "branding.view": "view",
  "branding.edit": "edit",
  "branding.upload": "edit",
  "branding.publish": "sensitive",
  "branding.rollback": "sensitive",
  "support.view": "view",
  "support.manage": "edit",
  "chat.private": "sensitive",
  "settings.view": "view",
  "settings.manage": "edit",
  "settings.critical": "sensitive",
  "languages.manage": "edit",
  "ai.manage": "edit",
  "integrations.manage": "sensitive",
  "admins.manage": "sensitive",
  "audit.view": "view",
};

/**
 * Permissions added after accounts already existed. When an older saved
 * account holds the key permission, it also gets the new ones, so splitting a
 * permission never takes away something an admin could already do.
 */
export const SPLIT_PERMISSIONS: Partial<Record<AdminPermission, AdminPermission[]>> = {
  "users.manage": ["users.create"],
  "listings.manage": ["listings.create"],
  "reservations.manage": ["reservations.create"],
  "finance.view": ["finance.export"],
  "reports.view": ["reports.export"],
  "blog.manage": ["blog.publish", "blog.delete", "blog.view", "blog.create", "blog.restore", "media.manage"],
  "blog.publish": ["blog.unpublish"],
  "coupons.manage": ["coupons.delete", "promos.view", "promos.manage", "promos.publish"],
  "settings.view": ["branding.view"],
};

export function withSplitPermissions(permissions: readonly AdminPermission[]): AdminPermission[] {
  const next = new Set(permissions);
  for (const permission of permissions) for (const added of SPLIT_PERMISSIONS[permission] ?? []) next.add(added);
  return [...next];
}

/** Permission groups for the Super Admin's permission editor. */
export const PERMISSION_GROUPS: { id: "users" | "listings" | "finance" | "operations" | "content" | "website" | "marketing" | "branding" | "platform"; permissions: AdminPermission[] }[] = [
  { id: "users", permissions: ["users.view", "users.create", "users.manage", "users.verify", "users.documents", "users.password_reset", "users.two_factor_reset"] },
  { id: "listings", permissions: ["listings.view", "listings.create", "listings.manage", "listings.moderate", "reservations.view", "reservations.create", "reservations.manage"] },
  { id: "finance", permissions: ["finance.view", "finance.manage", "finance.export", "finance.commission", "coupons.manage", "coupons.delete"] },
  { id: "operations", permissions: ["approvals.view", "approvals.act", "approvals.configure", "resolution.manage", "referrals.manage", "providers.manage", "reports.view", "reports.export"] },
  { id: "content", permissions: ["blog.view", "blog.create", "blog.manage", "blog.publish", "blog.unpublish", "blog.restore", "blog.delete", "support.view", "support.manage", "chat.private"] },
  { id: "website", permissions: ["pages.view", "pages.create", "pages.edit", "pages.publish", "pages.unpublish", "pages.restore", "pages.delete", "media.manage"] },
  { id: "marketing", permissions: ["promos.view", "promos.manage", "promos.publish", "promos.placements"] },
  { id: "branding", permissions: ["branding.view", "branding.edit", "branding.upload", "branding.publish", "branding.rollback"] },
  { id: "platform", permissions: ["dashboard.view", "settings.view", "settings.manage", "settings.critical", "languages.manage", "ai.manage", "integrations.manage", "admins.manage", "audit.view"] },
];
