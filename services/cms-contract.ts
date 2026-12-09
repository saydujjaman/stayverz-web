import type { MutationContext, Page } from "@/types/admin";
import type {
  ContentLocale,
  ContentMedia,
  ContentPage,
  ContentPageInput,
  ContentPageSummary,
  MediaMetaInput,
  PublicContentPage,
  Revision,
  RevisionSummary,
  SaveResult,
} from "@/types/cms";
import type { BlogPostInput, ListQuery } from "@/types/admin";

/*
 * Content management (Documentation Package 2). Two implementations:
 * services/mock/cms.ts (development sample data) and services/http/cms.ts
 * (the Node.js API, docs/backend/admin_doc_2/CMS_API_SPECIFICATION.md).
 * Blog article CRUD stays on AdminService.blog (Package 1); this adds what
 * articles and pages share: revisions, media and website pages.
 */

export interface UploadMeta {
  alt: string;
  caption: string;
  /** Browser-measured size; the backend measures again and its values win. */
  width: number;
  height: number;
}

export interface CmsService {
  pages: {
    list(query: ListQuery): Promise<Page<ContentPageSummary>>;
    get(id: string): Promise<ContentPage | null>;
    /** Custom pages only; system pages exist from the start. Always a draft. */
    create(input: ContentPageInput, ctx: MutationContext): Promise<ContentPage>;
    /** Saves the working copy. Never changes what the public sees. 409 when `baseVersion` is stale. */
    saveDraft(id: string, input: ContentPageInput, baseVersion: number, autosave: boolean, ctx: MutationContext): Promise<SaveResult>;
    /** Copies the draft of these languages to the public copy. */
    publish(id: string, locales: ContentLocale[], ctx: MutationContext): Promise<ContentPage>;
    /** Takes these languages offline (all when empty). The draft is kept. */
    unpublish(id: string, locales: ContentLocale[], ctx: MutationContext): Promise<ContentPage>;
    /** Soft delete. Refused (422 `protected_page`) for legal pages. */
    archive(id: string, ctx: MutationContext): Promise<ContentPage>;
    restoreArchived(id: string, ctx: MutationContext): Promise<ContentPage>;
    slugAvailable(slug: string, excludeId: string | null): Promise<boolean>;
    revisions(id: string): Promise<RevisionSummary[]>;
    revision(id: string, revisionId: string): Promise<Revision<ContentPageInput> | null>;
    /** Copies a revision into the draft (never straight to the public copy). */
    restoreRevision(id: string, revisionId: string, ctx: MutationContext): Promise<ContentPage>;
  };
  articles: {
    revisions(id: string): Promise<RevisionSummary[]>;
    revision(id: string, revisionId: string): Promise<Revision<BlogPostInput> | null>;
    /** Copies a revision into the article's working copy. */
    restoreRevision(id: string, revisionId: string, ctx: MutationContext): Promise<SaveResult>;
  };
  media: {
    list(query: ListQuery): Promise<Page<ContentMedia>>;
    get(id: string): Promise<ContentMedia | null>;
    /** The backend validates type and size, measures, strips metadata and builds the variants. */
    upload(file: File, meta: UploadMeta, ctx: MutationContext): Promise<ContentMedia>;
    update(id: string, meta: MediaMetaInput, ctx: MutationContext): Promise<ContentMedia>;
    /** New file, same id: every document that uses it shows the new image. */
    replace(id: string, file: File, meta: UploadMeta, ctx: MutationContext): Promise<ContentMedia>;
    /** 409 `media_in_use` while a published article or page uses it. */
    remove(id: string, ctx: MutationContext): Promise<void>;
  };
}

/** Public website pages. Must not read cookies, so results can be cached. */
export interface PublicContentService {
  page(slug: string, locale: ContentLocale): Promise<PublicContentPage | null>;
  /** Every published page in a language (sitemap, footer). */
  pages(locale: ContentLocale): Promise<PublicContentPage[]>;
}

/** The size limits shared by the console and the backend (CMS_MEDIA_MANAGEMENT.md). */
export const MEDIA_RULES = {
  mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"] as const,
  maxBytes: 10 * 1024 * 1024,
  maxPixels: 40_000_000,
  minDimension: 32,
} as const;
