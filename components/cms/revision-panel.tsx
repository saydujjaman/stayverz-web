"use client";

import { Eye, History, RotateCcw } from "lucide-react";
import { useState } from "react";
import { ActionButton } from "@/components/admin/action-button";
import { Badge, type BadgeTone } from "@/components/admin/badge";
import { RichContent } from "@/components/content/rich-content";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/client";
import type { ContentDocument, RevisionKind, RevisionSummary } from "@/types/cms";

const KIND_TONE: Record<RevisionKind, BadgeTone> = { created: "neutral", draft_saved: "neutral", autosaved: "neutral", published: "success", unpublished: "warning", restored: "teal", archived: "danger" };

interface RevisionPanelProps {
  revisions: RevisionSummary[];
  canRestore: boolean;
  /** Loads one revision for the preview dialog. */
  load: (revisionId: string) => Promise<{ title: string; document: ContentDocument } | null>;
  restore: (revisionId: string, reason: string) => Promise<ActionResult<unknown>>;
}

/** Revision history: who changed what and when, preview, and restore into the draft. */
export function RevisionPanel({ revisions, canRestore, load, restore }: RevisionPanelProps) {
  const { t, format } = useI18n();
  const [preview, setPreview] = useState<{ number: number; title: string; document: ContentDocument } | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? revisions : revisions.slice(0, 8);

  return (
    <section className="rounded-card border border-border/80 bg-surface p-5 shadow-card">
      <div className="flex items-center gap-2">
        <History className="size-4 text-ink-subtle" aria-hidden="true" />
        <h2 className="text-[16px] font-semibold text-ink">{t("cms.revisions.title")}</h2>
      </div>
      <p className="mt-0.5 text-caption text-ink-subtle">{t("cms.revisions.help")}</p>
      {revisions.length === 0 ? <p className="mt-3 text-small text-ink-subtle">{t("cms.revisions.empty")}</p> : null}
      <ol className="mt-3 grid gap-2">
        {visible.map((revision) => (
          <li key={revision.id} className="rounded-tile border border-border px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-small font-semibold text-ink">#{format.number(revision.number)}</span>
              <Badge tone={KIND_TONE[revision.kind]}>{t(`cms.revisions.kind.${revision.kind}`)}{revision.locale ? ` · ${revision.locale.toUpperCase()}` : ""}</Badge>
            </div>
            <p className="mt-1 text-caption text-ink-subtle">
              {revision.editor.name} · <time dateTime={revision.createdAt}>{new Date(revision.createdAt).toLocaleString()}</time>
            </p>
            {revision.changes.length ? <p className="mt-0.5 truncate text-caption text-ink-secondary" title={revision.changes.join(", ")}>{t("cms.revisions.changed", { fields: revision.changes.slice(0, 4).join(", ") })}</p> : null}
            {revision.note ? <p className="mt-0.5 text-caption italic text-ink-secondary">“{revision.note}”</p> : null}
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                variant="ghost"
                size="sm"
                loading={loading === revision.id}
                leadingIcon={<Eye className="size-4" aria-hidden="true" />}
                onClick={async () => {
                  setLoading(revision.id);
                  setError(null);
                  const found = await load(revision.id);
                  setLoading(null);
                  if (found) setPreview({ number: revision.number, ...found });
                  else setError(t("cms.revisions.loadFailed"));
                }}
              >
                {t("cms.revisions.view")}
              </Button>
              {canRestore ? (
                <ActionButton
                  action={(reason) => restore(revision.id, reason)}
                  label={t("cms.revisions.restore")}
                  icon={<RotateCcw className="size-4" aria-hidden="true" />}
                  confirmTitle={t("cms.revisions.restoreTitle", { number: revision.number })}
                  confirmBody={t("cms.revisions.restoreBody")}
                  reason="optional"
                  variant="ghost"
                  successMessage={t("cms.revisions.restored")}
                />
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      {revisions.length > 8 ? <button type="button" onClick={() => setShowAll((value) => !value)} className="mt-2 text-small font-medium text-primary-strong underline">{t(showAll ? "cms.revisions.showLess" : "cms.revisions.showAll", { count: revisions.length })}</button> : null}
      {error ? <p role="alert" className="mt-2 text-caption text-danger">{error}</p> : null}
      <Dialog open={preview !== null} onClose={() => setPreview(null)} title={preview ? t("cms.revisions.previewTitle", { number: preview.number }) : ""} className="desktop:max-w-[860px]">
        {preview ? (
          <div className="max-h-[65vh] overflow-y-auto rounded-tile border border-border p-5">
            <h3 className="mb-4 text-display text-ink">{preview.title}</h3>
            <RichContent document={preview.document} />
          </div>
        ) : null}
      </Dialog>
    </section>
  );
}
