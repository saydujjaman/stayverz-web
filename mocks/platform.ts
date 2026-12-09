import { BUILT_IN_LANGUAGES, DEFAULT_LOCALE } from "@/i18n/config";
import type { PlatformConfig } from "@/types/platform";

/** Local platform defaults: used in mock mode and whenever the backend config is unavailable. */
export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  languages: [
    { ...BUILT_IN_LANGUAGES.en, enabled: true },
    { ...BUILT_IN_LANGUAGES.bn, enabled: true },
  ],
  defaultLanguage: DEFAULT_LOCALE,
  theme: { tokens: {}, updatedAt: null },
  settings: { siteName: "Stayverz", currency: "BDT", timeZone: "Asia/Dhaka", weekStartsOn: 0, supportPhone: "09678 123 456" },
  features: { aiAssistant: true, realtime: true, publicSeo: true },
};
