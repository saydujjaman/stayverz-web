import "server-only";

import type { PageView } from "@/types/page";
import { getHostScreen, screenQueryKey } from "./screen";

/** GET /host/pages?path=account/reviews */
export function getReviews(query: Record<string, string> = {}): Promise<PageView | null> {
  return getHostScreen(["account", "reviews"], screenQueryKey(query));
}
