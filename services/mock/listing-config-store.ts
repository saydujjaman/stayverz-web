import "server-only";

import { DEFAULT_LISTING_CONFIG } from "@/mocks/admin/listing-config";
import { loadSnapshot, saveSnapshot, snapshotTime } from "@/mocks/persist";
import type { ListingConfig } from "@/types/admin";

/*
 * The one listing configuration both mock adapters read: the admin console
 * edits it (services/mock/admin.ts) and the Host Journey builds its options
 * from it (services/mock/onboarding.ts). The backend replaces this with
 * GET /v1/listing-config (see docs/ADMIN_API_CONTRACT.md).
 */

const NAME = "listing-config";
let config: ListingConfig = (loadSnapshot(NAME)?.config as ListingConfig | undefined) ?? structuredClone(DEFAULT_LISTING_CONFIG);
let loadedAt = snapshotTime(NAME);

/** The current configuration (re-read if another module instance saved a newer one). */
export function currentListingConfig(): ListingConfig {
  const time = snapshotTime(NAME);
  if (time > loadedAt) {
    const saved = loadSnapshot(NAME)?.config as ListingConfig | undefined;
    if (saved) config = saved;
    loadedAt = time;
  }
  return config;
}

export function replaceListingConfig(next: ListingConfig): void {
  config = next;
  saveSnapshot(NAME, () => ({ config }), true);
  loadedAt = snapshotTime(NAME);
}
