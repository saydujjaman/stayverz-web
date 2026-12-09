import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_PLATFORM_CONFIG } from "@/mocks/platform";
import { platformService } from "@/services";
import type { PlatformConfig } from "@/types/platform";

/**
 * Public platform configuration (languages, theme, settings, feature flags).
 * Cached for minutes; if the backend is unavailable, the local defaults apply
 * so pages still render.
 */
export async function getPlatformConfig(): Promise<PlatformConfig> {
  "use cache";
  cacheLife("minutes");
  cacheTag("platform-config");
  try {
    return await platformService().config();
  } catch {
    return structuredClone(DEFAULT_PLATFORM_CONFIG);
  }
}

const PROXY_TTL_MS = 60 * 1000;
let proxyMemo: { config: PlatformConfig; until: number } | null = null;

/** The same config for proxy.ts, which runs before rendering: kept in memory for a minute. */
export async function getPlatformConfigForProxy(): Promise<PlatformConfig> {
  const now = Date.now();
  if (proxyMemo && proxyMemo.until > now) return proxyMemo.config;
  let config: PlatformConfig;
  try {
    config = await platformService().config();
  } catch {
    config = structuredClone(DEFAULT_PLATFORM_CONFIG);
  }
  proxyMemo = { config, until: now + PROXY_TTL_MS };
  return config;
}
