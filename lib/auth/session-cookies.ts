/*
 * File: lib/auth/session-cookies.ts — the cookies that make up a signed-in session.
 *
 * Why: the same cookies are written from three places — the sign-in action, the refresh route and the proxy
 * (which renews an expired access token before the page renders). This file decides their names, values and
 * lifetimes once, so the three never drift apart. It has no Next.js imports, so the proxy can use it too.
 *
 * Cookies (all HttpOnly, SameSite=Lax, path /; Secure on production builds):
 *   stayverz_session  the access token; expires a minute before the token does, so it is renewed in time
 *   stayverz_refresh  the one-use refresh token; expires with it (30 days by default)
 */
import { ACCESS_EARLY_RENEW_SECONDS, REFRESH_COOKIE, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/config/session";
import type { AuthSession } from "@/types/auth";

export interface CookieToSet {
  name: string;
  value: string;
  options: { httpOnly: true; secure: boolean; sameSite: "lax"; path: "/"; maxAge: number };
}

/** The cookies for a new or renewed session. Sample-data sessions (no refresh token) keep one long cookie. */
export function sessionCookies(session: AuthSession, secure: boolean): CookieToSet[] {
  const base = { httpOnly: true as const, secure, sameSite: "lax" as const, path: "/" as const };
  if (!session.refreshToken) {
    return [{ name: SESSION_COOKIE, value: session.token, options: { ...base, maxAge: SESSION_MAX_AGE_SECONDS } }];
  }
  const accessAge = Math.max((session.expiresIn ?? 900) - ACCESS_EARLY_RENEW_SECONDS, 30);
  const refreshEnds = session.refreshExpiresAt ? Date.parse(session.refreshExpiresAt) : NaN;
  const refreshAge = Number.isFinite(refreshEnds) ? Math.max(Math.floor((refreshEnds - Date.now()) / 1000), 60) : SESSION_MAX_AGE_SECONDS;
  return [
    { name: SESSION_COOKIE, value: session.token, options: { ...base, maxAge: accessAge } },
    { name: REFRESH_COOKIE, value: session.refreshToken, options: { ...base, maxAge: refreshAge } },
  ];
}

/** Names of every cookie that belongs to a session (cleared on sign-out). */
export const SESSION_COOKIE_NAMES = [SESSION_COOKIE, REFRESH_COOKIE] as const;
