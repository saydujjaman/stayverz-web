"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";
import type { ContentMedia } from "@/types/cms";

const MediaDialog = dynamic(() => import("@/components/editor/media-dialog").then((module) => module.MediaDialog), { ssr: false });

/** An image field backed by the media library (featured image, Open Graph image). */
export function MediaField({ label, helper, url, onChange, disabled = false }: { label: string; helper?: string; url: string; onChange: (media: ContentMedia | null) => void; disabled?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-2">
      <span className="text-small font-semibold text-ink">{label}</span>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- media library image
        <img src={url} alt="" className="aspect-[1.91/1] w-full rounded-tile bg-surface-subtle object-cover" />
      ) : (
        <button type="button" disabled={disabled} onClick={() => setOpen(true)} className="flex aspect-[1.91/1] w-full flex-col items-center justify-center gap-2 rounded-tile border-2 border-dashed border-border text-small text-ink-secondary hover:border-primary hover:text-primary-strong disabled:opacity-50">
          <ImagePlus className="size-5" aria-hidden="true" />
          {t("cms.media.choose")}
        </button>
      )}
      {helper ? <span className="text-caption text-ink-subtle">{helper}</span> : null}
      {url && !disabled ? (
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>{t("cms.media.change")}</Button>
          <Button variant="ghost" size="sm" leadingIcon={<Trash2 className="size-4" aria-hidden="true" />} onClick={() => onChange(null)}>{t("cms.media.remove")}</Button>
        </div>
      ) : null}
      {open ? <MediaDialog open onClose={() => setOpen(false)} onSelect={([media]) => onChange(media ?? null)} /> : null}
    </div>
  );
}
