import type { Metadata } from "next";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { ListingConfigEditor } from "@/features/admin/components/listing-config-editor";
import { adminApi } from "@/lib/api/admin";
import { formatDateTime } from "@/lib/admin/format";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.listingConfig") };
}

async function ListingConfigPage() {
  const { staff, allowed } = await staffWith("settings.view");
  if (!allowed) return <NoAccess />;
  const [{ t, language }, config] = await Promise.all([getI18n(), adminApi().listingConfig.get()]);
  return (
    <>
      <PageHeader
        title={t("admin.listingConfig.title")}
        description={
          <>
            {t("admin.listingConfig.subtitle")}{" "}
            {config.updatedBy ? t("admin.listingConfig.lastChanged", { name: config.updatedBy, when: formatDateTime(config.updatedAt, language.dateLocale) }) : null}
          </>
        }
      />
      <ListingConfigEditor initial={config} editable={hasPermission(staff.permissions, "settings.manage")} />
    </>
  );
}

export default adminPage(ListingConfigPage);
