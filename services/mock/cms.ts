import "server-only";

import { ApiError } from "@/lib/api/errors";
import { addRevision, cms, cmsId, deleteMediaFile, persistCms, summaries, syncCms, writeMediaFile } from "@/mocks/cms/store";
import type { AuditActor } from "@/types/admin";
import { CONTENT_LOCALES, type ContentLocale, type ContentMedia, type ContentPage, type ContentPageInput, type ContentPageSummary, type PageTranslation, type PublicContentPage } from "@/types/cms";
import { MEDIA_RULES, type CmsService, type PublicContentService, type UploadMeta } from "../cms-contract";
import { articleRevisionStore, matchesText, oneIn, paginate, record, restoreArticleRevision } from "./admin";

/*
 * Development CMS adapter. Mirrors the backend rules in
 * docs/backend/admin_doc_2 (lifecycle, legal-page protection, optimistic
 * concurrency, media validation) so the console behaves as it will against
 * the API. Never used when STAYVERZ_API_MODE=api.
 */

const now = () => new Date().toISOString();

function notFound(): never {
  throw new ApiError("not_found", "", 404);
}

function findPage(id: string): ContentPage {
  return cms.pages.find((page) => page.id === id) ?? notFound();
}

const titleOf = (page: ContentPage) => page.draft.translations.en?.title ?? page.draft.translations.bn?.title ?? page.slug;
const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

function changedLocales(page: ContentPage): ContentLocale[] {
  return CONTENT_LOCALES.filter((locale) => {
    const draft = page.draft.translations[locale];
    if (!draft) return false;
    return !same(draft, page.published[locale]) || (page.published[locale] !== undefined && page.draft.slug !== page.publishedSlug);
  });
}

function refresh(page: ContentPage, actor: AuditActor | null): void {
  page.unpublishedChanges = changedLocales(page);
  page.updatedAt = now();
  if (actor) page.updatedBy = actor;
  persistCms();
}

function summaryOf(page: ContentPage): ContentPageSummary {
  return {
    id: page.id,
    kind: page.kind,
    slug: page.slug,
    protected: page.protected,
    status: page.status,
    title: titleOf(page),
    draftLocales: CONTENT_LOCALES.filter((locale) => page.draft.translations[locale]),
    publishedLocales: CONTENT_LOCALES.filter((locale) => page.published[locale]),
    unpublishedChanges: [...page.unpublishedChanges],
    updatedAt: page.updatedAt,
    updatedBy: page.updatedBy,
    publishedAt: page.publishedAt,
  };
}

function changedFields(before: ContentPageInput, after: ContentPageInput): string[] {
  const fields: string[] = [];
  if (before.slug !== after.slug) fields.push("slug");
  for (const locale of CONTENT_LOCALES) {
    const from = before.translations[locale];
    const to = after.translations[locale];
    if (same(from, to)) continue;
    if (!from || !to) {
      fields.push(`${locale}`);
      continue;
    }
    for (const key of ["title", "summary", "document", "seo"] as const) if (!same(from[key], to[key])) fields.push(`${locale}.${key}`);
  }
  return fields;
}

function slugTaken(slug: string, excludeId: string | null): boolean {
  return cms.pages.some((page) => page.id !== excludeId && page.status !== "archived" && (page.slug === slug || page.publishedSlug === slug));
}

function sniffImage(bytes: Uint8Array): string | null {
  const starts = (...values: number[]) => values.every((value, index) => bytes[index] === value);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0x47, 0x49, 0x46, 0x38)) return "image/gif";
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70 && bytes[8] === 0x61 && bytes[9] === 0x76 && bytes[10] === 0x69) return "image/avif";
  return null;
}

async function readImage(file: File, meta: UploadMeta): Promise<{ bytes: Uint8Array; mimeType: string }> {
  if (file.size === 0 || file.size > MEDIA_RULES.maxBytes) throw new ApiError("validation", "", 422, { file: "file_too_large" });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mimeType = sniffImage(bytes);
  if (!mimeType || !MEDIA_RULES.mimeTypes.some((type) => type === mimeType)) throw new ApiError("validation", "", 422, { file: "file_type" });
  if (meta.width < MEDIA_RULES.minDimension || meta.height < MEDIA_RULES.minDimension || meta.width * meta.height > MEDIA_RULES.maxPixels) throw new ApiError("validation", "", 422, { file: "file_dimensions" });
  return { bytes, mimeType };
}

function mediaUrl(id: string, filename: string, version: number): string {
  // Served by app/cms/media/[id]/[file]/route.ts in mock mode only; the backend returns CDN URLs.
  return `/cms/media/${encodeURIComponent(id)}/${encodeURIComponent(filename)}?v=${version}`;
}

function cleanName(name: string): string {
  return (name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "") || "image").slice(0, 80);
}

/** Whether a published article or page references this media id (or its URL). */
function mediaInUse(media: ContentMedia): boolean {
  const needle = (value: string) => value.includes(media.id) || value.includes(`/cms/media/${media.id}/`);
  const published = [...cms.publishedArticles.values(), ...cms.pages.flatMap((page) => Object.values(page.published))];
  return published.some((item) => needle(JSON.stringify(item)));
}

function usageCount(media: ContentMedia): number {
  const needle = (value: unknown) => JSON.stringify(value).includes(`/cms/media/${media.id}/`);
  return cms.pages.filter((page) => needle(page.draft) || needle(page.published)).length + [...cms.publishedArticles.values()].filter(needle).length;
}

export const mockCmsService: CmsService = {
  pages: {
    async list(query) {
      syncCms();
      const items = cms.pages
        .filter((page) => (query.status ? oneIn(query.status, page.status) : page.status !== "archived"))
        .filter((page) => !query.type || CONTENT_LOCALES.some((locale) => oneIn(query.type, locale) && page.draft.translations[locale]))
        .filter((page) => matchesText(query, page.slug, ...CONTENT_LOCALES.map((locale) => page.draft.translations[locale]?.title)))
        .map(summaryOf);
      return structuredClone(paginate(items, query, "updatedAt"));
    },
    async get(id) {
      syncCms();
      const page = cms.pages.find((item) => item.id === id);
      return page ? structuredClone(page) : null;
    },
    async create(input, ctx) {
      syncCms();
      if (slugTaken(input.slug, null)) throw new ApiError("conflict", "", 409, { slug: "slug_taken" });
      const page: ContentPage = {
        id: cmsId("page"),
        kind: "custom",
        slug: input.slug,
        protected: false,
        status: "draft",
        draft: structuredClone(input),
        published: {},
        publishedSlug: null,
        unpublishedChanges: [],
        version: 1,
        createdAt: now(),
        updatedAt: now(),
        updatedBy: ctx.actor,
        publishedAt: null,
        publishedBy: null,
      };
      cms.pages.unshift(page);
      refresh(page, ctx.actor);
      addRevision(cms.pageRevisions, "page", page.id, "created", page.draft, ctx.actor, { changes: ["slug", ...CONTENT_LOCALES.filter((locale) => input.translations[locale])] });
      record(ctx, "page.created", { type: "page", id: page.id, label: titleOf(page) });
      return structuredClone(page);
    },
    async saveDraft(id, input, baseVersion, autosave, ctx) {
      syncCms();
      const page = findPage(id);
      if (page.status === "archived") throw new ApiError("conflict", "", 409, { status: "archived" });
      if (baseVersion !== page.version) throw new ApiError("conflict", "", 409, { version: "stale_version" });
      if (page.kind !== "custom" && input.slug !== page.slug && page.publishedSlug) throw new ApiError("validation", "", 422, { slug: "system_slug" });
      if (input.slug !== page.slug && slugTaken(input.slug, id)) throw new ApiError("conflict", "", 409, { slug: "slug_taken" });
      const changes = changedFields(page.draft, input);
      if (changes.length === 0) return { id, version: page.version, updatedAt: page.updatedAt };
      page.draft = structuredClone(input);
      page.slug = input.slug;
      page.version += 1;
      refresh(page, ctx.actor);
      addRevision(cms.pageRevisions, "page", id, autosave ? "autosaved" : "draft_saved", page.draft, ctx.actor, { changes });
      // Autosaves are not audited one by one (CMS_REVISION_AND_PUBLISHING.md); explicit saves are.
      if (!autosave) record(ctx, "page.draft_saved", { type: "page", id, label: titleOf(page) }, { changes: changes.map((field) => ({ field, from: "", to: "changed" })) });
      return { id, version: page.version, updatedAt: page.updatedAt };
    },
    async publish(id, locales, ctx) {
      syncCms();
      const page = findPage(id);
      if (page.status === "archived") throw new ApiError("conflict", "", 409, { status: "archived" });
      const chosen = locales.filter((locale) => page.draft.translations[locale]);
      if (chosen.length === 0) throw new ApiError("validation", "", 422, { locales: "nothing_to_publish" });
      for (const locale of chosen) {
        const draft = page.draft.translations[locale];
        if (!draft?.title.trim()) throw new ApiError("validation", "", 422, { [`${locale}.title`]: "required" });
        page.published[locale] = structuredClone(draft);
      }
      page.publishedSlug = page.draft.slug;
      page.status = "published";
      page.publishedAt = now();
      page.publishedBy = ctx.actor;
      page.version += 1;
      refresh(page, ctx.actor);
      for (const locale of chosen) addRevision(cms.pageRevisions, "page", id, "published", page.draft, ctx.actor, { locale, note: ctx.reason });
      record(ctx, "page.published", { type: "page", id, label: titleOf(page) }, { sensitive: page.protected, changes: [{ field: "locales", from: "", to: chosen.join(", ") }] });
      return structuredClone(page);
    },
    async unpublish(id, locales, ctx) {
      syncCms();
      const page = findPage(id);
      const chosen = (locales.length ? locales : CONTENT_LOCALES).filter((locale) => page.published[locale]);
      if (chosen.length === 0) throw new ApiError("conflict", "", 409, { status: "not_published" });
      for (const locale of chosen) delete page.published[locale];
      if (CONTENT_LOCALES.every((locale) => !page.published[locale])) {
        page.status = "unpublished";
        page.publishedSlug = null;
      }
      page.version += 1;
      refresh(page, ctx.actor);
      for (const locale of chosen) addRevision(cms.pageRevisions, "page", id, "unpublished", page.draft, ctx.actor, { locale, note: ctx.reason });
      record(ctx, "page.unpublished", { type: "page", id, label: titleOf(page) }, { sensitive: page.protected, changes: [{ field: "locales", from: chosen.join(", "), to: "" }] });
      return structuredClone(page);
    },
    async archive(id, ctx) {
      syncCms();
      const page = findPage(id);
      if (page.protected) throw new ApiError("validation", "", 422, { page: "protected_page" });
      if (page.kind !== "custom") throw new ApiError("validation", "", 422, { page: "system_page" });
      page.published = {};
      page.publishedSlug = null;
      page.status = "archived";
      page.version += 1;
      refresh(page, ctx.actor);
      addRevision(cms.pageRevisions, "page", id, "archived", page.draft, ctx.actor, { note: ctx.reason });
      record(ctx, "page.archived", { type: "page", id, label: titleOf(page) });
      return structuredClone(page);
    },
    async restoreArchived(id, ctx) {
      syncCms();
      const page = findPage(id);
      if (page.status !== "archived") throw new ApiError("conflict", "", 409, { status: "not_archived" });
      if (slugTaken(page.slug, id)) throw new ApiError("conflict", "", 409, { slug: "slug_taken" });
      page.status = "draft";
      page.version += 1;
      refresh(page, ctx.actor);
      record(ctx, "page.unarchived", { type: "page", id, label: titleOf(page) });
      return structuredClone(page);
    },
    async slugAvailable(slug, excludeId) {
      syncCms();
      return !slugTaken(slug, excludeId);
    },
    async revisions(id) {
      syncCms();
      findPage(id);
      return summaries(cms.pageRevisions.get(id));
    },
    async revision(id, revisionId) {
      syncCms();
      const found = cms.pageRevisions.get(id)?.find((revision) => revision.id === revisionId);
      return found ? structuredClone(found) : null;
    },
    async restoreRevision(id, revisionId, ctx) {
      syncCms();
      const page = findPage(id);
      const revision = cms.pageRevisions.get(id)?.find((item) => item.id === revisionId) ?? notFound();
      if (page.status === "archived") throw new ApiError("conflict", "", 409, { status: "archived" });
      const changes = changedFields(page.draft, revision.snapshot);
      page.draft = structuredClone(revision.snapshot);
      if (page.kind === "custom") page.slug = page.draft.slug;
      else page.draft.slug = page.slug;
      page.version += 1;
      refresh(page, ctx.actor);
      addRevision(cms.pageRevisions, "page", id, "restored", page.draft, ctx.actor, { changes, note: `#${revision.number}` });
      record(ctx, "page.revision_restored", { type: "page", id, label: titleOf(page) }, { sensitive: page.protected, changes: [{ field: "revision", from: "", to: `#${revision.number}` }] });
      return structuredClone(page);
    },
  },

  articles: {
    async revisions(id) {
      syncCms();
      return summaries(articleRevisionStore().get(id));
    },
    async revision(id, revisionId) {
      syncCms();
      const found = articleRevisionStore().get(id)?.find((revision) => revision.id === revisionId);
      return found ? structuredClone(found) : null;
    },
    restoreRevision: restoreArticleRevision,
  },

  media: {
    async list(query) {
      syncCms();
      const items = cms.media.filter((media) => matchesText(query, media.filename, media.alt, media.caption)).map((media) => ({ ...media, usageCount: usageCount(media) }));
      return structuredClone(paginate(items, query, "createdAt"));
    },
    async get(id) {
      syncCms();
      const media = cms.media.find((item) => item.id === id);
      return media ? structuredClone({ ...media, usageCount: usageCount(media) }) : null;
    },
    async upload(file, meta, ctx) {
      syncCms();
      const { bytes, mimeType } = await readImage(file, meta);
      const id = cmsId("med");
      const filename = cleanName(file.name);
      writeMediaFile(id, bytes);
      const url = mediaUrl(id, filename, 1);
      const media: ContentMedia = {
        id,
        kind: "image",
        url,
        variants: { thumb: url, medium: url, large: url },
        filename,
        mimeType,
        sizeBytes: bytes.byteLength,
        width: Math.round(meta.width),
        height: Math.round(meta.height),
        alt: meta.alt.slice(0, 200),
        caption: meta.caption.slice(0, 300),
        usageCount: 0,
        createdAt: now(),
        createdBy: ctx.actor,
        updatedAt: now(),
      };
      cms.media.unshift(media);
      persistCms();
      record(ctx, "media.uploaded", { type: "media", id, label: filename });
      return structuredClone(media);
    },
    async update(id, meta, ctx) {
      syncCms();
      const media = cms.media.find((item) => item.id === id) ?? notFound();
      media.alt = meta.alt.slice(0, 200);
      media.caption = meta.caption.slice(0, 300);
      media.updatedAt = now();
      persistCms();
      record(ctx, "media.updated", { type: "media", id, label: media.filename });
      return structuredClone(media);
    },
    async replace(id, file, meta, ctx) {
      syncCms();
      const media = cms.media.find((item) => item.id === id) ?? notFound();
      const { bytes, mimeType } = await readImage(file, meta);
      writeMediaFile(id, bytes);
      const version = Number(new URL(media.url, "http://local").searchParams.get("v") ?? "1") + 1;
      const url = mediaUrl(id, media.filename, version);
      Object.assign(media, { url, variants: { thumb: url, medium: url, large: url }, mimeType, sizeBytes: bytes.byteLength, width: Math.round(meta.width), height: Math.round(meta.height), updatedAt: now() });
      persistCms();
      record(ctx, "media.replaced", { type: "media", id, label: media.filename });
      return structuredClone(media);
    },
    async remove(id, ctx) {
      syncCms();
      const media = cms.media.find((item) => item.id === id) ?? notFound();
      if (mediaInUse(media)) throw new ApiError("conflict", "", 409, { media: "media_in_use" });
      cms.media.splice(cms.media.indexOf(media), 1);
      deleteMediaFile(id);
      persistCms();
      record(ctx, "media.deleted", { type: "media", id, label: media.filename });
    },
  },
};

function toPublic(page: ContentPage, locale: ContentLocale, translation: PageTranslation): PublicContentPage {
  return {
    id: page.id,
    kind: page.kind,
    slug: page.publishedSlug ?? page.slug,
    locale,
    translation: structuredClone(translation),
    locales: CONTENT_LOCALES.filter((item) => page.published[item]),
    publishedAt: page.publishedAt ?? page.updatedAt,
    updatedAt: page.updatedAt,
  };
}

export const mockPublicContentService: PublicContentService = {
  async page(slug, locale) {
    syncCms();
    const page = cms.pages.find((item) => item.status === "published" && item.publishedSlug === slug);
    const translation = page?.published[locale];
    return page && translation ? toPublic(page, locale, translation) : null;
  },
  async pages(locale) {
    syncCms();
    return cms.pages.flatMap((page) => {
      const translation = page.status === "published" ? page.published[locale] : undefined;
      return page.publishedSlug && translation ? [toPublic(page, locale, translation)] : [];
    });
  },
};

