"use client";

import { CircleAlert, FileText, ImageUp, RefreshCw, Trash2 } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { useI18n, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";

export interface UploadedFile {
  file: File;
  /** Object URL for image previews; revoked when the file is replaced or removed. */
  previewUrl: string | null;
}

interface FileUploadProps {
  label: string;
  helper?: string;
  /** MIME types, e.g. ["image/jpeg", "image/png"]. */
  accept: string[];
  maxBytes: number;
  value: UploadedFile | null;
  onChange: (value: UploadedFile | null) => void;
  error?: string;
  disabled?: boolean;
  /** Shows a round preview, for profile photos. */
  round?: boolean;
}

const sizeLabel = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/**
 * Drag-and-drop or click-to-browse upload with preview, file details, replace
 * and remove. In mock mode nothing leaves the browser: progress is simulated.
 */
export function FileUpload({ label, helper, accept, maxBytes, value, onChange, error, disabled = false, round = false }: FileUploadProps) {
  const t = useT();
  const { format } = useI18n();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    if (progress === null || progress >= 100) return;
    const timer = setTimeout(() => setProgress((current) => (current === null ? null : Math.min(100, current + 20))), 90);
    return () => clearTimeout(timer);
  }, [progress]);

  useEffect(() => () => {
    if (value?.previewUrl) URL.revokeObjectURL(value.previewUrl);
  }, [value]);

  const take = (file: File | undefined) => {
    if (!file) return;
    if (!accept.includes(file.type)) {
      setProblem(t("admin.upload.badType", { types: accept.map((type) => type.split("/")[1]?.toUpperCase() ?? type).join(", ") }));
      return;
    }
    if (file.size > maxBytes) {
      setProblem(t("admin.upload.tooLarge", { size: sizeLabel(maxBytes) }));
      return;
    }
    setProblem(null);
    setProgress(0);
    onChange({ file, previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null });
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!disabled) take(event.dataTransfer.files[0]);
  };

  const shownError = problem ?? error;
  const uploading = progress !== null && progress < 100;

  return (
    <div>
      <p id={`${id}-label`} className="mb-1.5 text-small font-semibold text-ink">{label}</p>
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept.join(",")}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        disabled={disabled}
        onChange={(event) => {
          take(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {value ? (
        <div className={cn("flex items-center gap-3 rounded-control border bg-surface p-3", shownError ? "border-danger" : "border-border")}>
          {value.previewUrl ? (
            <Image src={value.previewUrl} alt="" width={56} height={56} unoptimized className={cn("size-14 shrink-0 object-cover", round ? "rounded-full" : "rounded-sm")} />
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-sm bg-surface-subtle text-ink-subtle"><FileText className="size-6" aria-hidden="true" /></span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-small font-semibold text-ink">{value.file.name}</p>
            <p className="text-caption text-ink-subtle">{sizeLabel(value.file.size)}{uploading ? ` · ${t("admin.upload.uploading", { percent: format.number(progress ?? 0) })}` : ` · ${t("admin.upload.ready")}`}</p>
            {uploading ? (
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-subtle" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress ?? 0} aria-label={t("admin.upload.progress")}>
                <div className="h-full rounded-full bg-teal transition-[width] duration-150" style={{ width: `${progress ?? 0}%` }} />
              </div>
            ) : null}
          </div>
          <div className="flex shrink-0 gap-1">
            <button type="button" disabled={disabled} onClick={() => input.current?.click()} aria-label={t("admin.upload.replace")} title={t("admin.upload.replace")} className="flex size-9 items-center justify-center rounded-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint disabled:opacity-40">
              <RefreshCw className="size-4" aria-hidden="true" />
            </button>
            <button type="button" disabled={disabled} onClick={() => { setProblem(null); setProgress(null); onChange(null); }} aria-label={t("admin.upload.remove")} title={t("admin.upload.remove")} className="flex size-9 items-center justify-center rounded-sm text-danger hover:bg-danger-tint focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint disabled:opacity-40">
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-hint`}
          aria-disabled={disabled || undefined}
          onClick={() => !disabled && input.current?.click()}
          onKeyDown={(event) => {
            if (!disabled && (event.key === "Enter" || event.key === " ")) {
              event.preventDefault();
              input.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-control border-[1.5px] border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint",
            dragging ? "border-teal bg-teal-tint/60" : shownError ? "border-danger bg-danger-tint/30" : "border-border-strong bg-surface-subtle/60 hover:border-ink-subtle hover:bg-surface-subtle",
            disabled && "cursor-not-allowed opacity-60",
          )}
        >
          <span className="mb-1 flex size-10 items-center justify-center rounded-full bg-surface text-ink-secondary shadow-sm"><ImageUp className="size-5" aria-hidden="true" /></span>
          <span className="text-small font-semibold text-ink">{t("admin.upload.cta")}</span>
          <span id={`${id}-hint`} className="text-caption text-ink-subtle">{helper ?? t("admin.upload.hint", { types: accept.map((type) => type.split("/")[1]?.toUpperCase() ?? type).join(", "), size: sizeLabel(maxBytes) })}</span>
        </div>
      )}
      {shownError ? (
        <p role="alert" className="mt-1.5 flex items-center gap-1 text-caption text-danger"><CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />{shownError}</p>
      ) : null}
    </div>
  );
}

/** Downscales an image to a square JPEG data URL for the profile photo, so the mock store stays small. */
export async function avatarDataUrl(file: File, size = 256): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}
