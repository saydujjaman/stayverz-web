import { ShieldAlert } from "lucide-react";
import { formatDateTime } from "@/lib/admin/format";
import { getI18n } from "@/lib/i18n/server";
import type { AuditEntry } from "@/types/admin";

/** Compact audit trail: who did what, to what, why, and the field changes. */
export async function AuditList({ entries }: { entries: AuditEntry[] }) {
  const { t, language } = await getI18n();
  if (entries.length === 0) return <p className="px-5 py-6 text-small text-ink-subtle">{t("admin.audit.empty")}</p>;
  const when = (value: string) => formatDateTime(value, language.dateLocale);
  return (
    <ol className="divide-y divide-border">
      {entries.map((entry) => (
        <li key={entry.id} className="px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px]">
            {entry.sensitive ? <ShieldAlert className="size-4 text-warning" aria-label={t("admin.audit.sensitive")} /> : null}
            <span className="font-semibold text-ink">{entry.actor.name}</span>
            <code className="rounded bg-surface-subtle px-1.5 py-0.5 text-caption text-ink-secondary">{entry.action}</code>
            <span className="text-ink-secondary">{entry.targetLabel}</span>
            {entry.onBehalfOf ? <span className="text-caption text-teal-strong">{t("admin.audit.onBehalfOf", { name: entry.onBehalfOf.name })}</span> : null}
          </div>
          <p className="mt-0.5 text-caption text-ink-subtle">
            {when(entry.at)}
            {entry.reason ? ` · ${t("admin.audit.reason")}: ${entry.reason}` : ""}
          </p>
          {entry.changes.length ? (
            <ul className="mt-1.5 flex flex-col gap-0.5">
              {entry.changes.slice(0, 6).map((change) => (
                <li key={change.field} className="text-caption text-ink-secondary">
                  <span className="font-medium">{change.field}</span>: <span className="text-ink-subtle line-through decoration-ink-disabled">{change.from}</span> → {change.to}
                </li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
