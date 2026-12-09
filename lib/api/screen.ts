import "server-only";

import { cache } from "react";
import { hostServices } from "@/services";
import type { FormOutcome, FormSubmission, PageView } from "@/types/page";

/**
 * A backend-described host screen (`PageView`), by its path under /host.
 * Section roots use their own endpoint (GET /host/listings, …); deeper screens
 * use GET /host/pages. Deduplicated per request, so metadata and page share one call.
 */
export const getHostScreen = cache(async (path: readonly string[], queryKey: string): Promise<PageView | null> =>
  hostServices().pages.get(path, Object.fromEntries(new URLSearchParams(queryKey))),
);

export function screenQueryKey(query: Record<string, string>): string {
  return new URLSearchParams(Object.entries(query).sort(([a], [b]) => a.localeCompare(b))).toString();
}

/** POST /host/forms/:formId */
export function submitHostForm(submission: FormSubmission): Promise<FormOutcome> {
  return hostServices().pages.submit(submission);
}
