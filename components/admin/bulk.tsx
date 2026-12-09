"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, use, useId, useState, type ReactNode } from "react";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { controlClasses } from "@/components/ui/field";
import { useAction } from "@/hooks/use-action";
import { useT } from "@/lib/i18n/client";
import type { ActionResult } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import type { BulkResult } from "@/types/admin";

interface Selection {
  selected: ReadonlySet<string>;
  toggle: (id: string, on: boolean) => void;
  setAll: (ids: string[], on: boolean) => void;
  clear: () => void;
}

const SelectionContext = createContext<Selection | null>(null);

function useSelection(): Selection {
  const selection = use(SelectionContext);
  if (!selection) throw new Error("Bulk controls must sit inside <BulkSelection>.");
  return selection;
}

/** Holds which rows of the current page are selected for a bulk action. */
export function BulkSelection({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const update = (change: (next: Set<string>) => void) =>
    setSelected((current) => {
      const next = new Set(current);
      change(next);
      return next;
    });
  const value: Selection = {
    selected,
    toggle: (id, on) => update((next) => (on ? next.add(id) : next.delete(id))),
    setAll: (ids, on) => update((next) => ids.forEach((id) => (on ? next.add(id) : next.delete(id)))),
    clear: () => setSelected(new Set()),
  };
  return <SelectionContext value={value}>{children}</SelectionContext>;
}

export function RowSelect({ id, label }: { id: string; label: string }) {
  const t = useT();
  const { selected, toggle } = useSelection();
  return (
    <input
      type="checkbox"
      checked={selected.has(id)}
      onChange={(event) => toggle(id, event.target.checked)}
      onClick={(event) => event.stopPropagation()}
      aria-label={t("admin.bulk.selectRow", { name: label })}
      className="relative z-10 size-4 cursor-pointer accent-primary"
    />
  );
}

export interface BulkOption<V extends string> {
  value: V;
  label: string;
  confirmTitle: string;
  variant?: ButtonVariant;
  reason: "required" | "optional";
}

/**
 * Bar above a list: select the page, pick an action, confirm with a reason,
 * then see each record's outcome. Records that fail validation are skipped and
 * listed with the reason; the others are applied.
 */
export function BulkBar<V extends string>({ pageIds, options, action }: { pageIds: string[]; options: BulkOption<V>[]; action: (ids: string[], value: V, reason: string) => Promise<ActionResult<BulkResult[]>> }) {
  const t = useT();
  const router = useRouter();
  const reasonId = useId();
  const { selected, setAll, clear } = useSelection();
  const [chosen, setChosen] = useState<BulkOption<V> | null>(null);
  const [reason, setReason] = useState("");
  const [results, setResults] = useState<BulkResult[] | null>(null);
  const { run, pending, error, reset } = useAction(action);
  const ids = pageIds.filter((id) => selected.has(id));
  const allOnPage = pageIds.length > 0 && ids.length === pageIds.length;
  const close = () => {
    setChosen(null);
    setReason("");
    setResults(null);
    reset();
  };
  const applied = results?.filter((result) => result.ok).length ?? 0;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-tile border border-border/80 bg-surface shadow-card px-3 py-2">
      <label className="flex items-center gap-2 text-small font-medium text-ink">
        <input type="checkbox" checked={allOnPage} onChange={(event) => setAll(pageIds, event.target.checked)} className="size-4 accent-primary" />
        {t("admin.bulk.selectPage")}
      </label>
      <span className="text-small text-ink-subtle" aria-live="polite">{t("admin.bulk.selected", { count: ids.length })}</span>
      <div className="ml-auto flex flex-wrap gap-2">
        {options.map((option) => (
          <Button key={option.value} size="sm" variant={option.variant ?? "secondary"} disabled={ids.length === 0} onClick={() => setChosen(option)}>
            {option.label}
          </Button>
        ))}
      </div>
      <Dialog
        open={chosen !== null}
        onClose={close}
        title={results ? t("admin.bulk.resultTitle", { applied, total: results.length }) : (chosen?.confirmTitle ?? "")}
        description={results ? undefined : t("admin.bulk.confirmBody", { count: ids.length })}
        footer={
          results ? (
            <Button onClick={close}>{t("admin.bulk.done")}</Button>
          ) : (
            <>
              <Button variant="ghost" onClick={close}>{t("admin.actions.cancel")}</Button>
              <Button
                variant={chosen?.variant ?? "primary"}
                loading={pending}
                disabled={chosen?.reason === "required" && reason.trim().length < 5}
                onClick={async () => {
                  if (!chosen) return;
                  const outcome = await run(ids, chosen.value, reason);
                  if (outcome.ok) {
                    setResults(outcome.data);
                    clear();
                    router.refresh();
                  }
                }}
              >
                {chosen?.label}
              </Button>
            </>
          )
        }
      >
        {results ? (
          <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-tile border border-border">
            {results.map((result) => (
              <li key={result.id} className="flex items-start gap-2 px-3 py-2.5 text-small">
                {result.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />}
                <span className="min-w-0">
                  <span className="font-medium text-ink">{result.label}</span>
                  <span className="block text-caption text-ink-subtle">{result.ok ? t("admin.bulk.applied") : t(`admin.bulk.error.${result.error ?? "not_found"}`)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid gap-2">
            <label htmlFor={reasonId} className="text-small font-semibold text-ink">{chosen?.reason === "required" ? t("admin.actions.reasonRequired") : t("admin.actions.reasonOptional")}</label>
            <textarea id={reasonId} value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={500} className={cn(controlClasses(false), "h-auto py-2.5")} />
            {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
          </div>
        )}
      </Dialog>
    </div>
  );
}
