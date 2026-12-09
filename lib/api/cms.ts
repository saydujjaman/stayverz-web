import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { cmsService, publicContentService } from "@/services";
import type { CmsService } from "@/services/cms-contract";
import type { ContentLocale, PublicContentPage } from "@/types/cms";

/**
 * Content management API (Package 2). Server Components, server actions and
 * the media upload route call this; callers check permissions first
 * (lib/auth/admin.ts) and the backend checks again.
 */
export function cmsApi(): CmsService {
  return cmsService();
}

/** Cache tag purged when a website page is published, unpublished or archived. */
export const PAGES_TAG = "public-pages";

/** One published language of a website page. Cached; publishing revalidates the tag. */
export async function getPublicPage(slug: string, locale: ContentLocale): Promise<PublicContentPage | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(PAGES_TAG, `${PAGES_TAG}-${slug}`);
  return publicContentService().page(slug, locale);
}

export async function getPublicPages(locale: ContentLocale): Promise<PublicContentPage[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PAGES_TAG);
  return publicContentService().pages(locale);
}
