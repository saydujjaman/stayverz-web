import "server-only";

import { apiRequest } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { isApiError } from "@/lib/api/errors";
import { arrayOf, parse, type Validator } from "@/lib/api/schema";
import type { BlogPostInput, ListQuery, MutationContext, Page } from "@/types/admin";
import type { ContentMedia, ContentPage, ContentPageInput, ContentPageSummary, PublicContentPage, Revision, RevisionSummary, SaveResult } from "@/types/cms";
import type { CmsService, PublicContentService, UploadMeta } from "../cms-contract";

/*
 * Content management over the Node.js API (Package 2, PROPOSED endpoints in
 * docs/backend/admin_doc_2/CMS_API_SPECIFICATION.md). Uploads are multipart
 * and go straight to the backend: nothing is stored or faked here.
 */

const e = endpoints.cms;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function shaped<T>(...keys: string[]): Validator<T> {
  return (value): value is T => isRecord(value) && keys.every((key) => key in value);
}

function pageOf<T>(item: Validator<T>): Validator<Page<T>> {
  return (value): value is Page<T> => isRecord(value) && Array.isArray(value.items) && value.items.every((entry) => item(entry)) && typeof value.total === "number";
}

const contentPage = shaped<ContentPage>("id", "kind", "draft", "published", "version");
const pageSummary = shaped<ContentPageSummary>("id", "kind", "status", "title");
const revisionSummary = shaped<RevisionSummary>("id", "number", "kind", "editor");
const pageRevision = shaped<Revision<ContentPageInput>>("id", "number", "snapshot");
const articleRevision = shaped<Revision<BlogPostInput>>("id", "number", "snapshot");
const saveResult = shaped<SaveResult>("id", "version", "updatedAt");
const media = shaped<ContentMedia>("id", "url", "variants", "mimeType");
const publicPage = shaped<PublicContentPage>("id", "slug", "locale", "translation");
const nothing: Validator<unknown> = (value): value is unknown => value !== undefined;

const query = (list: ListQuery) => ({ ...list });

async function getOrNull<T>(path: string, validator: Validator<T>, options: { authenticated?: boolean; locale?: string } = {}): Promise<T | null> {
  try {
    return parse(validator, await apiRequest(path, options));
  } catch (error) {
    if (isApiError(error) && error.code === "not_found") return null;
    throw error;
  }
}

async function send<T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, validator: Validator<T>, ctx: MutationContext, body: Record<string, unknown> = {}): Promise<T> {
  return parse(validator, await apiRequest(path, { method, body: { ...body, reason: ctx.reason } }));
}

function uploadForm(file: File, meta: UploadMeta, ctx: MutationContext): FormData {
  const form = new FormData();
  form.set("file", file);
  form.set("alt", meta.alt);
  form.set("caption", meta.caption);
  form.set("clientWidth", String(Math.round(meta.width)));
  form.set("clientHeight", String(Math.round(meta.height)));
  form.set("reason", ctx.reason);
  return form;
}

export const httpCmsService: CmsService = {
  pages: {
    list: async (list) => parse(pageOf(pageSummary), await apiRequest(e.pages, { query: query(list) })),
    get: (id) => getOrNull(e.page(id), contentPage),
    create: (input, ctx) => send("POST", e.pages, contentPage, ctx, { ...input }),
    saveDraft: (id, input, baseVersion, autosave, ctx) => send("PUT", e.pageAction(id, "draft"), saveResult, ctx, { ...input, baseVersion, autosave }),
    publish: (id, locales, ctx) => send("POST", e.pageAction(id, "publish"), contentPage, ctx, { locales }),
    unpublish: (id, locales, ctx) => send("POST", e.pageAction(id, "unpublish"), contentPage, ctx, { locales }),
    archive: (id, ctx) => send("POST", e.pageAction(id, "archive"), contentPage, ctx),
    restoreArchived: (id, ctx) => send("POST", e.pageAction(id, "unarchive"), contentPage, ctx),
    slugAvailable: async (slug, excludeId) => parse(shaped<{ available: boolean }>("available"), await apiRequest(e.pageSlugCheck, { query: { slug, excludeId: excludeId ?? undefined } })).available,
    revisions: async (id) => parse(arrayOf(revisionSummary), await apiRequest(e.pageRevisions(id))),
    revision: (id, revisionId) => getOrNull(e.pageRevision(id, revisionId), pageRevision),
    restoreRevision: (id, revisionId, ctx) => send("POST", `${e.pageRevision(id, revisionId)}/restore`, contentPage, ctx),
  },
  articles: {
    revisions: async (id) => parse(arrayOf(revisionSummary), await apiRequest(e.articleRevisions(id))),
    revision: (id, revisionId) => getOrNull(e.articleRevision(id, revisionId), articleRevision),
    restoreRevision: (id, revisionId, ctx) => send("POST", `${e.articleRevision(id, revisionId)}/restore`, saveResult, ctx),
  },
  media: {
    list: async (list) => parse(pageOf(media), await apiRequest(e.media, { query: query(list) })),
    get: (id) => getOrNull(e.mediaItem(id), media),
    upload: async (file, meta, ctx) => parse(media, await apiRequest(e.media, { method: "POST", body: uploadForm(file, meta, ctx) })),
    update: (id, meta, ctx) => send("PATCH", e.mediaItem(id), media, ctx, { ...meta }),
    replace: async (id, file, meta, ctx) => parse(media, await apiRequest(e.mediaFile(id), { method: "PUT", body: uploadForm(file, meta, ctx) })),
    remove: async (id, ctx) => {
      await send("DELETE", e.mediaItem(id), nothing, ctx);
    },
  },
};

export const httpPublicContentService: PublicContentService = {
  page: (slug, locale) => getOrNull(endpoints.pages.bySlug(slug), publicPage, { authenticated: false, locale }),
  pages: async (locale) => parse(arrayOf(publicPage), await apiRequest(endpoints.pages.list, { authenticated: false, locale })),
};
