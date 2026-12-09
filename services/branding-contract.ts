import type { MutationContext } from "@/types/admin";
import type { BrandAsset, BrandAssetSlot, BrandIdentity, BrandingState, BrandRevision, BrandRevisionSummary, PublicBranding } from "@/types/branding";

/*
 * Branding and identity (Documentation Package 4). Two implementations:
 * services/mock/branding.ts (development) and services/http/branding.ts (the
 * Node.js API, docs/backend/admin_doc_4/BRANDING_API_SPECIFICATION.md).
 */

/** The draft as saved: identity plus the asset id chosen for each slot (null = Stayverz default). */
export interface BrandDraftInput {
  identity: BrandIdentity;
  assets: Record<BrandAssetSlot, string | null>;
}

export interface BrandingService {
  get(): Promise<BrandingState>;
  /** branding.edit. 409 `stale_version` when baseVersion is not current. Never changes the public site. */
  saveDraft(input: BrandDraftInput, baseVersion: number, ctx: MutationContext): Promise<BrandingState>;
  /** branding.edit. Draft becomes a copy of the published config. */
  discardDraft(ctx: MutationContext): Promise<BrandingState>;
  /** branding.publish. 422 `contrast` / `display_name`; reason required. */
  publish(baseVersion: number, ctx: MutationContext): Promise<BrandingState>;
  revisions(): Promise<BrandRevisionSummary[]>;
  revision(id: string): Promise<BrandRevision | null>;
  /** branding.rollback. Publishes an earlier revision as a new revision; the draft follows. Reason required. */
  rollback(revisionId: string, ctx: MutationContext): Promise<BrandingState>;
  /** branding.upload. Validates type, size and dimensions per slot; SVG is sanitised by the backend. Not yet in the draft. */
  upload(slot: BrandAssetSlot, file: File, ctx: MutationContext): Promise<BrandAsset>;
}

/** Published branding for the public site, metadata, manifest and emails. No authentication. */
export interface PublicBrandingService {
  get(): Promise<PublicBranding>;
}
