/*
 * File: app/session/reauth/route.ts — signs out and asks for a fresh sign-in.
 *
 * Why: after a staff member turns two-step sign-in on (admin-verify page), their current session was started
 * without the code, so admin tools stay closed (the API answers MFA_REQUIRED). Signing in again — now with the
 * code — gives a session that opens them. The form sends the browser here after the recovery codes are saved.
 *
 * Route: GET /session/reauth
 * What it does: signs the session out on the API (POST /v1/auth/logout; failures ignored), clears the session
 * cookies and opens /login?reason=two_step_on.
 */
import { redirect } from "next/navigation";
import { LOGIN_PATH } from "@/config/session";
import { logout } from "@/lib/api/auth";
import { endSession, hasRenewableSession } from "@/lib/auth/session";

export async function GET() {
  if (await hasRenewableSession()) {
    try {
      await logout();
    } catch {
      // the local session is cleared regardless of the API's answer
    }
  }
  await endSession();
  redirect(`${LOGIN_PATH}?reason=two_step_on`);
}
