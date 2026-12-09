/*
 * File: app/session/refresh/route.ts — renews an expired session, then returns to where the person was.
 *
 * Why: a page that finds the access token rejected (lib/auth/session.ts withSession, requireRole) sends the
 * browser here. Most renewals happen earlier, in proxy.ts, before the page renders; this route is the fallback.
 *
 * Route: GET /session/refresh?next=/admin/… (next is optional and must be an in-app path)
 * What it does: with the Stayverz API, trades the refresh cookie for a new token pair (POST /v1/auth/refresh)
 * and writes both cookies; with sample data, renews the single sample token. A second attempt within a minute,
 * or a refresh the API refuses, ends the session and opens the sign-in page.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverEnv } from "@/config/env";
import { ROLE_AREA, ROLE_HOME } from "@/config/roles";
import { LOGIN_PATH, REFRESH_COOKIE, SESSION_COOKIE, SESSION_REFRESHED_COOKIE } from "@/config/session";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { endSession, startSession } from "@/lib/auth/session";
import { refreshSession } from "@/lib/api/auth";

export async function GET(request: Request) {
  const jar = await cookies();
  // the Stayverz API renews with the refresh token; the sample-data sign-in with its only token
  const token = jar.get(REFRESH_COOKIE)?.value ?? jar.get(SESSION_COOKIE)?.value;
  const alreadyTried = jar.has(SESSION_REFRESHED_COOKIE);
  const next = new URL(request.url).searchParams.get("next") ?? "";
  let destination = `${LOGIN_PATH}?reason=expired`;

  if (token && !alreadyTried) {
    try {
      const session = await refreshSession(token);
      await startSession(session);
      jar.set(SESSION_REFRESHED_COOKIE, "1", { httpOnly: true, secure: serverEnv.secureCookies, sameSite: "lax", path: "/", maxAge: 60 });
      destination = safeRedirectPath(next, [ROLE_AREA[session.user.role]], ROLE_HOME[session.user.role]);
    } catch {
      await endSession();
    }
  } else {
    await endSession();
    jar.delete(SESSION_REFRESHED_COOKIE);
  }
  redirect(destination);
}
