import "server-only";

import type { PageView } from "@/types/page";
import { getHostScreen } from "./screen";

/** GET /host/account */
export function getAccount(): Promise<PageView | null> {
  return getHostScreen(["account"], "");
}
