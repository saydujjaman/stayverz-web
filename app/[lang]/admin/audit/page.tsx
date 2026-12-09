import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { DataTable, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { NoAccess, StatusBadge, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { ExportMenu } from "@/features/admin/components/export-menu";
import { adminApi, isMockData } from "@/lib/api/admin";
import { formatDateTime, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import type { AuditEntry, AuditTargetType } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.audit") };
}

const TARGET_TYPES: readonly AuditTargetType[] = ["user", "listing", "reservation", "payout", "refund", "coupon", "offer", "post", "ticket", "conversation", "settings", "admin", "language", "approval", "claim", "referral", "wallet", "gift_card", "provider", "service", "report", "access"];

async function AuditPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("audit.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const api = adminApi();
  const [{ t, language }, page, accounts] = await Promise.all([getI18n(), api.audit.list(readListQuery(params, { sort: "at", dir: "desc" })), api.admins.list()]);
  const columns: Column<AuditEntry>[] = [
    { key: "at", header: t("admin.audit.when"), cell: (row) => <span className="whitespace-nowrap">{formatDateTime(row.at, language.dateLocale)}</span>, sort: "at" },
    { key: "actor", header: t("admin.audit.actor"), cell: (row) => row.actor.name, className: "whitespace-nowrap" },
    {
      key: "action",
      header: t("admin.audit.action"),
      className: "min-w-[200px]",
      cell: (row) => (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {row.sensitive ? <ShieldAlert className="size-4 shrink-0 text-warning" aria-label={t("admin.audit.sensitive")} /> : null}
          <code className="whitespace-nowrap rounded bg-surface-subtle px-1.5 py-0.5 text-caption text-ink-secondary">{row.action}</code>
          {row.outcome ? <StatusBadge status={row.outcome} /> : null}
        </span>
      ),
    },
    {
      key: "target",
      header: t("admin.audit.target"),
      className: "min-w-[200px]",
      cell: (row) => (
        <span>
          {t(`admin.audit.type.${row.targetType}`)} · {row.targetLabel}
          {row.onBehalfOf ? <span className="block text-caption text-teal-strong">{t("admin.audit.onBehalfOf", { name: row.onBehalfOf.name })}</span> : null}
        </span>
      ),
    },
    { key: "reason", header: t("admin.audit.reason"), cell: (row) => row.reason || "—", desktopOnly: true, className: "min-w-[180px] max-w-[280px]" },
    {
      key: "changes",
      header: t("admin.audit.changes"),
      desktopOnly: true,
      className: "min-w-[240px]",
      cell: (row) =>
        row.changes.length ? (
          <ul className="flex flex-col gap-0.5">
            {row.changes.slice(0, 4).map((change) => (
              <li key={change.field} className="break-words text-caption text-ink-secondary">
                <span className="font-medium">{change.field}</span>: <span className="text-ink-subtle line-through">{change.from}</span> → {change.to}
              </li>
            ))}
            {row.changes.length > 4 ? <li className="text-caption text-ink-subtle">{t("admin.audit.moreChanges", { count: row.changes.length - 4 })}</li> : null}
          </ul>
        ) : (
          "—"
        ),
    },
  ];
  const host = typeof params.host === "string" ? params.host : null;
  return (
    <>
      <PageHeader title={t("admin.audit.title")} description={t("admin.audit.subtitle")} />
      {host ? (
        <p className="mb-4 text-small text-ink-secondary">
          {t("admin.audit.filteredByHost", { id: host })}{" "}
          <Link href="/admin/audit" className="font-semibold text-primary hover:underline">{t("admin.filters.clear")}</Link>
        </p>
      ) : null}
      <ListToolbar
        placeholder={t("admin.audit.search")}
        dateRange
        filters={[
          { name: "type", multiple: true, label: t("admin.common.allTypes"), options: TARGET_TYPES.map((value) => ({ value, label: t(`admin.audit.type.${value}`) })) },
          { name: "status", label: t("admin.audit.anyActor"), options: [{ value: "sensitive", label: t("admin.audit.sensitiveOnly") }, ...accounts.map((account) => ({ value: account.id, label: account.name }))] },
        ]}
        actions={hasPermission(staff.permissions, "reports.export") ? <ExportMenu resource="audit" backendExports={!isMockData()} /> : null}
      />
      <DataTable page={page} columns={columns} rowKey={(row) => row.id} pathname="/admin/audit" params={params} emptyTitle={t("admin.audit.empty")} />
    </>
  );
}

export default adminPage(AuditPage);
