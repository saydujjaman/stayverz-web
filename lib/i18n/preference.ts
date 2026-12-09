import "server-only";

import { cookies } from "next/headers";
import { serverEnv } from "@/config/env";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from "@/i18n/config";
import { getLanguagePreference } from "@/lib/api/language";
import { isEnabledLanguage } from "./registry";

/** Saves the application language in the server-readable preference cookie. */
export async function setLanguageCookie(code: string): Promise<void> {
  (await cookies()).set(LOCALE_COOKIE, code, {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: serverEnv.secureCookies,
  });
}

/** After sign-in: use the language saved in the user's profile, if it is still enabled. */
export async function restoreLanguagePreference(): Promise<void> {
  const code = await getLanguagePreference();
  if (code && (await isEnabledLanguage(code))) await setLanguageCookie(code);
}
