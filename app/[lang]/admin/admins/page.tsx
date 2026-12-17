/*
 * File: app/[lang]/admin/admins/page.tsx — Staff & roles (/admin/admins), redesigned in web Sprint 18.
 *
 * Why: the people who run Stayverz, what each may do, and whether their sign-in is safe, at a glance.
 *
 * What it shows (staff with admins.manage only):
 *   - header: Role templates, Staff activity, "Custom access" (create a staff account with exactly chosen
 *     permissions) and "Invite staff" — the same form as "Add new" → Staff member: an existing member with an
 *     allowed work email gets a role and must set up two-step sign-in (features/admin/components/add-new.tsx)
 *   - four tiles: staff, active, two-step sign-in not set up (a security risk), disabled — each opens its tab
 *   - tabs (?show=): All · Active · Two-step off · Disabled
 *   - a table: member (name, email, "you"), role and template, number of permissions, two-step sign-in, last
 *     active, status, and the actions (edit access, disable / enable) — never on yourself or a super admin
 *
 * Data: adminApi().admins.list() and .templates() (GET /v1/admin/staff…). The list is small, so the tiles and
 * tabs are worked out here from the full list.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { adminPage } from "@/components/admin/admin-page";
import { Avatar } from "@/components/admin/avatar";
import { Badge } from "@/components/admin/badge";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { MetricCard, NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { ROLE_LABEL } from "@/config/roles";
import { setAdminStatusAction } from "@/features/admin/actions";
import { AddFormButton } from "@/features/admin/components/add-new";
import { EditPermissionsButton, InviteAdminButton } from "@/features/admin/components/admin-accounts";
import { formatDateTime } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import type { AdminAccount } from "@/types/admin";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.admins") };
}

/** The tabs: "" all, active, no two-step sign-in, disabled. */
const SHOWS = ["", "active", "no2fa", "disabled"] as const;
type Show = (typeof SHOWS)[number];

/** Which accounts a tab shows. */
const inTab = (show: Show, a: AdminAccount) => (show === "active" ? a.status === "active" : show === "no2fa" ? a.status !== "disabled" && !a.twoFactorEnabled : show === "disabled" ? a.status === "disabled" : true);

async function AdminsPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("admins.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const show: Show = (SHOWS as readonly string[]).includes(String(params.show ?? "")) ? (String(params.show ?? "") as Show) : "";
  const [{ t, language, format }, accounts, templates] = await Promise.all([getI18n(), adminApi().admins.list(), adminApi().admins.templates()]);
  const templateName = (id: string | null | undefined) => {
    const template = templates.find((item) => item.id === id);
    return template ? (language.code === "bn" && template.nameBn ? template.nameBn : template.name) : t("admin.roleTemplate.custom");
  };
  const count = (tab: Show) => accounts.filter((a) => inTab(tab, a)).length;
  const shown = accounts.filter((a) => inTab(show, a));
  const tabHref = (tab: Show) => (tab ? `/admin/admins?show=${tab}` : "/admin/admins");

  const columns: Column<AdminAccount>[] = [
    {
      key: "member",
      header: t("admin.staffPage.member"),
      cell: (account) => (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={account.name} size="sm" />
          <span className="min-w-0">
            <span className="block truncate font-semibold text-ink">
              {account.name} {account.id === staff.id ? <span className="font-normal text-ink-subtle">({t("admin.admins.you")})</span> : null}
            </span>
            <span className="block truncate text-caption font-normal text-ink-subtle">{account.email}</span>
          </span>
        </span>
      ),
    },
    {
      key: "role",
      header: t("admin.staffPage.role"),
      cell: (account) => (
        <span className="grid gap-1">
          <Badge tone={account.role === "super_admin" ? "teal" : "neutral"}>{t(ROLE_LABEL[account.role])}</Badge>
          {account.role !== "super_admin" ? <span className="text-caption text-ink-subtle">{templateName(account.templateId)}</span> : null}
        </span>
      ),
    },
    {
      key: "access",
      header: t("admin.staffPage.access"),
      desktopOnly: true,
      cell: (account) =>
        account.role === "super_admin"
          ? t("admin.admins.allPermissions")
          : `${t("admin.admins.permissionCount", { count: account.permissions.length })}${account.overrides && account.templateId && account.overrides.granted.length + account.overrides.revoked.length > 0 ? ` · ${t("admin.roleTemplate.overrideCount", { count: account.overrides.granted.length + account.overrides.revoked.length })}` : ""}`,
    },
    {
      key: "twoStep",
      header: t("admin.staffPage.twoStep"),
      cell: (account) => <Badge tone={account.twoFactorEnabled ? "success" : "warning"}>{t(account.twoFactorEnabled ? "admin.twoFactor.on" : "admin.twoFactor.off")}</Badge>,
    },
    {
      key: "lastActive",
      header: t("admin.staffPage.lastActive"),
      desktopOnly: true,
      cell: (account) => <span className="whitespace-nowrap">{account.lastActiveAt ? formatDateTime(account.lastActiveAt, language.dateLocale) : t("admin.admins.neverActive")}</span>,
    },
    { key: "status", header: t("admin.common.status"), cell: (account) => <StatusBadge status={account.status} /> },
    {
      key: "actions",
      header: "",
      control: true,
      align: "right",
      cell: (account) =>
        account.role !== "super_admin" && account.id !== staff.id ? (
          <span className="flex flex-wrap justify-end gap-2">
            <EditPermissionsButton id={account.id} name={account.name} templateId={account.templateId ?? null} overrides={account.overrides ?? { granted: account.permissions, revoked: [] }} templates={templates} />
            <ActionButton
              action={setAdminStatusAction.bind(null, account.id, account.status === "disabled" ? "active" : "disabled")}
              label={account.status === "disabled" ? t("admin.actions.enable") : t("admin.actions.disable")}
              confirmTitle={account.status === "disabled" ? t("admin.admins.enableTitle", { name: account.name }) : t("admin.admins.disableTitle", { name: account.name })}
              confirmBody={account.status === "disabled" ? undefined : t("admin.admins.disableBody")}
              reason="required"
              variant={account.status === "disabled" ? "secondary" : "danger"}
              successMessage={t("admin.actions.saved")}
            />
          </span>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader
        title={t("admin.admins.title")}
        description={t("admin.admins.subtitle")}
        actions={
          <>
            <ButtonLink href="/admin/admins/templates" variant="secondary" size="sm">{t("admin.roleTemplate.title")}</ButtonLink>
            <ButtonLink href="/admin/admins/activity" variant="secondary" size="sm">{t("admin.nav.adminActivity")}</ButtonLink>
            <InviteAdminButton templates={templates} label={t("admin.staffPage.customAccess")} variant="secondary" />
            <AddFormButton form="staff" label={t("admin.staffPage.invite")} />
          </>
        }
      />

      <section className="mb-5 grid grid-cols-2 gap-3 wide:grid-cols-4">
        <MetricCard label={t("admin.staffPage.tileStaff")} value={format.number(accounts.length)} icon={ShieldCheck} href={tabHref("")} />
        <MetricCard label={t("admin.status.active")} value={format.number(count("active"))} icon={UserCheck} href={tabHref("active")} />
        <MetricCard label={t("admin.staffPage.tileNo2fa")} value={format.number(count("no2fa"))} icon={ShieldAlert} tone={count("no2fa") ? "warning" : "neutral"} href={tabHref("no2fa")} note={count("no2fa") ? t("admin.staffPage.no2faNote") : undefined} />
        <MetricCard label={t("admin.staffPage.tileDisabled")} value={format.number(count("disabled"))} icon={UserX} href={tabHref("disabled")} />
      </section>

      <FilterTabs
        pathname="/admin/admins"
        params={params}
        name="show"
        options={[
          { value: "", label: t("admin.common.all"), count: accounts.length },
          { value: "active", label: t("admin.status.active"), count: count("active") },
          { value: "no2fa", label: t("admin.staffPage.tileNo2fa"), count: count("no2fa") },
          { value: "disabled", label: t("admin.staffPage.tileDisabled"), count: count("disabled") },
        ]}
      />
      <DataTable
        page={{ items: shown, total: shown.length, page: 1, pageSize: Math.max(shown.length, 1) }}
        columns={columns}
        rowKey={(account) => account.id}
        rowHref={(account) => `/admin/admins/${account.id}`}
        pathname="/admin/admins"
        params={params}
        emptyTitle={t("admin.staffPage.empty")}
      />
      <p className="mt-4 text-caption text-ink-subtle">
        {t("admin.admins.securityNote")} <Link href="/admin/security" className="font-semibold text-primary-strong hover:underline">{t("admin.staffPage.yourSecurity")}</Link>
      </p>
    </>
  );
}

export default adminPage(AdminsPage);
