import Link from "next/link";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { DetailList, PageHeader, Panel } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { TwoFactorManager } from "@/features/admin/components/two-factor-form";
import { adminApi } from "@/lib/api/admin";
import { formatDateTime } from "@/lib/admin/format";
import { requireStaff, staffSession } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.security.title") };
}

/** The signed-in staff member's own sign-in security, plus the Super Admin's team view. */
async function SecurityPage() {
  const staff = await requireStaff();
  const [{ status }, { t, language }] = await Promise.all([staffSession(), getI18n()]);
  const superAdmin = hasPermission(staff.permissions, "users.two_factor_reset");
  const accounts = superAdmin ? await adminApi().admins.list() : [];
  return (
    <>
      <PageHeader title={t("admin.security.title")} description={t("admin.security.subtitle")} />
      <div className="grid gap-5 wide:grid-cols-2">
        <Panel title={t("admin.twoFactor.label")} description={t(status.required && !status.enrolled ? "admin.security.requiredNote" : status.enrolled ? "admin.security.onNote" : "admin.security.offNote")}>
          <DetailList
            columns={1}
            items={[
              { label: t("admin.common.status"), value: t(status.enrolled ? "admin.twoFactor.on" : "admin.twoFactor.off") },
              { label: t("admin.security.requiredByPlatform"), value: t(status.platformRequires ? "admin.listingConfig.yes" : "admin.listingConfig.no") },
              { label: t("admin.security.recoveryLeft"), value: status.enrolled ? String(status.recoveryCodesLeft) : "—" },
            ]}
          />
          <div className="mt-4">
            {status.enrolled ? (
              <TwoFactorManager canDisable={!status.platformRequires} />
            ) : (
              <ButtonLink href="/admin-verify?setup=1">{t("admin.security.setUp")}</ButtonLink>
            )}
          </div>
        </Panel>
        {superAdmin ? (
          <Panel title={t("admin.security.teamTitle")} description={t("admin.security.teamHelp")} actions={<Link href="/admin/settings" className="text-small font-semibold text-primary hover:underline">{t("admin.security.policyLink")}</Link>}>
            <ul className="divide-y divide-border">
              {accounts.map((account) => (
                <li key={account.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <a href={`/admin/admins/${account.id}`} className="min-w-0 font-medium text-ink hover:underline">{account.name}</a>
                  <span className={account.twoFactorEnabled ? "text-small text-success" : "text-small text-warning"}>
                    {t(account.twoFactorEnabled ? "admin.twoFactor.on" : "admin.twoFactor.off")}
                    {account.lastActiveAt ? ` · ${formatDateTime(account.lastActiveAt, language.dateLocale)}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
      </div>
    </>
  );
}

export default adminPage(SecurityPage);
