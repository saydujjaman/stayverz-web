"use client";

import { CircleAlert, CircleCheck, CloudUpload, LoaderCircle, PencilLine } from "lucide-react";
import type { SaveState } from "@/components/editor/use-autosave";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";

/** Live save state of a draft: unsaved, saving, saved (time), failed, or overtaken by another editor. */
export function SaveStatus({ state, savedAt, error, onRetry }: { state: SaveState; savedAt: string | null; error: string | null; onRetry: () => void }) {
  const t = useT();
  const time = savedAt ? new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
  const view = {
    idle: { icon: CloudUpload, text: t("cms.save.idle"), tone: "text-ink-subtle" },
    dirty: { icon: PencilLine, text: t("cms.save.dirty"), tone: "text-warning" },
    saving: { icon: LoaderCircle, text: t("cms.save.saving"), tone: "text-ink-subtle" },
    saved: { icon: CircleCheck, text: t("cms.save.saved", { time }), tone: "text-success" },
    error: { icon: CircleAlert, text: error ?? t("cms.save.failed"), tone: "text-danger" },
    conflict: { icon: CircleAlert, text: t("cms.save.conflict"), tone: "text-danger" },
  }[state];
  const Icon = view.icon;
  return (
    <p role="status" aria-live="polite" className={cn("flex flex-wrap items-center gap-1.5 text-caption", view.tone)}>
      <Icon className={cn("size-4 shrink-0", state === "saving" && "animate-spin")} aria-hidden="true" />
      <span>{view.text}</span>
      {state === "error" ? <button type="button" onClick={onRetry} className="font-semibold underline">{t("cms.save.retry")}</button> : null}
      {state === "conflict" ? <button type="button" onClick={() => window.location.reload()} className="font-semibold underline">{t("cms.save.reload")}</button> : null}
    </p>
  );
}
