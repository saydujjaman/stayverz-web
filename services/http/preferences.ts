import "server-only";

import { apiRequest } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { nullable, object, parse, string, type Validator } from "@/lib/api/schema";
import type { LanguagePreference } from "@/types/platform";
import type { PreferenceService } from "../contracts";

const preferenceSchema: Validator<LanguagePreference> = object({ code: nullable(string) });

export const httpPreferenceService: PreferenceService = {
  async language() {
    return parse(preferenceSchema, await apiRequest(endpoints.preferences.language)).code;
  },
  async setLanguage(code) {
    await apiRequest(endpoints.preferences.language, { method: "PUT", body: { code } satisfies LanguagePreference });
  },
};
