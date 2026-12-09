import "server-only";

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { serverEnv } from "@/config/env";
import { loadSnapshot, restoreArray, restoreMap, saveSnapshot, snapshotTime } from "@/mocks/persist";
import type { AuditActor, BlogPostInput } from "@/types/admin";
import type { ContentMedia, ContentPage, ContentPageInput, Revision, RevisionKind, RevisionSummary } from "@/types/cms";
import { seedPages } from "./seed";

/*
 * Development-only CMS data: website pages, revisions of pages and articles,
 * the published copy of each article, and uploaded media (metadata plus the
 * bytes, kept in .mock-data/cms-media/ so they survive a restart). Shared by
 * services/mock/cms.ts and the blog part of services/mock/admin.ts.
 */

export const cms = {
  pages: seedPages(),
  pageRevisions: new Map<string, Revision<ContentPageInput>[]>(),
  articleRevisions: new Map<string, Revision<BlogPostInput>[]>(),
  /** What the public sees for each article: the copy taken at the last publish. */
  publishedArticles: new Map<string, BlogPostInput>(),
  media: [] as ContentMedia[],
  sequence: 5000,
};

const SNAPSHOT = "cms";
const MEDIA_DIR = join(process.cwd(), ".mock-data", "cms-media");
const memoryFiles = new Map<string, Uint8Array>();

let loadedAt = 0;

function load(): void {
  const saved = loadSnapshot(SNAPSHOT);
  loadedAt = snapshotTime(SNAPSHOT);
  if (!saved) return;
  if (typeof saved.sequence === "number") cms.sequence = saved.sequence;
  restoreArray<ContentPage>(cms.pages, saved.pages);
  restoreArray<ContentMedia>(cms.media, saved.media);
  restoreMap(cms.pageRevisions, saved.pageRevisions);
  restoreMap(cms.articleRevisions, saved.articleRevisions);
  restoreMap(cms.publishedArticles, saved.publishedArticles);
}
load();

/**
 * The media upload route handler and the console pages can run in separate
 * module instances in development, so service calls re-read the snapshot when
 * another instance wrote a newer one, and writes are immediate.
 */
export function syncCms(): void {
  if (snapshotTime(SNAPSHOT) > loadedAt) load();
}

export function persistCms(): void {
  saveSnapshot(SNAPSHOT, () => ({ ...cms }), true);
  loadedAt = snapshotTime(SNAPSHOT);
}

export const cmsId = (prefix: string) => `${prefix}_${(cms.sequence += 1).toString(36)}`;

/** Appends a revision and returns it. Revisions are never edited or deleted (retention: CMS_DATABASE_DESIGN.md). */
export function addRevision<T>(
  store: Map<string, Revision<T>[]>,
  entity: RevisionSummary["entity"],
  entityId: string,
  kind: RevisionKind,
  snapshot: T,
  editor: AuditActor,
  details: { locale?: RevisionSummary["locale"]; changes?: string[]; note?: string } = {},
): Revision<T> {
  const list = store.get(entityId) ?? [];
  const last = list[0];
  // Autosaves within two minutes of the previous autosave by the same editor replace it instead of piling up.
  if (kind === "autosaved" && last?.kind === "autosaved" && last.editor.id === editor.id && Date.now() - Date.parse(last.createdAt) < 120_000) {
    last.snapshot = structuredClone(snapshot);
    last.createdAt = new Date().toISOString();
    last.changes = [...new Set([...last.changes, ...(details.changes ?? [])])];
    persistCms();
    return last;
  }
  const revision: Revision<T> = {
    id: cmsId("rev"),
    entity,
    entityId,
    number: (last?.number ?? 0) + 1,
    kind,
    locale: details.locale ?? null,
    editor,
    createdAt: new Date().toISOString(),
    changes: details.changes ?? [],
    note: details.note ?? "",
    snapshot: structuredClone(snapshot),
  };
  store.set(entityId, [revision, ...list]);
  persistCms();
  return revision;
}

export function summaries<T>(list: Revision<T>[] | undefined): RevisionSummary[] {
  return (list ?? []).map((revision) => {
    const { snapshot, ...summary } = revision;
    void snapshot;
    return structuredClone(summary);
  });
}

// ------------------------------------------------------------ media bytes

const safeName = (id: string) => id.replace(/[^\w.-]/g, "");

export function writeMediaFile(id: string, bytes: Uint8Array): void {
  memoryFiles.set(id, bytes);
  if (!serverEnv.mockPersistence) return;
  try {
    mkdirSync(MEDIA_DIR, { recursive: true });
    writeFileSync(join(MEDIA_DIR, safeName(id)), bytes);
  } catch {
    // Read-only file system: the file lasts until the server stops.
  }
}

export function readMediaFile(id: string): Uint8Array | null {
  const cached = memoryFiles.get(id);
  if (cached) return cached;
  if (!serverEnv.mockPersistence) return null;
  try {
    const bytes = new Uint8Array(readFileSync(join(MEDIA_DIR, safeName(id))));
    memoryFiles.set(id, bytes);
    return bytes;
  } catch {
    return null;
  }
}

export function deleteMediaFile(id: string): void {
  memoryFiles.delete(id);
  if (!serverEnv.mockPersistence) return;
  try {
    rmSync(join(MEDIA_DIR, safeName(id)), { force: true });
  } catch {
    // Nothing to remove.
  }
}
