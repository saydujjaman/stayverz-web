import "server-only";

import type { PreferenceService } from "../contracts";

/** Sample mode keeps no profile: the language cookie is the only saved preference. */
export const mockPreferenceService: PreferenceService = {
  async language() {
    return null;
  },
  async setLanguage() {},
};
