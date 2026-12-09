import "server-only";

/*
 * File: lib/auth/session.ts — the signed-in session on the web server: who is signed in, starting and ending
 * the session, and gates for role areas.
 *
 * Why: pages and actions should not touch cookies directly. The access token (15 minutes) and refresh token
 * live in HttpOnly cookies (lib/auth/session-cookies.ts); proxy.ts renews the access token before a page
 * renders, and REFRESH_PATH does it for a page that found the token rejected mid-request.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverEnv } from "@/config/env";
import { ROLE_HOME } from "@/config/roles";
import { DEVICE_COOKIE, LOGIN_PATH, REFRESH_COOKIE, REFRESH_PATH, SESSION_COOKIE, TWO_STEP_COOKIE } from "@/config/session";
import { isApiError } from "@/lib/api/errors";
import { getCurrentUser } from "@/lib/api/user";
import type { AuthSession, Credentials, Role, SessionUser } from "@/types/auth";
import { SESSION_COOKIE_NAMES, sessionCookies } from "./session-cookies";

/** The signed-in user for this request, or `null`. Deduplicated per request. */
export const getSessionUser = getCurrentUser;

/**
 * Server-side gate for a role area. The backend still authorises every request;
 * this only keeps people out of screens they cannot use.
 */
export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(await hasRenewableSession() ? REFRESH_PATH : `${LOGIN_PATH}?reason=expired`);
  if (user.role !== role) redirect(ROLE_HOME[user.role]);
  return user;
}

/** True when a session cookie or a refresh cookie exists, so REFRESH_PATH can try to renew it. */
export async function hasRenewableSession(): Promise<boolean> {
  const jar = await cookies();
  return jar.has(SESSION_COOKIE) || jar.has(REFRESH_COOKIE);
}

/** Writes the session cookies (access + refresh) and clears a finished two-step sign-in. */
export async function startSession(session: AuthSession): Promise<void> {
  const jar = await cookies();
  for (const cookie of sessionCookies(session, serverEnv.secureCookies)) jar.set(cookie.name, cookie.value, cookie.options);
  jar.delete(TWO_STEP_COOKIE);
}

/** Clears every session cookie (the API session is signed out separately, by the sign-out action). */
export async function endSession(): Promise<void> {
  const jar = await cookies();
  for (const name of SESSION_COOKIE_NAMES) jar.delete(name);
  jar.delete(TWO_STEP_COOKIE);
}

/**
 * This browser's device id, sent with sign-ins so the API can list signed-in devices. Made on first use and
 * kept for a year. It is a random id, not a secret, and says nothing about the person.
 */
export async function browserDevice(): Promise<NonNullable<Credentials["device"]>> {
  const jar = await cookies();
  let id = jar.get(DEVICE_COOKIE)?.value ?? "";
  if (!/^[\w-]{8,128}$/.test(id)) {
    id = crypto.randomUUID();
    jar.set(DEVICE_COOKIE, id, { httpOnly: true, secure: serverEnv.secureCookies, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  }
  return { platform: "web", fingerprint: id, name: "Web browser" };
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
