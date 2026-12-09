import type { AuditActor } from "@/types/admin";

/*
 * Content management (Documentation Package 2): the rich-text document format
 * shared by Blog articles and Website Content pages, content media and the
 * draft → published lifecycle. The backend owns validation, storage and
 * sanitisation; lib/content/schema.ts mirrors its rules so the console can
 * refuse bad content before sending it.
 */

export type ContentLocale = "en" | "bn";

export const CONTENT_LOCALES: readonly ContentLocale[] = ["en", "bn"];

/** A JSON value allowed inside node attributes (gallery items are objects). */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface RichMark {
  type: string;
  attrs?: Record<string, JsonValue>;
}

/** One ProseMirror/Tiptap JSON node. Only the types in lib/content/schema.ts are accepted. */
export interface RichNode {
  type: string;
  attrs?: Record<string, JsonValue>;
  content?: RichNode[];
  marks?: RichMark[];
  text?: string;
}

/** The canonical editable document: versioned Tiptap JSON. Never HTML, never base64 media. */
export interface ContentDocument {
  schemaVersion: number;
  doc: RichNode;
}

// ---------------------------------------------------------------- media

export type MediaKind = "image";

/** Sizes the backend generates for every uploaded image. */
export interface MediaVariants {
  thumb: string;
  medium: string;
  large: string;
}

export interface ContentMedia {
  id: string;
  kind: MediaKind;
  /** Original-size delivery URL (CDN). Documents store this id and URL, never the file. */
  url: string;
  variants: MediaVariants;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  alt: string;
  caption: string;
  /** How many articles and pages reference it (backend-computed). */
  usageCount: number;
  createdAt: string;
  createdBy: AuditActor;
  updatedAt: string;
}

export interface MediaMetaInput {
  alt: string;
  caption: string;
}

/** A gallery entry, stored inside the gallery node's `images` attribute. */
export interface GalleryItem {
  mediaId: string | null;
  src: string;
  alt: string;
  caption: string;
}

// ---------------------------------------------------------------- lifecycle

export type ContentStatus = "draft" | "published" | "unpublished" | "archived";

export type RevisionKind = "created" | "draft_saved" | "autosaved" | "published" | "unpublished" | "restored" | "archived";

export type RevisionEntity = "article" | "page";

export interface RevisionSummary {
  id: string;
  entity: RevisionEntity;
  entityId: string;
  /** 1, 2, 3… per entity. */
  number: number;
  kind: RevisionKind;
  /** Pages: which language changed; articles: the article's language. */
  locale: ContentLocale | null;
  editor: AuditActor;
  createdAt: string;
  /** Changed field names, e.g. ["title", "document"]. */
  changes: string[];
  note: string;
}

export interface Revision<T> extends RevisionSummary {
  snapshot: T;
}

// ---------------------------------------------------------------- website pages

/** System pages ship with Stayverz; `custom` pages are created by Super Admin. */
export type PageKind = "about" | "contact" | "terms" | "privacy" | "refund" | "custom";

/** Legal pages: never deletable, explicit publishing, every action audited. */
export const PROTECTED_PAGE_KINDS: readonly PageKind[] = ["terms", "privacy", "refund"];

export interface PageSeo {
  metaTitle: string;
  metaDescription: string;
  ogImage: string;
  robotsIndex: boolean;
}

/** One language of a page. */
export interface PageTranslation {
  title: string;
  summary: string;
  document: ContentDocument;
  seo: PageSeo;
}

export interface ContentPageInput {
  slug: string;
  translations: Partial<Record<ContentLocale, PageTranslation>>;
}

export interface ContentPage {
  id: string;
  kind: PageKind;
  slug: string;
  /** Legal pages (PROTECTED_PAGE_KINDS). */
  protected: boolean;
  status: ContentStatus;
  /** The working copy editors change. Never shown to the public. */
  draft: ContentPageInput;
  /** What the public sees, per language; null when that language is not live. */
  published: Partial<Record<ContentLocale, PageTranslation>>;
  publishedSlug: string | null;
  /** Languages whose draft differs from the published copy. */
  unpublishedChanges: ContentLocale[];
  /** Optimistic-concurrency counter; saves send the version they started from. */
  version: number;
  createdAt: string;
  updatedAt: string;
  updatedBy: AuditActor | null;
  publishedAt: string | null;
  publishedBy: AuditActor | null;
}

/** List rows: no documents. */
export interface ContentPageSummary {
  id: string;
  kind: PageKind;
  slug: string;
  protected: boolean;
  status: ContentStatus;
  title: string;
  /** Languages with a draft, and languages that are live. */
  draftLocales: ContentLocale[];
  publishedLocales: ContentLocale[];
  unpublishedChanges: ContentLocale[];
  updatedAt: string;
  updatedBy: AuditActor | null;
  publishedAt: string | null;
}

/** What public routes get: one published language of a page. */
export interface PublicContentPage {
  id: string;
  kind: PageKind;
  slug: string;
  locale: ContentLocale;
  translation: PageTranslation;
  /** Other public languages of this page (hreflang). */
  locales: ContentLocale[];
  publishedAt: string;
  updatedAt: string;
}

/** Result of a save: the new version, so the next autosave can send it. */
export interface SaveResult {
  id: string;
  version: number;
  updatedAt: string;
}
