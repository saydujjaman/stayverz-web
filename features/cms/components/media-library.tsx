"use client";

import { Search, Trash2, Upload } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ActionButton } from "@/components/admin/action-button";
import { TextareaField } from "@/components/admin/form-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { ContentMedia } from "@/types/cms";
import { deleteMediaAction, updateMediaAction } from "../actions";

const MediaDialog = dynamic(() => import("@/components/editor/media-dialog").then((module) => module.MediaDialog), { ssr: false });

function MediaCard({ media }: { media: ContentMedia }) {
  const { t, format } = useI18n();
  const [alt, setAlt] = useState(media.alt);
  const [caption, setCaption] = useState(media.caption);
  const [message, setMessage] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const dirty = alt !== media.alt || caption !== media.caption;
  return (
    <li className="grid content-start gap-3 rounded-card border border-border/80 bg-surface p-3 shadow-card">
      {/* eslint-disable-next-line @next/next/no-img-element -- media library thumbnail */}
      <img src={media.variants.thumb || media.url} alt={media.alt} loading="lazy" className="aspect-[4/3] w-full rounded-tile bg-surface-subtle object-cover" />
      <div className="text-caption text-ink-subtle">
        <p className="truncate font-medium text-ink" title={media.filename}>{media.filename}</p>
        <p>{media.width}×{media.height} · {format.number(Math.round(media.sizeBytes / 1024))} KB · {t("cms.media.usedIn", { count: media.usageCount })}</p>
      </div>
      <Input label={t("cms.media.alt")} value={alt} onChange={(event) => setAlt(event.target.value)} error={alt ? undefined : t("cms.media.altMissing")} maxLength={250} />
      <TextareaField label={t("cms.media.caption")} value={caption} onChange={(event) => setCaption(event.target.value)} rows={2} maxLength={300} />
      {message ? <p role="alert" className="text-caption text-danger">{message}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={!dirty} loading={pending} onClick={() => start(async () => {
          const outcome = await updateMediaAction(media.id, alt, caption);
          setMessage(outcome.ok ? null : outcome.message);
          if (outcome.ok) router.refresh();
        })}>{t("cms.media.saveMeta")}</Button>
        <Button size="sm" variant="ghost" onClick={() => setReplacing(true)}>{t("cms.media.replace")}</Button>
        <ActionButton action={(reason) => deleteMediaAction(media.id, reason)} label={t("cms.media.delete")} icon={<Trash2 className="size-4" aria-hidden="true" />} confirmTitle={t("cms.media.deleteTitle")} confirmBody={t("cms.media.deleteBody")} reason="required" variant="ghost" successMessage={t("cms.media.deleted")} disabled={media.usageCount > 0} />
      </div>
      {replacing ? <MediaDialog open replaceId={media.id} title={t("cms.media.replace")} onClose={() => setReplacing(false)} onSelect={() => { setReplacing(false); router.refresh(); }} /> : null}
    </li>
  );
}

/** The content media library: search, upload, alt text and captions, replace and delete. */
export function MediaLibrary({ items, query }: { items: ContentMedia[]; query: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [text, setText] = useState(query);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-2">
        <form className="flex min-w-0 flex-1 gap-2" onSubmit={(event) => { event.preventDefault(); router.push(`/admin/content/media${text ? `?q=${encodeURIComponent(text)}` : ""}`); }}>
          <Input label={t("cms.media.search")} value={text} onChange={(event) => setText(event.target.value)} className="min-w-0 flex-1" />
          <Button type="submit" variant="secondary" className="self-end" aria-label={t("cms.media.search")}><Search className="size-4" aria-hidden="true" /></Button>
        </form>
        <Button leadingIcon={<Upload className="size-4" aria-hidden="true" />} onClick={() => setUploading(true)}>{t("cms.media.upload")}</Button>
      </div>
      {items.length === 0 ? <p className="rounded-card border border-dashed border-border p-8 text-center text-small text-ink-subtle">{t("cms.media.empty")}</p> : null}
      <ul className={cn("grid gap-4 sm:grid-cols-2 desktop:grid-cols-3 wide:grid-cols-4")}>
        {items.map((media) => <MediaCard key={`${media.id}-${media.updatedAt}`} media={media} />)}
      </ul>
      {uploading ? <MediaDialog open multiple title={t("cms.media.upload")} onClose={() => { setUploading(false); router.refresh(); }} onSelect={() => { setUploading(false); router.refresh(); }} /> : null}
    </div>
  );
}
