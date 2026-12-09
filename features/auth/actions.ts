"use server";

import { redirect } from "next/navigation";
import { ROLE_AREA, ROLE_HOME } from "@/config/roles";
import { LOGIN_PATH } from "@/config/session";
import { userMessageFor } from "@/lib/api/errors";
import { restoreLanguagePreference } from "@/lib/i18n/preference";
import { getRequestI18n } from "@/lib/i18n/server";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { endSession, getSessionUser, startSession } from "@/lib/auth/session";
import { login, logout } from "@/lib/api/auth";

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
    const { token, user } = await login({ email, password });
    await startSession(token);
    await restoreLanguagePreference();
    destination = safeRedirectPath(next, [ROLE_AREA[user.role]], ROLE_HOME[user.role]);
  } catch (error) {
    return { message: userMessageFor(error, t), fieldErrors: {}, email };
  }
  redirect(destination);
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
