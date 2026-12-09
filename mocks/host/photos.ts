import "server-only";

import { serverEnv } from "@/config/env";

/**
 * Photos extracted from the client's design files. Their usage rights are not
 * confirmed, so they are served only in development; production builds show the
 * neutral no-photo state. See docs/sample-assets.md.
 */
export function samplePhoto(path: string): string | null {
  if (serverEnv.isProduction) return null;
  return `/dev-samples/${path}`;
}
