import type { LocaleCode } from "@/i18n/config";
import type { ThemeToken } from "@/lib/theme/tokens";
import type { PlatformLanguage, RemoteDictionary } from "./index";

/*
 * Admin management shapes (PROPOSED). The Admin UI is not built; these types
 * fix the contract in docs/I18N_ARCHITECTURE.md and docs/THEME_ARCHITECTURE.md.
 */

/** One application language as Admin manages it. Never affects public SEO languages (en, bn only). */
export interface AdminLanguage extends PlatformLanguage {
  isDefault: boolean;
  /** Share of English keys translated, 0 to 100. */
  coverage: number;
  updatedAt: string;
}

/** POST /admin/languages. `code` is a BCP 47 tag in lowercase ("fr", "pt-br"); new languages start disabled. */
export type LanguageInput = Omit<PlatformLanguage, "enabled"> & { enabled?: boolean };

/** PATCH /admin/languages/:code: labels, Intl locales and text direction. The code cannot change. */
export type LanguagePatch = Partial<Omit<PlatformLanguage, "code" | "enabled">>;

/** PUT /admin/languages/:code/status. English cannot be disabled; nor can the default language. */
export interface LanguageStatusRequest {
  enabled: boolean;
}

/** PUT /admin/languages/default: the application default. Public SEO stays English by default regardless. */
export interface SetDefaultLanguageRequest {
  code: LocaleCode;
}

/**
 * PUT /admin/translations/:code (whole dictionary, same shape as messages/en.json)
 * or PATCH (changed keys only, dotted). Validated first; rejected unless valid.
 * Keys that already have a different translation are changed only with
 * `overwrite: true`.
 */
export interface DictionaryUpload {
  messages: unknown;
  overwrite?: boolean;
}
export interface DictionaryPatch {
  /** Dotted key → text; null removes the translation (English shows again). */
  changes: Record<string, string | null>;
  overwrite?: boolean;
}

/** One rejected entry of an upload. */
export interface DictionaryValidationIssue {
  key: string;
  problem: "not_text" | "placeholders";
  expected?: string[];
  found?: string[];
}

/**
 * POST /admin/translations/:code/validate (dry run) and the 200/422 body of
 * PUT/PATCH/import. Same rules as lib/i18n/validate.ts.
 */
export interface DictionaryValidationResult {
  valid: boolean;
  applied: boolean;
  totalKeys: number;
  translatedKeys: number;
  missingKeys: string[];
  unknownKeys: string[];
  issues: DictionaryValidationIssue[];
  conflicts: string[];
  /** New dictionary version, when applied. */
  version: string | null;
}

/** GET /admin/translations/:code/export?format=json|csv, POST /admin/translations/:code/import (multipart, `overwrite` field). */
export type TranslationFileFormat = "json" | "csv";

/** GET /admin/translations/:code/missing */
export interface MissingTranslationReport {
  locale: LocaleCode;
  totalKeys: number;
  translatedKeys: number;
  missingKeys: string[];
}

/** The proposed admin language API, endpoint by endpoint (paths: `endpoints.adminLanguages`). */
export interface LanguageAdminApi {
  list(): Promise<AdminLanguage[]>;
  create(input: LanguageInput): Promise<AdminLanguage>;
  update(code: LocaleCode, patch: LanguagePatch): Promise<AdminLanguage>;
  setStatus(code: LocaleCode, request: LanguageStatusRequest): Promise<AdminLanguage>;
  setDefault(request: SetDefaultLanguageRequest): Promise<AdminLanguage[]>;
  getDictionary(code: LocaleCode): Promise<RemoteDictionary>;
  uploadDictionary(code: LocaleCode, upload: DictionaryUpload): Promise<DictionaryValidationResult>;
  patchDictionary(code: LocaleCode, patch: DictionaryPatch): Promise<DictionaryValidationResult>;
  validateDictionary(code: LocaleCode, upload: DictionaryUpload): Promise<DictionaryValidationResult>;
  missingKeys(code: LocaleCode): Promise<MissingTranslationReport>;
}

/** PATCH /admin/theme, POST /admin/theme/preview */
export interface ThemePatch {
  tokens: Partial<Record<ThemeToken, string>>;
}
export interface ThemePreview {
  previewId: string;
  expiresAt: string;
  contrastIssues: { text: ThemeToken; background: ThemeToken; ratio: number; minimum: number }[];
}

/** GET /admin/theme/presets, POST /admin/theme/reset */
export interface ThemePreset {
  id: string;
  name: string;
  tokens: Partial<Record<ThemeToken, string>>;
}
