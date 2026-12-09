import "server-only";

import { defaultBrandConfig } from "@/lib/branding/rules";
import { loadSnapshot, restoreArray, restoreMap, restoreObject, saveSnapshot, snapshotTime } from "@/mocks/persist";
import type { BrandAsset, BrandingState, BrandRevision } from "@/types/branding";

/*
 * Development-only branding data, persisted to .mock-data/branding.json.
 * Uploaded files are kept with the mock media files (mocks/cms/store.ts).
 * Starts with the Stayverz defaults and no published revision.
 */

const startedAt = "2026-11-01T08:00:00.000Z";

export const branding = {
  state: { draft: defaultBrandConfig(), published: defaultBrandConfig(), version: 1, publishedRevision: 0, unpublishedChanges: [], updatedAt: startedAt, updatedBy: null, publishedAt: null, publishedBy: null } as BrandingState,
  revisions: [] as BrandRevision[],
  assets: new Map<string, BrandAsset>(),
  sequence: 100,
};

let loadedAt = 0;

function load(): void {
  const saved = loadSnapshot("branding");
  loadedAt = snapshotTime("branding");
  if (!saved) return;
  if (typeof saved.sequence === "number") branding.sequence = saved.sequence;
  restoreObject(branding.state, saved.state);
  restoreArray<BrandRevision>(branding.revisions, saved.revisions);
  restoreMap(branding.assets, saved.assets);
}
load();

/**
 * The upload route handler and the console pages can run in separate module
 * instances in development, so each call re-reads the snapshot when another
 * instance wrote a newer one, and writes are immediate.
 */
export function syncBranding(): void {
  if (snapshotTime("branding") > loadedAt) load();
}

export function persistBranding(): void {
  saveSnapshot("branding", () => ({ state: branding.state, revisions: branding.revisions, assets: branding.assets, sequence: branding.sequence }), true);
  loadedAt = snapshotTime("branding");
}

export const brandingId = (prefix: string) => `${prefix}_${(branding.sequence += 1).toString(36)}`;
