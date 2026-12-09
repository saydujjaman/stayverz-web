import type { LanguageInfo, LocaleCode } from "@/i18n/config";

/** A language the platform offers. Built-in: en, bn; Admin can add more (PROPOSED backend). */
export interface PlatformLanguage extends LanguageInfo {
  enabled: boolean;
}

/** Server theme: token name → hex color. Only known tokens are applied (lib/theme). */
export interface PlatformTheme {
  tokens: Record<string, string>;
  updatedAt: string | null;
}

export interface PlatformSettings {
  siteName: string;
  currency: "BDT";
  timeZone: string;
  /** 0 = Sunday. */
  weekStartsOn: number;
  supportPhone: string | null;
}

export interface FeatureFlags {
  aiAssistant: boolean;
  realtime: boolean;
  publicSeo: boolean;
}

/** Public platform configuration: GET /api/v1/public/platform/config (PROPOSED). */
export interface PlatformConfig {
  languages: PlatformLanguage[];
  defaultLanguage: LocaleCode;
  theme: PlatformTheme;
  settings: PlatformSettings;
  features: FeatureFlags;
}

/** GET / PUT /me/preferences/language (PROPOSED): the signed-in user's application language. */
export interface LanguagePreference {
  code: LocaleCode | null;
}

/** A language's dictionary override from the backend, same shape as messages/en.json (PROPOSED). */
export interface RemoteDictionary {
  locale: LocaleCode;
  version: string;
  messages: unknown;
}
