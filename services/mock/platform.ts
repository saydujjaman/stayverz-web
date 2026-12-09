import "server-only";

import { DEFAULT_PLATFORM_CONFIG } from "@/mocks/platform";
import type { PlatformService } from "../contracts";
import { mockThemeTokens } from "./admin";

/** Sample mode: the local defaults, and no backend dictionaries (built-in en/bn only). */
export const mockPlatformService: PlatformService = {
  async config() {
    const config = structuredClone(DEFAULT_PLATFORM_CONFIG);
    // Colours saved in the admin console's Theme settings (development only).
    config.theme.tokens = { ...config.theme.tokens, ...mockThemeTokens() };
    return config;
  },
  async dictionary() {
    return null;
  },
};
