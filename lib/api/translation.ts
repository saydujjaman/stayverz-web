import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { platformService } from "@/services";
import type { RemoteDictionary } from "@/types/platform";

/**
 * A language's dictionary from the backend (Admin edits, or a language added
 * without a deploy). Null when there is none or the backend is unavailable:
 * the built-in dictionary and English fallback then apply.
 */
export async function getRemoteDictionary(locale: string): Promise<RemoteDictionary | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("i18n", `i18n-${locale}`);
  try {
    return await platformService().dictionary(locale);
  } catch {
    return null;
  }
}
