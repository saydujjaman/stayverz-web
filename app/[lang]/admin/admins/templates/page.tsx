import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { NoAccess, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { setRoleTemplateActiveAction } from "@/features/admin/actions";
import { TemplateEditorButton } from "@/features/admin/components/admin-accounts";
import { adminApi } from "@/lib/api/admin";
import { formatDateTime } from "@/lib/admin/format";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.roleTemplate.title") };
}

/** ADM-14: named permission templates. Super Admin only (admins.manage). */
async function RoleTemplatesPage() {
  const { allowed } = await staffWith("admins.manage");
  if (!allowed) return <NoAccess />;
  const [{ t, language }, templates, accounts] = await Promise.all([getI18n(), adminApi().admins.templates(), adminApi().admins.list()]);
  return (
    <>
      <PageHeader back={{ href: "/admin/admins", label: t("admin.nav.admins") }} title={t("admin.roleTemplate.title")} description={t("admin.roleTemplate.subtitle")} actions={<TemplateEditorButton template={null} />} />
      <Panel flush>
        <ul className="divide-y divide-border">
          {templates.map((template) => {
            const users = accounts.filter((account) => account.templateId === template.id).length;
            const name = language.code === "bn" && template.nameBn ? template.nameBn : template.name;
            return (
              <li key={template.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">
                    {name}
                    {template.builtIn ? <span className="ml-2 text-caption font-normal text-ink-subtle">{t("admin.roleTemplate.builtIn")}</span> : null}
                  </p>
                  {template.description ? <p className="text-small text-ink-secondary">{template.description}</p> : null}
                  <p className="text-caption text-ink-subtle">
                    {t("admin.admins.permissionCount", { count: template.permissions.length })} · {t("admin.roleTemplate.accounts", { count: users })} · {formatDateTime(template.updatedAt, language.dateLocale)}
                  </p>
                </div>
                <StatusBadge status={template.active ? "active" : "inactive"} />
                {template.superAdmin ? (
                  <span className="text-caption text-ink-subtle">{t("admin.roleTemplate.superAdminNote")}</span>
                ) : (
                  <span className="flex flex-wrap gap-2">
                    <TemplateEditorButton template={template} />
                    <ActionButton
                      action={setRoleTemplateActiveAction.bind(null, template.id, !template.active)}
                      label={template.active ? t("admin.actions.disable") : t("admin.actions.enable")}
                      confirmTitle={t(template.active ? "admin.roleTemplate.deactivateTitle" : "admin.roleTemplate.activateTitle", { name })}
                      confirmBody={template.active ? t("admin.roleTemplate.deactivateBody") : undefined}
                      reason="required"
                      variant={template.active ? "danger" : "secondary"}
                      successMessage={t("admin.actions.saved")}
                    />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>
    </>
  );
}

export default adminPage(RoleTemplatesPage);
