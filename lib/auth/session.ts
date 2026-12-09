import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverEnv } from "@/config/env";
import { ROLE_HOME } from "@/config/roles";
import { LOGIN_PATH, REFRESH_PATH, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/config/session";
import { isApiError } from "@/lib/api/errors";
import { getCurrentUser } from "@/lib/api/user";
import type { Role, SessionUser } from "@/types/auth";

/** The signed-in user for this request, or `null`. Deduplicated per request. */
export const getSessionUser = getCurrentUser;

/**
 * Server-side gate for a role area. The backend still authorises every request;
 * this only keeps people out of screens they cannot use.
 */
export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect((await cookies()).has(SESSION_COOKIE) ? REFRESH_PATH : `${LOGIN_PATH}?reason=expired`);
  if (user.role !== role) redirect(ROLE_HOME[user.role]);
  return user;
}

export async function startSession(token: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: serverEnv.secureCookies,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Runs a data load; if the backend rejects the session, tries a refresh before asking the user to sign in. */
export async function withSession<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (isApiError(error) && error.code === "unauthorized") redirect(REFRESH_PATH);
    throw error;
  }
}
