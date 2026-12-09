"use client";

import { CircleAlert, ImageUp, LoaderCircle, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { listMediaAction } from "@/features/cms/actions";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { ContentMedia } from "@/types/cms";
import { ACCEPTED_IMAGES, MAX_IMAGE_BYTES, measureImage, UploadError, uploadMedia } from "./upload";

/*
 * Media picker: upload new images (with progress, failure and retry) or pick
 * from the library. Used by the editor (image, gallery, image + text) and by
 * the featured / Open Graph image fields.
 */

interface Job {
  key: string;
  file: File;
  progress: number;
  error: string | null;
  done: ContentMedia | null;
}

interface MediaDialogProps {
  open: boolean;
  onClose: () => void;
  onSelect: (media: ContentMedia[]) => void;
  multiple?: boolean;
  /** Replaces this media item's file instead of creating a new one. */
  replaceId?: string;
  title?: string;
}

export function MediaDialog({ open, onClose, onSelect, multiple = false, replaceId, title }: MediaDialogProps) {
  const t = useT();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<"upload" | "library">("upload");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [dragging, setDragging] = useState(false);
  const [library, setLibrary] = useState<ContentMedia[]>([]);
  const [loading, setLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const update = useCallback((key: string, change: Partial<Job>) => setJobs((current) => current.map((job) => (job.key === key ? { ...job, ...change } : job))), []);

  const run = useCallback(
    async (job: Job) => {
      update(job.key, { error: null, progress: 0 });
      try {
        if (!ACCEPTED_IMAGES.some((type) => type === job.file.type)) throw new UploadError(t("cms.media.badType"), 422);
        if (job.file.size > MAX_IMAGE_BYTES) throw new UploadError(t("cms.media.tooLarge"), 422);
        const size = await measureImage(job.file).catch(() => {
          throw new UploadError(t("cms.media.unreadable"), 422);
        });
        const media = await uploadMedia(job.file, { alt: "", caption: "", ...size }, (progress) => update(job.key, { progress }), { replaceId });
        update(job.key, { done: media, progress: 1 });
        setLibrary((current) => [media, ...current.filter((item) => item.id !== media.id)]);
        setPicked((current) => (multiple ? [...current, media.id] : [media.id]));
      } catch (error) {
        const message = error instanceof UploadError && error.message ? error.message : error instanceof UploadError && error.status === 403 ? t("cms.media.forbidden") : t("cms.media.failed");
        update(job.key, { error: message });
      }
    },
    [multiple, replaceId, t, update],
  );

  const add = (files: FileList | File[]) => {
    const list = Array.from(files).slice(0, multiple && !replaceId ? 12 : 1);
    const next = list.map((file, index) => ({ key: `${Date.now()}-${index}-${file.name}`, file, progress: 0, error: null, done: null }));
    setJobs((current) => [...next, ...current]);
    for (const job of next) void run(job);
  };

  useEffect(() => {
    if (!open || tab !== "library") return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const outcome = await listMediaAction(query, 1);
      if (cancelled) return;
      setLoading(false);
      if (outcome.ok) {
        setLibrary(outcome.data.items);
        setLibraryError(null);
      } else setLibraryError(outcome.message);
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, tab, query]);

  const close = () => {
    setJobs([]);
    setPicked([]);
    onClose();
  };

  const confirm = () => {
    const chosen = picked.map((id) => library.find((item) => item.id === id) ?? jobs.find((job) => job.done?.id === id)?.done).filter((item): item is ContentMedia => Boolean(item));
    if (chosen.length) onSelect(chosen);
    close();
  };

  const busy = jobs.some((job) => !job.done && !job.error);

  return (
    <Dialog
      open={open}
      onClose={close}
      title={title ?? t(replaceId ? "cms.media.replaceTitle" : multiple ? "cms.media.pickMany" : "cms.media.pickOne")}
      className="desktop:max-w-[760px]"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={close}>{t("admin.actions.cancel")}</Button>
          <Button onClick={confirm} disabled={busy || picked.length === 0}>{t(multiple ? "cms.media.insertCount" : "cms.media.insert", { count: picked.length })}</Button>
        </div>
      }
    >
      {replaceId ? null : (
        <div role="tablist" className="mb-4 flex gap-1 rounded-control bg-surface-subtle p-1">
          {(["upload", "library"] as const).map((value) => (
            <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={cn("h-8 flex-1 rounded-sm text-small font-medium", tab === value ? "bg-surface text-ink shadow-card" : "text-ink-secondary")}>
              {t(value === "upload" ? "cms.media.upload" : "cms.media.library")}
            </button>
          ))}
        </div>
      )}
      {tab === "upload" || replaceId ? (
        <div className="grid gap-3">
          <label
            htmlFor={inputId}
            onDragOver={(event: DragEvent) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event: DragEvent) => {
              event.preventDefault();
              setDragging(false);
              add(event.dataTransfer.files);
            }}
            className={cn("flex cursor-pointer flex-col items-center gap-2 rounded-tile border-2 border-dashed px-4 py-8 text-center", dragging ? "border-primary bg-primary-tint" : "border-border hover:border-border-strong")}
          >
            <ImageUp className="size-7 text-ink-subtle" aria-hidden="true" />
            <span className="text-small font-medium text-ink">{t("cms.media.dropHere")}</span>
            <span className="text-caption text-ink-subtle">{t("cms.media.rules")}</span>
          </label>
          <input ref={input} id={inputId} type="file" className="sr-only" accept={ACCEPTED_IMAGES.join(",")} multiple={multiple && !replaceId} onChange={(event) => event.target.files && add(event.target.files)} />
          <ul className="grid gap-2">
            {jobs.map((job) => (
              <li key={job.key} className="flex items-center gap-3 rounded-tile border border-border px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-small text-ink">{job.file.name}</span>
                  {job.error ? (
                    <span role="alert" className="flex items-center gap-1 text-caption text-danger"><CircleAlert className="size-3.5" aria-hidden="true" />{job.error}</span>
                  ) : (
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-subtle" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(job.progress * 100)} aria-label={t("cms.media.progress")}>
                      <span className={cn("block h-full rounded-full transition-[width]", job.done ? "bg-success-bright" : "bg-primary")} style={{ width: `${Math.round(job.progress * 100)}%` }} />
                    </span>
                  )}
                </span>
                {job.error ? (
                  <button type="button" onClick={() => void run(job)} className="flex size-8 items-center justify-center rounded-sm text-ink-secondary hover:bg-surface-subtle" aria-label={t("cms.media.retry")} title={t("cms.media.retry")}>
                    <RefreshCw className="size-4" aria-hidden="true" />
                  </button>
                ) : job.done ? (
                  <span className="text-caption font-medium text-success">{t("cms.media.uploaded")}</span>
                ) : (
                  <LoaderCircle className="size-4 animate-spin text-ink-subtle" aria-hidden="true" />
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="grid gap-3">
          <label className="relative block">
            <span className="sr-only">{t("cms.media.search")}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("cms.media.search")} className="h-10 w-full rounded-control border border-border pl-9 pr-3 text-small outline-none focus:border-primary" />
          </label>
          {libraryError ? <p role="alert" className="text-small text-danger">{libraryError}</p> : null}
          {loading && library.length === 0 ? <p className="text-small text-ink-subtle">{t("cms.media.loading")}</p> : null}
          {!loading && library.length === 0 && !libraryError ? <p className="text-small text-ink-subtle">{t("cms.media.empty")}</p> : null}
          <ul className="grid max-h-[50vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
            {library.map((media) => {
              const selected = picked.includes(media.id);
              return (
                <li key={media.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPicked((current) => (selected ? current.filter((id) => id !== media.id) : multiple ? [...current, media.id] : [media.id]))}
                    className={cn("block w-full overflow-hidden rounded-tile border-2", selected ? "border-primary" : "border-transparent hover:border-border-strong")}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- media library thumbnails from the backend */}
                    <img src={media.variants.thumb} alt={media.alt || media.filename} loading="lazy" className="aspect-square w-full bg-surface-subtle object-cover" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Dialog>
  );
}
