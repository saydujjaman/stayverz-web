import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { serverEnv } from "@/config/env";
import { adminOpsService, adminService, publicBlogService } from "@/services";
import type { AdminOpsService } from "@/services/admin-ops-contract";
import type { AdminService } from "@/services/admin-contract";
import type { BlogLocale, PublicBlogPost } from "@/types/admin";

/**
 * Admin console API. Server Components and server actions call this; UI
 * components never call HTTP or services directly. Mode-selected by
 * STAYVERZ_API_MODE: mock data in development, the Node.js API otherwise.
 * Callers check permissions first (lib/auth/admin.ts); the backend checks again.
 */
export function adminApi(): AdminService {
  return adminService();
}

/** Admin operations API (approvals, resolution centre, referrals and loyalty, providers, reports). Same rules as adminApi. */
export function adminOpsApi(): AdminOpsService {
  return adminOpsService();
}

/** Cache tags purged when articles change (features/admin/actions). */
export const BLOG_TAG = "public-blog";

/** Published articles in one language, newest first. Cached; scheduled posts appear within minutes. */
export async function getPublicBlogPosts(locale: BlogLocale): Promise<PublicBlogPost[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(BLOG_TAG);
  return publicBlogService().posts(locale);
}

export async function getPublicBlogPost(slug: string, locale: BlogLocale): Promise<PublicBlogPost | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(BLOG_TAG, `${BLOG_TAG}-${slug}`);
  return publicBlogService().post(slug, locale);
}

/** True when the console shows development sample data instead of the backend. */
export function isMockData(): boolean {
  return serverEnv.dataSource === "mock";
}
