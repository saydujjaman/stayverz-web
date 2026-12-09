"use client";

import { Eye, EyeOff, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { controlClasses } from "@/components/ui/field";
import { useAction } from "@/hooks/use-action";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { DocumentAccess, IdentityDocument } from "@/types/admin";
import { accessDocumentsAction } from "../actions";

/**
 * Identity documents. The list shows only masked numbers; images and the full
 * NID number load after the admin gives a reason, and that access is logged.
 * Links expire; nothing is kept after leaving the page.
 */
export function DocumentsPanel({ userId, documents, canView }: { userId: string; documents: IdentityDocument[]; canView: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [access, setAccess] = useState<DocumentAccess | null>(null);
  const { run, pending, error, reset } = useAction(accessDocumentsAction);

  if (documents.length === 0) return <p className="text-small text-ink-subtle">{t("admin.users.noDocuments")}</p>;

  return (
    <div className="grid gap-4">
      <ul className="grid gap-3 sm:grid-cols-3">
        {documents.map((document) => {
          const shown = access?.documents.find((item) => item.id === document.id);
          return (
            <li key={document.id} className="overflow-hidden rounded-tile border border-border">
              {shown ? (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not a static asset
                <img src={shown.url} alt={t(`admin.documentKind.${document.kind}`)} className="aspect-[8/5] w-full bg-surface-subtle object-cover" />
              ) : (
                <div className="flex aspect-[8/5] items-center justify-center bg-surface-subtle text-ink-disabled">
                  <EyeOff className="size-6" aria-hidden="true" />
                </div>
              )}
              <div className="px-3 py-2">
                <p className="text-small font-semibold text-ink">{t(`admin.documentKind.${document.kind}`)}</p>
                <p className="text-caption text-ink-subtle">{document.maskedNumber ?? "—"}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {access ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-tile bg-warning-tint px-4 py-3 text-small text-warning">
          <span className="inline-flex items-center gap-2">
            <ShieldAlert className="size-4" aria-hidden="true" />
            {t("admin.users.nidNumber")}: <strong className="font-semibold">{access.nidNumber ?? "—"}</strong>
          </span>
          <button type="button" className="font-semibold underline" onClick={() => setAccess(null)}>{t("admin.users.hideDocuments")}</button>
        </div>
      ) : canView ? (
        <div>
          <Button variant="secondary" size="sm" leadingIcon={<Eye className="size-4" aria-hidden="true" />} onClick={() => setOpen(true)}>
            {t("admin.users.viewDocuments")}
          </Button>
        </div>
      ) : (
        <p className="text-caption text-ink-subtle">{t("admin.users.documentsPermission")}</p>
      )}
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          reset();
        }}
        icon={<span className="flex size-11 items-center justify-center rounded-full bg-warning-tint text-warning"><ShieldAlert className="size-5" aria-hidden="true" /></span>}
        title={t("admin.users.viewDocumentsTitle")}
        description={t("admin.users.viewDocumentsBody")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>{t("admin.actions.cancel")}</Button>
            <Button
              loading={pending}
              disabled={reason.trim().length < 5}
              onClick={async () => {
                const outcome = await run(userId, reason);
                if (outcome.ok) {
                  setAccess(outcome.data);
                  setOpen(false);
                  setReason("");
                }
              }}
            >
              {t("admin.users.viewDocuments")}
            </Button>
          </>
        }
      >
        <label className="mt-4 block text-small font-semibold text-ink" htmlFor="document-reason">{t("admin.actions.reasonRequired")}</label>
        <textarea id="document-reason" rows={3} value={reason} onChange={(event) => setReason(event.target.value)} className={cn(controlClasses(false), "mt-1.5 h-auto py-2.5")} maxLength={500} />
        {error ? <p role="alert" className="mt-2 text-small text-danger">{error}</p> : null}
      </Dialog>
    </div>
  );
}
