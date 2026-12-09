import "server-only";

/*
 * File: lib/auth/two-step.ts — a sign-in waiting for its two-step code.
 *
 * Why: when the password is right but the account has two-step sign-in on, the API answers with a short-lived
 * mfaToken (5 minutes). The sign-in action keeps it in an HttpOnly cookie (TWO_STEP_COOKIE) and the code page
 * (/admin-verify) reads it here. Kept out of the server-actions file so the token can never be fetched by a
 * browser call.
 */
import { cookies } from "next/headers";
import { TWO_STEP_COOKIE } from "@/config/session";

/** What the two-step cookie holds between the sign-in form and the code page. */
export interface PendingTwoStep {
  mfaToken: string;
  email: string;
  next: string;
}

/** The pending two-step sign-in in this browser, or null (none, or older than 5 minutes). */
export async function readPendingTwoStep(): Promise<PendingTwoStep | null> {
  const raw = (await cookies()).get(TWO_STEP_COOKIE)?.value;
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PendingTwoStep>;
    return typeof value.mfaToken === "string" ? { mfaToken: value.mfaToken, email: String(value.email ?? ""), next: String(value.next ?? "") } : null;
  } catch {
    return null;
  }
}
