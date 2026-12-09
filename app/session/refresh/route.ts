import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverEnv } from "@/config/env";
import { ROLE_HOME } from "@/config/roles";
import { LOGIN_PATH, SESSION_COOKIE, SESSION_REFRESHED_COOKIE } from "@/config/session";
import { endSession, startSession } from "@/lib/auth/session";
import { refreshSession } from "@/lib/api/auth";

/**
 * Renews an expired session once, then opens the user's home. A second
 * attempt in a row, or a failed refresh, ends the session.
 */
export async function GET() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const alreadyTried = jar.has(SESSION_REFRESHED_COOKIE);
  let destination = `${LOGIN_PATH}?reason=expired`;

  if (token && !alreadyTried) {
    try {
      const session = await refreshSession(token);
      await startSession(session.token);
      jar.set(SESSION_REFRESHED_COOKIE, "1", { httpOnly: true, secure: serverEnv.secureCookies, sameSite: "lax", path: "/", maxAge: 60 });
      destination = ROLE_HOME[session.user.role];
    } catch {
      await endSession();
    }
  } else {
    await endSession();
    jar.delete(SESSION_REFRESHED_COOKIE);
  }
  redirect(destination);
}
