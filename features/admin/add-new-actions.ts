"use server";

/*
 * File: features/admin/add-new-actions.ts — server actions for "Add to Stayverz" (web Sprint 16).
 *
 * Why: the "Add new" dialog (features/admin/components/add-new.tsx) opens four forms: Add user, Add co-host, Invite
 * staff and Add property (choose a host, then the basics). Each action checks the staff member's console
 * permission, validates the input and calls the Stayverz API (services/stayverz/add-new.ts); the API checks again
 * and writes the audit log. A missing permission comes back as a clear message, never as a silent failure.
 *
 * Actions → console permission → API:
 *   addUserAction            users.create        POST /v1/admin/users
 *   addCohostAction          users.create        POST /v1/admin/cohosts
 *   inviteStaffAction        admins.manage       POST /v1/admin/staff/invite
 *   addPropertyAction        listings.moderate   POST /v1/admin/listings/for-host
 *   searchHostsAction        users.view          GET  /v1/admin/users?role=host
 *   hostListingsAction       users.create        GET  /v1/admin/listings?hostId=
 *   staffRolesAction         admins.manage       GET  /v1/admin/roles
 */
import type { AdminPermission } from "@/config/admin-permissions";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import { addCohost, addProperty, addUser, hostListings, inviteStaff, searchHosts, staffRoles, type AccountType, type CohostPermissions, type HostOption } from "@/services/stayverz/add-new";

/** Runs `work` for staff with the permission; errors (including "no permission") become the message shown. */
async function guarded<T>(permission: AdminPermission, work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    await requirePermission(permission);
    return { ok: true, data: await work() };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

/** A field error with the standard "check this" message. */
async function bad<T>(field: string, key: Parameters<Awaited<ReturnType<typeof getRequestI18n>>["t"]>[0] = "admin.validation.badRequest"): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  const message = t(key);
  return { ok: false, message, fieldErrors: { [field]: message } };
}

const ID = /^[0-9a-f-]{36}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Bangladeshi mobile: 01XXXXXXXXX, +8801XXXXXXXXX or 8801XXXXXXXXX (spaces and dashes allowed). */
const MOBILE = /^(\+?88)?01[3-9]\d{8}$/;
const clean = (v: string | undefined) => (v ?? "").replace(/[\s-]/g, "");

export async function addUserAction(input: { displayName: string; phone: string; email: string; accountType: string; sendInvite: boolean }): Promise<ActionResult<{ id: string }>> {
  const name = input.displayName.trim();
  const phone = clean(input.phone);
  const email = input.email.trim();
  if (name.length < 2 || name.length > 120) return bad("displayName");
  // the design asks for a mobile number; email is optional
  if (!MOBILE.test(phone)) return bad("phone", "admin.addNew.badMobile");
  if (email && !EMAIL.test(email)) return bad("email");
  const accountType: AccountType = input.accountType === "host" || input.accountType === "service_provider" ? input.accountType : "guest";
  return guarded("users.create", () => addUser({ displayName: name, phone, email: email || undefined, accountType, sendInvite: input.sendInvite }));
}

export async function addCohostAction(input: { hostId: string; identifier: string; listingIds: string[]; permissions: CohostPermissions }): Promise<ActionResult<{ cohostName: string }>> {
  if (!ID.test(input.hostId)) return bad("hostId");
  const identifier = input.identifier.trim();
  if (!(EMAIL.test(identifier) || MOBILE.test(clean(identifier)))) return bad("identifier", "admin.addNew.badContact");
  const listingIds = input.listingIds.filter((id) => ID.test(id));
  if (!listingIds.length) return bad("listingIds", "admin.addNew.pickListing");
  const p = input.permissions;
  const permissions: CohostPermissions = { canManageCalendar: !!p.canManageCalendar, canMessage: !!p.canMessage, canManageBookings: !!p.canManageBookings, canEditListing: !!p.canEditListing, canViewEarnings: !!p.canViewEarnings };
  return guarded("users.create", () => addCohost({ hostId: input.hostId, identifier: EMAIL.test(identifier) ? identifier : clean(identifier), listingIds, permissions }));
}

export async function inviteStaffAction(input: { email: string; roleCode: string }): Promise<ActionResult<{ displayName: string }>> {
  const email = input.email.trim();
  if (!EMAIL.test(email)) return bad("email");
  if (!/^[a-z0-9_]{2,40}$/.test(input.roleCode)) return bad("roleCode");
  return guarded("admins.manage", () => inviteStaff({ email, roleCode: input.roleCode }));
}

export async function addPropertyAction(input: { hostId: string; kind: string; title: string; city: string; area: string; description: string }): Promise<ActionResult<{ id: string; hostVerified: boolean }>> {
  if (!ID.test(input.hostId)) return bad("hostId");
  const kind = input.kind === "service" || input.kind === "experience" ? input.kind : "home";
  const title = input.title.trim();
  if (title.length < 3 || title.length > 120) return bad("title");
  return guarded("listings.moderate", () =>
    addProperty({ hostId: input.hostId, kind, title, city: input.city.trim().slice(0, 80) || undefined, area: input.area.trim().slice(0, 80) || undefined, description: input.description.trim().slice(0, 5000) || undefined }),
  );
}

export async function searchHostsAction(q: string): Promise<ActionResult<{ items: HostOption[]; total: number }>> {
  return guarded("users.view", () => searchHosts(String(q ?? "").slice(0, 100)));
}

export async function hostListingsAction(hostId: string): Promise<ActionResult<{ id: string; title: string; kind: string; status: string }[]>> {
  if (!ID.test(hostId)) return bad("hostId");
  // co-hosts are never added to hotel room types
  return guarded("users.create", async () => (await hostListings(hostId)).filter((l) => l.kind !== "unit"));
}

export async function staffRolesAction(): Promise<ActionResult<{ code: string; name: string }[]>> {
  return guarded("admins.manage", staffRoles);
}
