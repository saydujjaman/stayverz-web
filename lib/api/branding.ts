import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { defaultBrandConfig, resolveBranding } from "@/lib/branding/rules";
import { brandingService, publicBrandingService } from "@/services";
import type { BrandingService } from "@/services/branding-contract";
import type { PublicBranding } from "@/types/branding";

/** Branding (Package 4). Console reads are per request; the published branding is cached. */
export function brandingApi(): BrandingService {
  return brandingService();
}

export const BRANDING_TAG = "branding";

/**
 * The published branding with Stayverz defaults filled in: the single source
 * for the header and footer logos, favicon, metadata, PWA manifest, Open Graph
 * image and email settings. Never throws; the defaults apply if the service fails.
 */
export async function getBranding(): Promise<PublicBranding> {
  "use cache";
  cacheLife("hours");
  cacheTag(BRANDING_TAG);
  try {
    return await publicBrandingService().get();
  } catch {
    return resolveBranding(defaultBrandConfig(), 0, null);
  }
}
