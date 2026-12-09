import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { DetailList, MetricCard, MetricGrid, NoAccess, NotFoundPanel, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { ADMIN_PERMISSIONS, hasPermission } from "@/config/admin-permissions";
import { ROLE_LABEL } from "@/config/roles";
import { resetTwoFactorAction, setAdminStatusAction } from "@/features/admin/actions";
import { EditPermissionsButton } from "@/features/admin/components/admin-accounts";
import { AuditList } from "@/features/admin/components/audit-list";
import { adminApi } from "@/lib/api/admin";
import { formatDateTime } from "@/lib/admin/format";
import type { DetailPageProps } from "@/lib/admin/page";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.admins") };
}

async function AdminAccountPage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("admins.manage");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const api = adminApi();
  const [{ t, language, format }, accounts, activity, audit, templates] = await Promise.all([getI18n(), api.admins.list(), api.admins.activity(), api.audit.list({ status: id, page: 1, pageSize: 20, sort: "at", dir: "desc" }), api.admins.templates()]);
  const account = accounts.find((item) => item.id === id);
  if (!account) return <NotFoundPanel />;
  const stats = activity.find((item) => item.id === id);
  const superAdmin = account.role === "super_admin";
  const editable = !superAdmin && account.id !== staff.id;
  const permissions = superAdmin ? [...ADMIN_PERMISSIONS] : account.permissions;
  const template = templates.find((item) => item.id === account.templateId) ?? null;
  const overrides = account.overrides ?? { granted: [], revoked: [] };
  const canResetTwoFactor = account.twoFactorEnabled && account.id !== staff.id && hasPermission(staff.permissions, "users.two_factor_reset");
  return (
    <>
      <PageHeader
        back={{ href: "/admin/admins", label: t("admin.nav.admins") }}
        title={account.name}
        description={account.email}
        actions={
          editable ? (
            <span className="flex flex-wrap gap-2">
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
          ) : null
        }
      />
      <MetricGrid>
        <MetricCard label={t("admin.activity.actions7d")} value={format.number(stats?.actions7d ?? 0)} />
        <MetricCard label={t("admin.activity.actions30d")} value={format.number(stats?.actions30d ?? 0)} />
        <MetricCard label={t("admin.activity.sensitive30d")} value={format.number(stats?.sensitive30d ?? 0)} tone={stats?.sensitive30d ? "warning" : "neutral"} />
        <MetricCard label={t("admin.activity.lastAction")} value={stats?.lastActionAt ? formatDateTime(stats.lastActionAt, language.dateLocale) : "—"} />
      </MetricGrid>
      <div className="mt-5 grid gap-5 wide:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="grid content-start gap-5">
          <Panel title={t("admin.users.profile")}>
            <DetailList
              columns={1}
              items={[
                { label: t("admin.users.role"), value: t(ROLE_LABEL[account.role]) },
                { label: t("admin.common.status"), value: <StatusBadge status={account.status} /> },
                { label: t("admin.roleTemplate.label"), value: template ? (language.code === "bn" && template.nameBn ? template.nameBn : template.name) : t("admin.roleTemplate.custom") },
                {
                  label: t("admin.twoFactor.label"),
                  value: (
                    <span className="flex flex-wrap items-center gap-2">
                      {t(account.twoFactorEnabled ? "admin.twoFactor.on" : "admin.twoFactor.off")}
                      {canResetTwoFactor ? (
                        <ActionButton
                          action={resetTwoFactorAction.bind(null, account.id)}
                          label={t("admin.twoFactor.reset")}
                          confirmTitle={t("admin.twoFactor.resetTitle", { name: account.name })}
                          confirmBody={t("admin.twoFactor.resetBody")}
                          reason="required"
                          variant="secondary"
                          size="sm"
                          successMessage={t("admin.actions.saved")}
                        />
                      ) : null}
                    </span>
                  ),
                },
                { label: t("admin.users.joined"), value: formatDateTime(account.createdAt, language.dateLocale) },
                { label: t("admin.users.lastActive"), value: account.lastActiveAt ? formatDateTime(account.lastActiveAt, language.dateLocale) : t("admin.admins.neverActive") },
              ]}
            />
          </Panel>
          <Panel title={t("admin.activity.permissions")} description={superAdmin ? t("admin.admins.allPermissions") : t("admin.admins.permissionCount", { count: permissions.length })}>
            <ul className="flex flex-wrap gap-1.5">
              {permissions.map((permission) => {
                const added = overrides.granted.includes(permission) && Boolean(template);
                return (
                  <li key={permission} className={added ? "rounded-[5px] bg-success-tint px-2 py-1 text-caption font-medium text-success" : "rounded-[5px] bg-surface-subtle px-2 py-1 text-caption text-ink-secondary"}>
                    {t(`admin.permission.${permission}`)}
                    {added ? ` · ${t("admin.roleTemplate.added")}` : null}
                  </li>
                );
              })}
            </ul>
            {template && overrides.revoked.length > 0 ? (
              <div className="mt-3">
                <p className="text-caption font-semibold text-ink">{t("admin.roleTemplate.removedFromTemplate")}</p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {overrides.revoked.map((permission) => <li key={permission} className="rounded-[5px] bg-danger-tint px-2 py-1 text-caption text-danger line-through">{t(`admin.permission.${permission}`)}</li>)}
                </ul>
              </div>
            ) : null}
          </Panel>
        </div>
        <Panel title={t("admin.activity.recent")} flush actions={<a href={`/admin/audit?status=${account.id}`} className="text-small font-semibold text-primary hover:underline">{t("admin.actions.viewAll")}</a>}>
          <AuditList entries={audit.items} />
        </Panel>
      </div>
    </>
  );
}

export default adminPage(AdminAccountPage);
