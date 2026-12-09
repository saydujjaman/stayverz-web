import type { Metadata } from "next";
import { FormDialog } from "@/components/admin/form-dialog";
import { NoAccess, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { SubNav } from "@/components/admin/sub-nav";
import { saveServiceCategoryAction } from "@/features/admin/ops-actions";
import { providerTabs } from "@/features/admin/ops-tabs";
import { adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import type { ServiceCategory } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.ops.tab.categories") };
}

async function CategoriesPage() {
  const { allowed } = await staffWith("providers.manage");
  if (!allowed) return <NoAccess />;
  const [{ t }, categories] = await Promise.all([getI18n(), adminOpsApi().providers.categories()]);
  const kinds = (["assistance", "experience"] as const).map((value) => ({ value, label: t(`admin.ops.kind.${value}`) }));
  const fields = (category: ServiceCategory | null) => [
    { name: "name", label: t("admin.ops.nameEn"), type: "text" as const, required: true, initial: category?.name ?? "" },
    { name: "nameBn", label: t("admin.ops.nameBn"), type: "text" as const, required: true, initial: category?.nameBn ?? "" },
    { name: "kind", label: t("admin.common.type"), type: "select" as const, required: true, initial: category?.kind ?? "assistance", options: kinds },
    { name: "enabled", label: t("admin.common.status"), type: "select" as const, required: true, initial: category && !category.enabled ? "no" : "yes", options: [{ value: "yes", label: t("admin.status.enabled") }, { value: "no", label: t("admin.status.disabled") }] },
  ];
  return (
    <>
      <PageHeader
        title={t("admin.nav.providers")}
        description={t("admin.ops.categoriesHelp")}
        actions={<FormDialog action={saveServiceCategoryAction.bind(null, null)} label={t("admin.ops.addCategory")} title={t("admin.ops.addCategory")} reason="none" variant="primary" fields={fields(null)} successMessage={t("admin.ops.categorySaved")} />}
      />
      <SubNav current="/admin/providers/categories" items={providerTabs(t)} />
      <div className="grid gap-4 desktop:grid-cols-2">
        {kinds.map((kind) => (
          <Panel key={kind.value} title={kind.label} flush>
            <ul className="divide-y divide-border">
              {categories.filter((category) => category.kind === kind.value).map((category) => (
                <li key={category.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="block text-body font-medium text-ink">{category.name}</span>
                    <span className="block text-small text-ink-subtle" lang="bn">{category.nameBn}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <StatusBadge status={category.enabled ? "enabled" : "disabled"} />
                    <FormDialog action={saveServiceCategoryAction.bind(null, category.id)} label={t("admin.ops.edit")} title={t("admin.ops.editCategory", { name: category.name })} reason="none" fields={fields(category)} successMessage={t("admin.ops.categorySaved")} />
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </div>
    </>
  );
}

export default adminPage(CategoriesPage);
