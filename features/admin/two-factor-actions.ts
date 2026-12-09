"use server";

import { adminApi } from "@/lib/api/admin";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { staffSession } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import type { TwoFactorStatus } from "@/types/admin";

/*
 * The signed-in admin's own two-step sign-in. These run before the console
 * opens (or on the admin's own security page), so they need only a staff
 * session, not a permission.
 */

const TOTP = /^\d{6}$/;
const RECOVERY = /^[A-Z0-9]{4}-?[A-Z0-9]{4}$/;

async function codeError<T>(error: unknown): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  // Stayverz API errors carry their own code (apiCode); the sample-data service is matched by its text
  const apiCode = isApiError(error) ? error.apiCode : "";
  const locked = (isApiError(error) && error.fieldErrors?.code === "locked") || apiCode === "ACCOUNT_LOCKED";
  const text = isApiError(error) ? error.message : "";
  const message = locked
    ? t("admin.twoFactor.locked")
    : apiCode === "MFA_CODE_INVALID" || text === "That code is not right."
      ? t("admin.twoFactor.wrongCode")
      : apiCode === "MFA_SIGN_IN_AGAIN"
        ? t("admin.twoFactor.signInAgain")
        : apiCode === "MFA_DISABLE_NEEDS_PASSWORD"
          ? t("admin.twoFactor.disableNeedsPassword")
          : text.includes("requires")
            ? t("admin.twoFactor.requiredByPlatform")
            : userMessageFor(error, t);
  return { ok: false, message, fieldErrors: { code: message } };
}

async function badFormat<T>(): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t("admin.twoFactor.codeFormat"), fieldErrors: { code: t("admin.twoFactor.codeFormat") } };
}

const clean = (code: unknown) => (typeof code === "string" ? code.replace(/\s/g, "").toUpperCase() : "");

/** Authenticator code, or a recovery code once set up. Returns recovery codes when it completes set-up. */
export async function verifyTwoFactorAction(code: string): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  const value = clean(code);
  if (!TOTP.test(value) && !RECOVERY.test(value)) return badFormat();
  const { user, sessionKey } = await staffSession();
  try {
    const status: TwoFactorStatus = await adminApi().twoFactor.verify(user, sessionKey, value);
    return { ok: true, data: { recoveryCodes: status.recoveryCodes ?? [] } };
  } catch (error) {
    return codeError(error);
  }
}

export async function regenerateRecoveryCodesAction(code: string): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  const value = clean(code);
  if (!TOTP.test(value)) return badFormat();
  const { user, sessionKey } = await staffSession();
  try {
    const status = await adminApi().twoFactor.regenerateRecoveryCodes(user, sessionKey, value);
    return { ok: true, data: { recoveryCodes: status.recoveryCodes ?? [] } };
  } catch (error) {
    return codeError(error);
  }
}

export async function disableTwoFactorAction(code: string): Promise<ActionResult<null>> {
  const value = clean(code);
  if (!TOTP.test(value)) return badFormat();
  const { user, sessionKey } = await staffSession();
  try {
    await adminApi().twoFactor.disable(user, sessionKey, value);
    return { ok: true, data: null };
  } catch (error) {
    return codeError(error);
  }
}
