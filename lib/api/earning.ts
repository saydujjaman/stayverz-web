import "server-only";

import type { PageView } from "@/types/page";
import { getHostScreen, screenQueryKey } from "./screen";

/** GET /host/earnings */
export function getEarnings(query: Record<string, string> = {}): Promise<PageView | null> {
  return getHostScreen(["earnings"], screenQueryKey(query));
}
