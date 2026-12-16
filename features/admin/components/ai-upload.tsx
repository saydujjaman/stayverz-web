"use client";

/*
 * File: features/admin/components/ai-upload.tsx — teach an AI assistant from files (web Sprint 13).
 *
 * Why: staff have Stayverz's policies, manuals and area guides as files. This picks up to 5 files (10 MB each:
 * .txt .md .csv .html, and .pdf .docx when the server can read them), sends them to the server action, and
 * refreshes the page so the new documents appear with their training state.
 *
 * Server action: uploadDocumentsAction (features/admin/ai-live-actions.ts) → POST /v1/admin/ai-desk/:assistant/documents/upload.
 */
import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useI18n } from "@/lib/i18n/client";
import { uploadDocumentsAction } from "../ai-live-actions";

export function AiUpload({ assistant, pdf, docx }: { assistant: string; pdf: boolean; docx: boolean }) {
  const { t } = useI18n();
  const { notify } = useToast();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [count, setCount] = useState(0);
  const upload = useAction(uploadDocumentsAction);
  // only offer the file types this server can read
  const accept = [".txt", ".md", ".csv", ".html", ".htm", ...(pdf ? [".pdf"] : []), ...(docx ? [".docx"] : [])].join(",");

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData();
        for (const file of Array.from(input.current?.files ?? [])) form.append("files", file);
        const outcome = await upload.run(assistant, form);
        if (!outcome.ok) return;
        notify({ tone: "success", message: t("admin.aiDesk.uploaded", { count: outcome.data }) });
        if (input.current) input.current.value = "";
        setCount(0);
        router.refresh();
      }}
    >
      <input ref={input} type="file" multiple accept={accept} onChange={(event) => setCount(event.target.files?.length ?? 0)} className="max-w-64 text-small file:mr-2 file:rounded-control file:border-0 file:bg-surface-subtle file:px-3 file:py-1.5 file:text-small" aria-label={t("admin.aiDesk.uploadFiles")} />
      <Button type="submit" variant="secondary" size="sm" loading={upload.pending} disabled={count === 0 || count > 5} leadingIcon={<Upload className="size-4" aria-hidden="true" />}>{t("admin.aiDesk.uploadFiles")}</Button>
      <span className="text-caption text-ink-subtle">{pdf && docx ? t("admin.aiDesk.uploadTypesAll") : t("admin.aiDesk.uploadTypesText")}</span>
      {upload.error ? <p role="alert" className="w-full text-small text-danger">{upload.error}</p> : null}
    </form>
  );
}
