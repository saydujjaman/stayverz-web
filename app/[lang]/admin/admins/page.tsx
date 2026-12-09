import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/action-button";
import { NoAccess, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { Badge } from "@/components/admin/badge";
import { ButtonLink } from "@/components/ui/button";
import { ROLE_LABEL } from "@/config/roles";
import { EditPermissionsButton, InviteAdminButton } from "@/features/admin/components/admin-accounts";
import { setAdminStatusAction } from "@/features/admin/actions";
import { adminApi } from "@/lib/api/admin";
import { formatDateTime } from "@/lib/admin/format";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.admins") };
}

async function AdminsPage() {
  const { staff, allowed } = await staffWith("admins.manage");
  if (!allowed) return <NoAccess />;
  const [{ t, language }, accounts, templates] = await Promise.all([getI18n(), adminApi().admins.list(), adminApi().admins.templates()]);
  const templateName = (id: string | null | undefined) => {
    const template = templates.find((item) => item.id === id);
    return template ? (language.code === "bn" && template.nameBn ? template.nameBn : template.name) : t("admin.roleTemplate.custom");
  };
  return (
    <>
      <PageHeader title={t("admin.admins.title")} description={t("admin.admins.subtitle")} actions={<span className="flex flex-wrap gap-2"><ButtonLink href="/admin/admins/templates" variant="secondary" size="sm">{t("admin.roleTemplate.title")}</ButtonLink><ButtonLink href="/admin/admins/activity" variant="secondary" size="sm">{t("admin.nav.adminActivity")}</ButtonLink><InviteAdminButton templates={templates} /></span>} />
      <Panel flush>
        <ul className="divide-y divide-border">
          {accounts.map((account) => {
            const self = account.id === staff.id;
            const superAdmin = account.role === "super_admin";
            return (
              <li key={account.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">
                    <Link href={`/admin/admins/${account.id}`} className="hover:underline">{account.name}</Link> {self ? <span className="font-normal text-ink-subtle">({t("admin.admins.you")})</span> : null}
                  </p>
                  <p className="truncate text-small text-ink-secondary">{account.email}</p>
                  <p className="text-caption text-ink-subtle">
                    {superAdmin ? t("admin.admins.allPermissions") : `${templateName(account.templateId)}${account.overrides && account.templateId && account.overrides.granted.length + account.overrides.revoked.length > 0 ? ` + ${t("admin.roleTemplate.overrideCount", { count: account.overrides.granted.length + account.overrides.revoked.length })}` : ""} · ${t("admin.admins.permissionCount", { count: account.permissions.length })}`}
                    {" · "}
                    {t(account.twoFactorEnabled ? "admin.twoFactor.on" : "admin.twoFactor.off")}
                    {" · "}
                    {account.lastActiveAt ? t("admin.admins.lastActive", { when: formatDateTime(account.lastActiveAt, language.dateLocale) }) : t("admin.admins.neverActive")}
                  </p>
                </div>
                <Badge tone={superAdmin ? "teal" : "neutral"}>{t(ROLE_LABEL[account.role])}</Badge>
                <StatusBadge status={account.status} />
                {!superAdmin && !self ? (
                  <>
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
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Panel>
      <p className="mt-4 text-caption text-ink-subtle">{t("admin.admins.securityNote")}</p>
    </>
  );
}

export default adminPage(AdminsPage);
