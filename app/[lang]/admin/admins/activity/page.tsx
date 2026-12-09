import type { Metadata } from "next";
import Link from "next/link";
import { MetricCard, MetricGrid, NoAccess, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { adminApi } from "@/lib/api/admin";
import { formatDateTime } from "@/lib/admin/format";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.adminActivity") };
}

/** Super Admin view of what each staff account has been doing, from the audit log. */
async function AdminActivityPage() {
  const { allowed } = await staffWith("admins.manage");
  if (!allowed) return <NoAccess />;
  const [{ t, language, format }, activity] = await Promise.all([getI18n(), adminApi().admins.activity()]);
  const when = (value: string | null) => (value ? formatDateTime(value, language.dateLocale) : "—");
  const total = (pick: (row: (typeof activity)[number]) => number) => activity.reduce((sum, row) => sum + pick(row), 0);
  const idle = activity.filter((row) => row.status === "active" && row.actions30d === 0).length;
  return (
    <>
      <PageHeader back={{ href: "/admin/admins", label: t("admin.nav.admins") }} title={t("admin.activity.title")} description={t("admin.activity.subtitle")} />
      <MetricGrid>
        <MetricCard label={t("admin.activity.actions7d")} value={format.number(total((row) => row.actions7d))} />
        <MetricCard label={t("admin.activity.actions30d")} value={format.number(total((row) => row.actions30d))} />
        <MetricCard label={t("admin.activity.sensitive30d")} value={format.number(total((row) => row.sensitive30d))} tone={total((row) => row.sensitive30d) ? "warning" : "neutral"} href="/admin/audit?status=sensitive" />
        <MetricCard label={t("admin.activity.idleAccounts")} value={format.number(idle)} note={t("admin.activity.idleNote")} />
      </MetricGrid>
      <Panel flush className="mt-5">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-small">
            <thead className="border-b border-border text-caption text-ink-subtle">
              <tr>
                {["admin.activity.account", "admin.common.status", "admin.activity.actions7d", "admin.activity.actions30d", "admin.activity.sensitive30d", "admin.activity.lastAction", "admin.activity.topActions"].map((key) => (
                  <th key={key} scope="col" className="px-4 py-3 font-medium">{t(key as "admin.activity.account")}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {activity.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-b-0">
                  <td className="px-4 py-3">
                    <Link href={`/admin/admins/${row.id}`} className="font-medium text-ink hover:underline">{row.name}</Link>
                    <span className="block text-caption text-ink-subtle">{row.email}</span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                  <td className="px-4 py-3 tabular-nums">{format.number(row.actions7d)}</td>
                  <td className="px-4 py-3 tabular-nums">{format.number(row.actions30d)}</td>
                  <td className="px-4 py-3 tabular-nums">{row.sensitive30d ? <Link href={`/admin/audit?status=${row.id}`} className="font-medium text-warning hover:underline">{format.number(row.sensitive30d)}</Link> : "0"}</td>
                  <td className="px-4 py-3 text-ink-secondary">{when(row.lastActionAt)}</td>
                  <td className="px-4 py-3">
                    {row.topActions.length ? row.topActions.map((item) => <code key={item.action} className="mr-1 inline-block rounded bg-surface-subtle px-1.5 py-0.5 text-caption">{item.action} ×{item.count}</code>) : <span className="text-ink-subtle">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

export default adminPage(AdminActivityPage);
