import type { AuditActor } from "./admin";

/*
 * Branding and identity (Documentation Package 4, docs/backend/admin_doc_4/).
 * One platform-wide configuration with a draft and a published copy. Only the
 * published copy reaches the public site, metadata, PWA manifest and emails.
 */

export type BrandAssetSlot = "logo" | "logo_reversed" | "logo_compact" | "favicon" | "pwa_icon" | "app_icon" | "splash_logo" | "og_logo" | "email_logo";

export const BRAND_ASSET_SLOTS: readonly BrandAssetSlot[] = ["logo", "logo_reversed", "logo_compact", "favicon", "pwa_icon", "app_icon", "splash_logo", "og_logo", "email_logo"];

export type BrandMimeType = "image/svg+xml" | "image/png" | "image/webp";

/** An uploaded brand file, stored by the media service (never base64). */
export interface BrandAsset {
  id: string;
  slot: BrandAssetSlot;
  url: string;
  mimeType: BrandMimeType;
  width: number;
  height: number;
  sizeBytes: number;
  /** Original file name, for staff only. */
  filename: string;
  uploadedAt: string;
  uploadedBy: AuditActor | null;
}

export interface BrandIdentity {
  /** Site name in titles, metadata, the PWA manifest and emails. */
  displayName: string;
  /** Short name for the home-screen icon label (PWA). */
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

/** What an editor changes. A slot set to null falls back to the Stayverz default file. */
export interface BrandConfig {
  identity: BrandIdentity;
  assets: Record<BrandAssetSlot, BrandAsset | null>;
}

export interface BrandingState {
  draft: BrandConfig;
  published: BrandConfig;
  /** Increments on every draft save (optimistic concurrency). */
  version: number;
  /** Number of the published revision; 0 = Stayverz defaults, never published. */
  publishedRevision: number;
  /** Fields that differ between draft and published, e.g. ["identity.primaryColor", "assets.logo"]. */
  unpublishedChanges: string[];
  updatedAt: string;
  updatedBy: AuditActor | null;
  publishedAt: string | null;
  publishedBy: AuditActor | null;
}

export type BrandRevisionKind = "published" | "rollback";

/** A published configuration, kept so any earlier version can be restored. */
export interface BrandRevisionSummary {
  id: string;
  number: number;
  kind: BrandRevisionKind;
  /** For rollbacks: the revision number that was restored. */
  restoredFrom: number | null;
  changes: string[];
  note: string;
  publishedAt: string;
  publishedBy: AuditActor | null;
  current: boolean;
}

export interface BrandRevision extends BrandRevisionSummary {
  config: BrandConfig;
}

/** Upload rules per slot (shared by the console, the mock and the backend contract). */
export interface BrandAssetRule {
  slot: BrandAssetSlot;
  mimeTypes: readonly BrandMimeType[];
  maxBytes: number;
  minWidth: number;
  minHeight: number;
  /** Width must equal height. */
  square: boolean;
  /** Recommended size, e.g. "512×512". */
  recommended: string;
  /** Default file used while the slot is empty. */
  fallback: string;
}

/** The published branding, resolved with defaults, for every consumer. */
export interface PublicBranding {
  revision: number;
  displayName: string;
  shortName: string;
  colors: { primary: string; secondary: string; accent: string };
  logo: string;
  logoReversed: string;
  logoCompact: string;
  favicon: { url: string; mimeType: BrandMimeType };
  pwaIcon: { url: string; size: number };
  appIcon: { url: string; size: number };
  splashLogo: string;
  ogImage: { url: string; width: number; height: number };
  email: { logo: string; logoWidth: number; logoHeight: number; primaryColor: string; displayName: string };
  updatedAt: string | null;
}
