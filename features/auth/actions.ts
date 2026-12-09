"use server";

/*
 * File: features/auth/actions.ts — sign-in, the two-step code at sign-in, and sign-out (server actions).
 *
 * Why: forms post here; tokens never reach browser JavaScript. With the Stayverz API:
 *   signIn         POST /v1/auth/login. Accounts with two-step sign-in on get { mfaRequired, mfaToken }: the token
 *                  is kept for 5 minutes in an HttpOnly cookie and the code page (/admin-verify) opens.
 *   finishSignIn   POST /v1/auth/mfa/verify with that token and the 6-digit (or recovery) code → session.
 *   signOut        POST /v1/auth/logout, then the cookies are cleared.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverEnv } from "@/config/env";
import { ROLE_AREA, ROLE_HOME } from "@/config/roles";
import { LOGIN_PATH, TWO_STEP_COOKIE, TWO_STEP_MAX_AGE_SECONDS } from "@/config/session";
import { isApiError, isTwoStepRequired, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { restoreLanguagePreference } from "@/lib/i18n/preference";
import { getRequestI18n } from "@/lib/i18n/server";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { browserDevice, endSession, getSessionUser, startSession } from "@/lib/auth/session";
import { readPendingTwoStep, type PendingTwoStep } from "@/lib/auth/two-step";
import { finishTwoStepSignIn, login, logout } from "@/lib/api/auth";

/** Where the code page lives (kept here, not imported from lib/auth/admin, to avoid a cycle). */
const TWO_STEP_PAGE = "/admin-verify";

export interface SignInState {
  message: string | null;
  fieldErrors: { email?: string; password?: string };
  email: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = readText(formData, "email").toLowerCase();
  const rawPassword = formData.get("password");
  const password = typeof rawPassword === "string" ? rawPassword : "";
  const next = readText(formData, "next");
  const { t } = await getRequestI18n();

  const fieldErrors: SignInState["fieldErrors"] = {};
  if (!EMAIL_PATTERN.test(email)) fieldErrors.email = t("auth.emailInvalid");
  if (password.length === 0) fieldErrors.password = t("auth.passwordRequired");
  if (fieldErrors.email || fieldErrors.password) {
    return { message: null, fieldErrors, email };
  }

  let destination: string;
  try {
    const device = serverEnv.authMode === "api" ? await browserDevice() : undefined;
    const session = await login({ email, password, device });
    await startSession(session);
    await restoreLanguagePreference();
    destination = safeRedirectPath(next, [ROLE_AREA[session.user.role]], ROLE_HOME[session.user.role]);
  } catch (error) {
    if (isTwoStepRequired(error)) {
      // password was right; the code page finishes the sign-in
      const pending: PendingTwoStep = { mfaToken: error.mfaToken, email, next };
      (await cookies()).set(TWO_STEP_COOKIE, JSON.stringify(pending), {
        httpOnly: true,
        secure: serverEnv.secureCookies,
        sameSite: "lax",
        path: "/",
        maxAge: TWO_STEP_MAX_AGE_SECONDS,
      });
      destination = TWO_STEP_PAGE;
    } else {
      return { message: userMessageFor(error, t), fieldErrors: {}, email };
    }
  }
  redirect(destination);
}

const TOTP = /^\d{6}$/;
const RECOVERY = /^[A-Z0-9]{4}-?[A-Z0-9]{4}$/;

/**
 * The code at sign-in (two-step on). Returns where to go next; the form navigates there. A wrong code keeps the
 * pending sign-in (the API locks it after repeated wrong codes); an expired one sends the person back to sign in.
 */
export async function finishSignInAction(code: string): Promise<ActionResult<{ destination: string }>> {
  const { t } = await getRequestI18n();
  const value = typeof code === "string" ? code.replace(/\s/g, "").toUpperCase() : "";
  if (!TOTP.test(value) && !RECOVERY.test(value)) {
    return { ok: false, message: t("admin.twoFactor.codeFormat"), fieldErrors: { code: t("admin.twoFactor.codeFormat") } };
  }
  const pending = await readPendingTwoStep();
  if (!pending) return { ok: true, data: { destination: `${LOGIN_PATH}?reason=two_step_expired` } };
  try {
    const session = await finishTwoStepSignIn(pending.mfaToken, value, await browserDevice());
    await startSession(session);
    await restoreLanguagePreference();
    return { ok: true, data: { destination: safeRedirectPath(pending.next, [ROLE_AREA[session.user.role]], ROLE_HOME[session.user.role]) } };
  } catch (error) {
    if (isApiError(error) && error.apiCode === "MFA_TOKEN_INVALID") {
      (await cookies()).delete(TWO_STEP_COOKIE);
      return { ok: true, data: { destination: `${LOGIN_PATH}?reason=two_step_expired` } };
    }
    const message = isApiError(error) && error.apiCode === "MFA_CODE_INVALID"
      ? t("admin.twoFactor.wrongCode")
      : isApiError(error) && error.apiCode === "ACCOUNT_LOCKED"
        ? t("admin.twoFactor.locked")
        : userMessageFor(error, t);
    return { ok: false, message, fieldErrors: { code: message } };
  }
}

/** Gives up a pending two-step sign-in (the "use another account" link). */
export async function cancelSignInAction(): Promise<void> {
  (await cookies()).delete(TWO_STEP_COOKIE);
  redirect(LOGIN_PATH);
}

export async function signOut(): Promise<void> {
  const user = await getSessionUser();
  if (user) {
    try {
      await logout();
    } catch {
      // The local session is cleared regardless of the backend's response.
    }
  }
  await endSession();
  redirect(LOGIN_PATH);
}
