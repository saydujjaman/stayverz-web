import "server-only";

import { ApiError } from "@/lib/api/errors";
import { inspectImage } from "@/lib/branding/image-info";
import { BRAND_ASSET_RULES, brandChanges, brandContrast, resolveBranding } from "@/lib/branding/rules";
import { branding, brandingId, persistBranding, syncBranding } from "@/mocks/branding/store";
import { writeMediaFile } from "@/mocks/cms/store";
import type { MutationContext } from "@/types/admin";
import { BRAND_ASSET_SLOTS, type BrandAsset, type BrandConfig, type BrandingState, type BrandRevision, type BrandRevisionSummary } from "@/types/branding";
import type { BrandingService, PublicBrandingService } from "../branding-contract";
import { record } from "./admin";

/*
 * Development implementation of the branding contract: draft/published
 * copies, versions, revisions, rollback, upload checks and audit, as the
 * backend will apply them. Files are checked by content; SVG with scripts,
 * event handlers or external references is refused (the backend sanitises).
 */

const now = () => new Date().toISOString();
const target = { type: "branding" as const, id: "branding", label: "Branding & identity" };

function snapshot(): BrandingState {
  const state = branding.state;
  state.unpublishedChanges = brandChanges(state.published, state.draft);
  return structuredClone(state);
}

function summary(revision: BrandRevision): BrandRevisionSummary {
  return { id: revision.id, number: revision.number, kind: revision.kind, restoredFrom: revision.restoredFrom, changes: revision.changes, note: revision.note, publishedAt: revision.publishedAt, publishedBy: revision.publishedBy, current: revision.number === branding.state.publishedRevision };
}

function publishConfig(config: BrandConfig, ctx: MutationContext, kind: BrandRevision["kind"], restoredFrom: number | null): void {
  const state = branding.state;
  const changes = brandChanges(state.published, config);
  const number = (branding.revisions[0]?.number ?? 0) + 1;
  branding.revisions.unshift({ id: brandingId("brev"), number, kind, restoredFrom, changes, note: ctx.reason, publishedAt: now(), publishedBy: ctx.actor, current: true, config: structuredClone(config) });
  state.published = structuredClone(config);
  state.draft = structuredClone(config);
  state.publishedRevision = number;
  state.publishedAt = now();
  state.publishedBy = ctx.actor;
  state.updatedAt = now();
  state.updatedBy = ctx.actor;
  state.version += 1;
  record(ctx, kind === "rollback" ? "branding.rolled_back" : "branding.published", target, { changes: changes.map((field) => ({ field, from: "", to: kind === "rollback" ? `revision ${restoredFrom}` : `revision ${number}` })), sensitive: true });
}

export const mockBrandingService: BrandingService = {
  async get() {
    syncBranding();
    return snapshot();
  },
  async saveDraft(input, baseVersion, ctx) {
    syncBranding();
    const state = branding.state;
    if (state.version !== baseVersion) throw new ApiError("conflict", "", 409, { version: String(state.version) });
    const assets = { ...state.draft.assets };
    for (const slot of BRAND_ASSET_SLOTS) {
      const id = input.assets[slot];
      if (id === null) assets[slot] = null;
      else {
        const asset = branding.assets.get(id);
        if (!asset || asset.slot !== slot) throw new ApiError("validation", "", 422, { [`assets.${slot}`]: "asset" });
        assets[slot] = asset;
      }
    }
    const next: BrandConfig = { identity: { ...input.identity }, assets };
    const changes = brandChanges(state.draft, next);
    state.draft = next;
    state.version += 1;
    state.updatedAt = now();
    state.updatedBy = ctx.actor;
    if (changes.length) record(ctx, "branding.draft_saved", target, { changes: changes.map((field) => ({ field, from: "", to: "draft" })) });
    persistBranding();
    return snapshot();
  },
  async discardDraft(ctx) {
    syncBranding();
    const state = branding.state;
    state.draft = structuredClone(state.published);
    state.version += 1;
    state.updatedAt = now();
    state.updatedBy = ctx.actor;
    record(ctx, "branding.draft_discarded", target);
    persistBranding();
    return snapshot();
  },
  async publish(baseVersion, ctx) {
    syncBranding();
    const state = branding.state;
    if (state.version !== baseVersion) throw new ApiError("conflict", "", 409, { version: String(state.version) });
    if (!state.draft.identity.displayName.trim()) throw new ApiError("validation", "", 422, { displayName: "display_name" });
    if (brandContrast(state.draft.identity).some((check) => !check.ok)) throw new ApiError("validation", "", 422, { colors: "contrast" });
    if (!brandChanges(state.published, state.draft).length) throw new ApiError("validation", "", 422, { draft: "no_changes" });
    publishConfig(state.draft, ctx, "published", null);
    persistBranding();
    return snapshot();
  },
  async revisions() {
    syncBranding();
    return branding.revisions.map(summary);
  },
  async revision(id) {
    syncBranding();
    const revision = branding.revisions.find((item) => item.id === id);
    return revision ? { ...structuredClone(revision), current: revision.number === branding.state.publishedRevision } : null;
  },
  async rollback(revisionId, ctx) {
    syncBranding();
    const revision = branding.revisions.find((item) => item.id === revisionId);
    if (!revision) throw new ApiError("not_found", "", 404);
    if (revision.number === branding.state.publishedRevision) throw new ApiError("validation", "", 422, { revision: "already_current" });
    publishConfig(revision.config, ctx, "rollback", revision.number);
    persistBranding();
    return snapshot();
  },
  async upload(slot, file, ctx) {
    syncBranding();
    const rule = BRAND_ASSET_RULES[slot];
    if (file.size === 0 || file.size > rule.maxBytes) throw new ApiError("validation", "", 422, { file: "file_too_large" });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const info = inspectImage(bytes);
    if (info === "svg_unsafe") throw new ApiError("validation", "", 422, { file: "svg_unsafe" });
    if (info === "file_type" || info === "file_dimensions" || !rule.mimeTypes.includes(info.mimeType)) throw new ApiError("validation", "", 422, { file: "file_type" });
    const vector = info.mimeType === "image/svg+xml";
    if (vector && (!info.width || !info.height)) throw new ApiError("validation", "", 422, { file: "file_dimensions" });
    const tooSmall = !vector && (info.width < rule.minWidth || info.height < rule.minHeight);
    const notSquare = rule.square && Math.abs(info.width - info.height) > Math.max(1, info.width * 0.01);
    if (tooSmall || notSquare || info.width > 8000 || info.height > 8000) throw new ApiError("validation", "", 422, { file: "file_dimensions" });
    const id = brandingId("brand");
    const extension = vector ? "svg" : info.mimeType === "image/png" ? "png" : "webp";
    const filename = (file.name || `${slot}.${extension}`).replace(/[^\w.-]+/g, "-").slice(0, 80);
    writeMediaFile(id, bytes);
    const asset: BrandAsset = { id, slot, url: `/cms/branding/${id}/${slot}.${extension}`, mimeType: info.mimeType, width: info.width, height: info.height, sizeBytes: bytes.byteLength, filename, uploadedAt: now(), uploadedBy: ctx.actor };
    branding.assets.set(id, asset);
    record(ctx, "branding.asset_uploaded", target, { changes: [{ field: `assets.${slot}`, from: "", to: filename }] });
    persistBranding();
    return structuredClone(asset);
  },
};

export const mockPublicBrandingService: PublicBrandingService = {
  async get() {
    syncBranding();
    return resolveBranding(branding.state.published, branding.state.publishedRevision, branding.state.publishedAt);
  },
};

/** The stored file's type, for the development file route. */
export function mockBrandAsset(id: string): BrandAsset | null {
  syncBranding();
  return branding.assets.get(id) ?? null;
}
