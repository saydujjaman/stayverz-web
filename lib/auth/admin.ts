import "server-only";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { hasPermission, type AdminPermission } from "@/config/admin-permissions";
import { ROLE_HOME } from "@/config/roles";
import { LOGIN_PATH, REFRESH_COOKIE, REFRESH_PATH, SESSION_COOKIE } from "@/config/session";
import { adminApi, adminOpsApi } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";
import { getSessionUser } from "@/lib/auth/session";
import type { AdminProfile, AuditActor, MutationContext, TwoFactorStatus } from "@/types/admin";
import type { SessionUser } from "@/types/auth";

/** Where staff confirm their authenticator code (outside the console, so it never loops). */
export const TWO_FACTOR_PATH = "/admin-verify";

/**
 * Staff access for the admin console (Admin and Super Admin share it). This
 * only decides what the UI shows; the backend authorises every admin request
 * with the same permissions.
 */
export const requireStaff = cache(async (): Promise<AdminProfile> => {
  const { user, status } = await staffSession();
  // ADM-14: with 2FA required, nothing in the console opens until this session passed the code check.
  if (status.required && !status.verified) redirect(TWO_FACTOR_PATH);
  return adminApi().me(user);
});

/** The signed-in staff member and their two-step state, without the 2FA gate (for the verify page). */
export const staffSession = cache(async (): Promise<{ user: SessionUser; sessionKey: string; status: TwoFactorStatus }> => {
  const user = await getSessionUser();
  const jar = await cookies();
  if (!user) redirect(jar.has(SESSION_COOKIE) || jar.has(REFRESH_COOKIE) ? REFRESH_PATH : `${LOGIN_PATH}?reason=expired`);
  if (user.role !== "admin" && user.role !== "super_admin") redirect(ROLE_HOME[user.role]);
  await connection(); // the 2FA state depends on the clock (verified-session expiry, lockouts)
  const sessionKey = createHash("sha256").update(jar.get(SESSION_COOKIE)?.value ?? "").digest("hex").slice(0, 32);
  return { user, sessionKey, status: await adminApi().twoFactor.status(user, sessionKey) };
});

/** For pages: the profile when allowed, else null (the page shows "no access"). */
export async function staffWith(permission: AdminPermission): Promise<{ staff: AdminProfile; allowed: boolean }> {
  const staff = await requireStaff();
  const allowed = hasPermission(staff.permissions, permission);
  // TC-ADM-06: a refused attempt is logged (the backend logs its own refusals).
  if (!allowed) await adminOpsApi().recordDenied(actorOf(staff), permission, `page:${permission}`);
  return { staff, allowed };
}

/** For server actions: throws `forbidden` without the permission. */
export async function requirePermission(permission: AdminPermission): Promise<AdminProfile> {
  const staff = await requireStaff();
  if (!hasPermission(staff.permissions, permission)) {
    await adminOpsApi().recordDenied(actorOf(staff), permission, `action:${permission}`);
    throw new ApiError("forbidden", "", 403);
  }
  return staff;
}

export function actorOf(staff: AdminProfile): AuditActor {
  return { id: staff.id, name: staff.name, role: staff.role };
}

export function contextFor(staff: AdminProfile, reason: string): MutationContext {
  return { actor: actorOf(staff), reason: reason.trim().slice(0, 500) };
}
