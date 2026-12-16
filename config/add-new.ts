/*
 * File: config/add-new.ts — which console permission each "Add to Stayverz" item needs (web Sprint 16).
 *
 * Why: the "Add new" dialog shows every item, but only opens the ones the signed-in staff member may use; the
 * others say "You don't have permission". The page works out the allowed items on the server from the person's
 * permissions with this map (features/admin/components/add-new.tsx shows them). The API checks again on save.
 */
import type { AdminPermission } from "@/config/admin-permissions";
import type { AddItemKey } from "@/features/admin/components/add-new";

export const ADD_PERMISSIONS: Record<AddItemKey, AdminPermission> = {
  user: "users.create",
  cohost: "users.create",
  staff: "admins.manage",
  property: "listings.moderate",
  listing: "listings.view",
  booking: "reservations.create",
  block: "listings.manage",
  support: "support.manage",
  invoice: "finance.manage",
  settlement: "finance.manage",
  campaign: "promos.manage",
  coupon: "coupons.manage",
  partner: "providers.manage",
  page: "pages.create",
  report: "reports.view",
};

/** Which items this person may use, from their permissions. */
export function addAllowed(can: (permission: AdminPermission) => boolean): Record<AddItemKey, boolean> {
  return Object.fromEntries(Object.entries(ADD_PERMISSIONS).map(([key, permission]) => [key, can(permission)])) as Record<AddItemKey, boolean>;
}
