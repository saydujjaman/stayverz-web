"use server";

import { getSessionUser } from "@/lib/auth/session";
import { saveLanguagePreference } from "@/lib/api/language";
import { setLanguageCookie } from "@/lib/i18n/preference";
import { isEnabledLanguage } from "@/lib/i18n/registry";

/**
 * Saves the application language: always in the cookie, and in the user's
 * profile when signed in. Only enabled languages are accepted.
 */
export async function setLanguageAction(code: string): Promise<boolean> {
  if (!(await isEnabledLanguage(code))) return false;
  await setLanguageCookie(code);
  if (await getSessionUser()) await saveLanguagePreference(code);
  return true;
}
