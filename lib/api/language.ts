import "server-only";

import { preferenceService } from "@/services";

/**
 * The signed-in user's saved application language. Best effort: when the
 * backend has none or cannot be reached, the language cookie still applies.
 */
export async function getLanguagePreference(): Promise<string | null> {
  try {
    return await preferenceService().language();
  } catch {
    return null;
  }
}

export async function saveLanguagePreference(code: string): Promise<void> {
  try {
    await preferenceService().setLanguage(code);
  } catch {
    // The cookie already holds the choice; the profile catches up on the next change.
  }
}
