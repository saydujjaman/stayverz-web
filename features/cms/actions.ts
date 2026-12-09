"use server";

import { updateTag } from "next/cache";
import type { AdminPermission } from "@/config/admin-permissions";
import { cmsApi, PAGES_TAG } from "@/lib/api/cms";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { validatePageInput } from "@/lib/content/validate-page";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import type { BlogPostInput, MutationContext, Page } from "@/types/admin";
import { CONTENT_LOCALES, type ContentLocale, type ContentMedia, type ContentPage, type ContentPageInput, type Revision, type SaveResult } from "@/types/cms";

/*
 * Content management mutations (Package 2). Each one checks its permission
 * on the server, validates the input and passes the reason on for the audit
 * log. The backend checks the same permissions again; hiding a button in the
 * console is never the security boundary.
 */

type Outcome<T> = Promise<ActionResult<T>>;

const ID = /^[a-z0-9_.:-]{1,80}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function fail<T>(key: "badRequest" | "reasonRequired"): Outcome<T> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t(key === "badRequest" ? "admin.validation.badRequest" : "admin.validation.reasonRequired") };
}

async function perform<T>(permission: AdminPermission, reason: unknown, work: (ctx: MutationContext) => Promise<T>, options: { reasonRequired?: boolean; tags?: string[] } = {}): Outcome<T> {
  const text = typeof reason === "string" ? reason.trim() : "";
  if (options.reasonRequired && text.length < 5) return fail("reasonRequired");
  try {
    const staff = await requirePermission(permission);
    const data = await work(contextFor(staff, text));
    for (const tag of options.tags ?? []) updateTag(tag);
    return { ok: true, data };
  } catch (error) {
    const { t } = await getRequestI18n();
    if (isApiError(error) && error.status === 409 && error.fieldErrors.version) return { ok: false, message: t("cms.errors.staleVersion"), fieldErrors: { version: "stale" } };
    if (isApiError(error) && error.fieldErrors.page === "protected_page") return { ok: false, message: t("cms.errors.protectedPage") };
    if (isApiError(error) && error.fieldErrors.media === "media_in_use") return { ok: false, message: t("cms.errors.mediaInUse") };
    if (isApiError(error) && error.fieldErrors.slug === "slug_taken") return { ok: false, message: t("cms.errors.slugTaken"), fieldErrors: { slug: t("cms.errors.slugTaken") } };
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

async function invalidPage<T>(errors: Record<string, string>): Outcome<T> {
  const { t } = await getRequestI18n();
  const fieldErrors = Object.fromEntries(Object.entries(errors).map(([field, key]) => [field, t(`admin.validation.${key as "required" | "tooLong" | "slug" | "url" | "document"}`)]));
  return { ok: false, message: t("admin.validation.fixFields"), fieldErrors };
}

function locales(value: unknown): ContentLocale[] | null {
  if (!Array.isArray(value)) return null;
  const picked = CONTENT_LOCALES.filter((locale) => value.includes(locale));
  return picked.length === value.length ? picked : null;
}

const pageTags = (page: Pick<ContentPage, "slug" | "publishedSlug">) => [PAGES_TAG, `${PAGES_TAG}-${page.slug}`, ...(page.publishedSlug ? [`${PAGES_TAG}-${page.publishedSlug}`] : [])];

// ------------------------------------------------------------------ website pages

export async function createPageAction(input: unknown): Outcome<{ id: string }> {
  const result = validatePageInput(input);
  if (!result.ok) return invalidPage(result.errors);
  return perform("pages.create", "Custom page created", async (ctx) => ({ id: (await cmsApi().pages.create(result.value, ctx)).id }));
}

export async function savePageDraftAction(id: string, input: unknown, baseVersion: number, autosave: boolean): Outcome<SaveResult> {
  if (!ID.test(id) || !Number.isInteger(baseVersion)) return fail("badRequest");
  const result = validatePageInput(input);
  if (!result.ok) return invalidPage(result.errors);
  return perform("pages.edit", "", (ctx) => cmsApi().pages.saveDraft(id, result.value, baseVersion, autosave === true, ctx));
}

/** Legal pages need a written reason; it goes to the audit log with the publisher. */
export async function publishPageAction(id: string, chosen: unknown, reason: string): Outcome<null> {
  const picked = locales(chosen);
  if (!ID.test(id) || !picked?.length) return fail("badRequest");
  const page = await cmsApi().pages.get(id).catch(() => null);
  if (!page) return fail("badRequest");
  return perform("pages.publish", reason, async (ctx) => {
    await cmsApi().pages.publish(id, picked, ctx);
    return null;
  }, { reasonRequired: page.protected, tags: pageTags(page) });
}

export async function unpublishPageAction(id: string, chosen: unknown, reason: string): Outcome<null> {
  const picked = locales(chosen);
  if (!ID.test(id) || !picked) return fail("badRequest");
  const page = await cmsApi().pages.get(id).catch(() => null);
  if (!page) return fail("badRequest");
  return perform("pages.unpublish", reason, async (ctx) => {
    await cmsApi().pages.unpublish(id, picked, ctx);
    return null;
  }, { reasonRequired: true, tags: pageTags(page) });
}

export async function archivePageAction(id: string, reason: string): Outcome<null> {
  if (!ID.test(id)) return fail("badRequest");
  const page = await cmsApi().pages.get(id).catch(() => null);
  if (!page) return fail("badRequest");
  return perform("pages.delete", reason, async (ctx) => {
    await cmsApi().pages.archive(id, ctx);
    return null;
  }, { reasonRequired: true, tags: pageTags(page) });
}

export async function unarchivePageAction(id: string, reason: string): Outcome<null> {
  if (!ID.test(id)) return fail("badRequest");
  return perform("pages.delete", reason, async (ctx) => {
    await cmsApi().pages.restoreArchived(id, ctx);
    return null;
  });
}

export async function getPageRevisionAction(id: string, revisionId: string): Outcome<Revision<ContentPageInput> | null> {
  if (!ID.test(id) || !ID.test(revisionId)) return fail("badRequest");
  return perform("pages.view", "", () => cmsApi().pages.revision(id, revisionId));
}

export async function restorePageRevisionAction(id: string, revisionId: string, reason: string): Outcome<null> {
  if (!ID.test(id) || !ID.test(revisionId)) return fail("badRequest");
  return perform("pages.restore", reason, async (ctx) => {
    await cmsApi().pages.restoreRevision(id, revisionId, ctx);
    return null;
  });
}

export async function checkPageSlugAction(slug: string, excludeId: string | null): Outcome<boolean> {
  if (typeof slug !== "string" || slug.length > 90 || !SLUG.test(slug)) return fail("badRequest");
  return perform("pages.view", "", () => cmsApi().pages.slugAvailable(slug, excludeId && ID.test(excludeId) ? excludeId : null));
}

// ------------------------------------------------------------------ article revisions

export async function getArticleRevisionAction(id: string, revisionId: string): Outcome<Revision<BlogPostInput> | null> {
  if (!ID.test(id) || !ID.test(revisionId)) return fail("badRequest");
  return perform("blog.view", "", () => cmsApi().articles.revision(id, revisionId));
}

export async function restoreArticleRevisionAction(id: string, revisionId: string, reason: string): Outcome<null> {
  if (!ID.test(id) || !ID.test(revisionId)) return fail("badRequest");
  return perform("blog.restore", reason, async (ctx) => {
    await cmsApi().articles.restoreRevision(id, revisionId, ctx);
    return null;
  });
}

// ------------------------------------------------------------------ media

export async function listMediaAction(q: string, page: number): Outcome<Page<ContentMedia>> {
  if (typeof q !== "string" || q.length > 120 || !Number.isInteger(page) || page < 1 || page > 1000) return fail("badRequest");
  return perform("media.manage", "", () => cmsApi().media.list({ q: q.trim() || undefined, page, pageSize: 24, sort: "createdAt", dir: "desc" }));
}

export async function updateMediaAction(id: string, alt: string, caption: string): Outcome<ContentMedia> {
  if (!ID.test(id) || typeof alt !== "string" || typeof caption !== "string" || alt.length > 200 || caption.length > 300) return fail("badRequest");
  return perform("media.manage", "", (ctx) => cmsApi().media.update(id, { alt: alt.trim(), caption: caption.trim() }, ctx));
}

export async function deleteMediaAction(id: string, reason: string): Outcome<null> {
  if (!ID.test(id)) return fail("badRequest");
  return perform("media.manage", reason, async (ctx) => {
    await cmsApi().media.remove(id, ctx);
    return null;
  }, { reasonRequired: true });
}
