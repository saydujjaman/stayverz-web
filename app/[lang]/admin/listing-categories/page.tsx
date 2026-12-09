/*
 * File: app/[lang]/admin/listing-categories/page.tsx — Categories & amenities (/admin/listing-categories).
 *
 * Why: staff decide what kinds of places can be listed (Stays → Flats, Rooms, Resorts …; Services; Experiences), the
 * extra questions each kind asks the host (custom fields, inherited by sub-categories) and the amenities hosts can
 * tick. Hidden items stay on existing listings but are no longer offered to hosts and guests.
 *
 * Data: the Stayverz API (services/stayverz/catalog.ts → GET /v1/admin/catalog); changes go through the dialogs to
 * features/admin/catalog-actions.ts. Needs the console permission listings.manage (API: catalog.manage). With
 * sample data (STAYVERZ_API_MODE=mock) the page only explains that it needs the API.
 */
import { FolderTree, Plus } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { adminPage } from "@/components/admin/admin-page";
import { ActionButton } from "@/components/admin/action-button";
import { FormDialog, type FormDialogField } from "@/components/admin/form-dialog";
import { EmptyState, NoAccess, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { saveAmenityAction, saveCategoryAction, saveFieldAction, setCategoryShownAction } from "@/features/admin/catalog-actions";
import { getCatalogView, isLiveArea } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import type { CatalogCategory, CatalogField, CatalogView } from "@/services/stayverz/catalog";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.listingCategories") };
}

const KINDS = ["home", "service", "experience"] as const;
const SCHEDULING = ["nights", "single_date", "multi_date", "time_slots"] as const;
const FIELD_TYPES = ["text", "number", "boolean", "select", "multiselect", "date"] as const;

async function ListingCategoriesPage() {
  const { allowed } = await staffWith("listings.manage");
  if (!allowed) return <NoAccess />;
  const { t, format } = await getI18n();
  if (!isLiveArea("listings")) {
    return (
      <>
        <PageHeader title={t("admin.nav.listingCategories")} description={t("admin.catalog.subtitle")} />
        <Panel><EmptyState icon={FolderTree} title={t("admin.catalog.needsApi")} /></Panel>
      </>
    );
  }
  const view: CatalogView = await getCatalogView();
  const byParent = new Map<string | null, CatalogCategory[]>();
  for (const c of view.categories) byParent.set(c.parentId, [...(byParent.get(c.parentId) ?? []), c]);
  const policyOptions = [{ value: "", label: t("admin.catalog.noPolicy") }, ...view.policies.map((p) => ({ value: p.code, label: p.nameEn }))];
  const kindLabel = (kind: string) => t(`admin.catalog.kind.${kind as (typeof KINDS)[number]}` as MessageKey);
  const schedulingLabel = (s: string) => t(`admin.catalog.scheduling.${s as (typeof SCHEDULING)[number]}` as MessageKey);

  /** Dialog fields for a category (new or existing). */
  const categoryFields = (c: CatalogCategory | null, parent: CatalogCategory | null): FormDialogField[] => {
    const kind = c?.kind ?? parent?.kind ?? "home";
    return [
      ...(c ? [] : [{ name: "code", label: t("admin.catalog.code"), type: "text" as const, required: true, helper: t("admin.catalog.codeRule") }]),
      { name: "nameEn", label: t("admin.catalog.nameEn"), type: "text", required: true, initial: c?.nameEn ?? "" },
      { name: "nameBn", label: t("admin.catalog.nameBn"), type: "text", initial: c?.nameBn ?? "" },
      ...(c || parent ? [] : [{ name: "kind", label: t("admin.catalog.kindLabel"), type: "select" as const, options: KINDS.map((k) => ({ value: k, label: kindLabel(k) })), initial: "home" }]),
      ...(kind === "home" ? [] : [{ name: "scheduling", label: t("admin.catalog.schedulingLabel"), type: "select" as const, options: SCHEDULING.filter((s) => s !== "nights").map((s) => ({ value: s, label: schedulingLabel(s) })), initial: c?.scheduling ?? "time_slots" }]),
      { name: "defaultPolicyCode", label: t("admin.catalog.defaultPolicy"), type: "select", options: policyOptions, initial: c?.defaultPolicyCode ?? "" },
      { name: "icon", label: t("admin.catalog.icon"), type: "text", initial: c?.icon ?? "", helper: t("admin.catalog.iconHelp") },
      { name: "sort", label: t("admin.catalog.sort"), type: "number", initial: String(c?.sort ?? 0), min: 0, max: 9999 },
      {
        name: "flags",
        label: t("admin.catalog.settings"),
        type: "checkboxes",
        options: [...(c ? [{ value: "active", label: t("admin.catalog.shown") }] : []), ...(kind === "home" ? [{ value: "multiUnit", label: t("admin.catalog.multiUnit") }] : [])],
        initial: [c?.isActive ? "active" : "", c?.isMultiUnit ? "multiUnit" : ""].filter(Boolean).join(","),
      },
    ];
  };

  /** Dialog fields for a custom field (new or existing). */
  const fieldFields = (f: CatalogField | null): FormDialogField[] => [
    ...(f ? [] : [
      { name: "key", label: t("admin.catalog.fieldKey"), type: "text" as const, required: true, helper: t("admin.catalog.codeRule") },
      { name: "type", label: t("admin.catalog.fieldType"), type: "select" as const, options: FIELD_TYPES.map((x) => ({ value: x, label: t(`admin.catalog.type.${x}` as MessageKey) })), initial: "text" },
    ]),
    { name: "labelEn", label: t("admin.catalog.labelEn"), type: "text", required: true, initial: f?.labelEn ?? "" },
    { name: "labelBn", label: t("admin.catalog.labelBn"), type: "text", initial: f?.labelBn ?? "" },
    { name: "helpText", label: t("admin.catalog.helpText"), type: "text", initial: f?.helpText ?? "" },
    { name: "options", label: t("admin.catalog.options"), type: "textarea", helper: t("admin.catalog.optionsHelp"), initial: f ? f.options.map((o) => [o.value, o.labelEn, o.labelBn ?? ""].join(" | ").replace(/ \| $/, "")).join("\n") : "" },
    { name: "sort", label: t("admin.catalog.sort"), type: "number", initial: String(f?.sort ?? 0), min: 0, max: 9999 },
    {
      name: "flags",
      label: t("admin.catalog.settings"),
      type: "checkboxes",
      options: [{ value: "required", label: t("admin.catalog.required") }, { value: "public", label: t("admin.catalog.public") }, ...(f ? [{ value: "active", label: t("admin.catalog.shown") }] : [])],
      initial: f ? [f.isRequired ? "required" : "", f.isPublic ? "public" : "", f.isActive ? "active" : ""].filter(Boolean).join(",") : "public",
    },
  ];

  /** One category row with its fields and sub-categories (indented). */
  const renderCategory = (c: CatalogCategory, depth: number): ReactNode => {
    const children = byParent.get(c.id) ?? [];
    return (
      <li key={c.id} className={depth ? "border-l border-border pl-4" : undefined}>
        <div className="flex flex-col gap-3 py-3 desktop:flex-row desktop:items-start desktop:justify-between">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-body font-semibold text-ink">
              {c.icon ? <span aria-hidden="true">{c.icon}</span> : null}
              {c.nameEn}
              {c.nameBn ? <span className="font-normal text-ink-subtle">· {c.nameBn}</span> : null}
              <StatusBadge status={c.isActive ? "active" : "inactive"} />
            </p>
            <p className="mt-0.5 text-caption text-ink-subtle">
              <code>{c.code}</code> · {kindLabel(c.kind)} · {schedulingLabel(c.scheduling)}
              {c.isMultiUnit ? ` · ${t("admin.catalog.multiUnit")}` : ""} · {t("admin.catalog.listingCount", { count: format.number(c.listingCount) })}
            </p>
            {c.fields.length ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {c.fields.map((f) => (
                  <li key={f.id} className="flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-caption text-ink-secondary">
                    <span className={f.isActive ? undefined : "line-through"}>{f.labelEn}</span>
                    <span className="text-ink-subtle">({t(`admin.catalog.type.${f.type}` as MessageKey)}{f.isRequired ? `, ${t("admin.catalog.required")}` : ""})</span>
                    <FormDialog action={saveFieldAction.bind(null, c.id, f.id)} label={t("admin.actions.edit")} title={t("admin.catalog.editField", { name: f.labelEn })} fields={fieldFields(f)} reason="none" successMessage={t("admin.catalog.saved")} variant="ghost" size="sm" />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <FormDialog action={saveCategoryAction.bind(null, c.id, c.parentId)} label={t("admin.actions.edit")} title={t("admin.catalog.editCategory", { name: c.nameEn })} fields={categoryFields(c, null)} reason="none" successMessage={t("admin.catalog.saved")} />
            <FormDialog action={saveFieldAction.bind(null, c.id, null)} label={t("admin.catalog.addField")} title={t("admin.catalog.addFieldTo", { name: c.nameEn })} description={t("admin.catalog.fieldHelp")} fields={fieldFields(null)} reason="none" successMessage={t("admin.catalog.saved")} />
            <FormDialog action={saveCategoryAction.bind(null, null, c.id)} label={t("admin.catalog.addSub")} title={t("admin.catalog.addSubTo", { name: c.nameEn })} fields={categoryFields(null, c)} reason="none" successMessage={t("admin.catalog.saved")} icon={<Plus className="size-4" aria-hidden="true" />} />
            <ActionButton action={setCategoryShownAction.bind(null, c.id, !c.isActive)} label={t(c.isActive ? "admin.catalog.hide" : "admin.catalog.show")} confirmTitle={t(c.isActive ? "admin.catalog.hideTitle" : "admin.catalog.showTitle", { name: c.nameEn })} confirmBody={c.isActive ? t("admin.catalog.hideBody") : undefined} variant={c.isActive ? "secondary" : "primary"} successMessage={t("admin.catalog.saved")} />
          </div>
        </div>
        {children.length ? <ul className="ml-2 grid gap-1">{children.map((child) => renderCategory(child, depth + 1))}</ul> : null}
      </li>
    );
  };

  const groups = [...new Set(view.amenities.map((a) => a.group))];
  const amenityFields = (code: string | null, a?: CatalogView["amenities"][number]): FormDialogField[] => [
    ...(code ? [] : [{ name: "code", label: t("admin.catalog.code"), type: "text" as const, required: true, helper: t("admin.catalog.codeRule") }]),
    { name: "nameEn", label: t("admin.catalog.nameEn"), type: "text", required: true, initial: a?.nameEn ?? "" },
    { name: "nameBn", label: t("admin.catalog.nameBn"), type: "text", initial: a?.nameBn ?? "" },
    { name: "group", label: t("admin.catalog.group"), type: "text", required: true, initial: a?.group ?? groups[0] ?? "general", helper: t("admin.catalog.groupHelp", { groups: view.amenityGroups.join(", ") }) },
    { name: "icon", label: t("admin.catalog.icon"), type: "text", initial: a?.icon ?? "", helper: t("admin.catalog.iconHelp") },
    { name: "sort", label: t("admin.catalog.sort"), type: "number", initial: String(a?.sort ?? 0), min: 0, max: 9999 },
    { name: "flags", label: t("admin.catalog.settings"), type: "checkboxes", options: [{ value: "active", label: t("admin.catalog.shown") }], initial: !a || a.isActive ? "active" : "" },
  ];

  return (
    <>
      <PageHeader
        title={t("admin.nav.listingCategories")}
        description={t("admin.catalog.subtitle")}
        actions={<FormDialog action={saveCategoryAction.bind(null, null, null)} label={t("admin.catalog.addCategory")} title={t("admin.catalog.addCategory")} fields={categoryFields(null, null)} reason="none" successMessage={t("admin.catalog.saved")} variant="primary" icon={<Plus className="size-4" aria-hidden="true" />} />}
      />
      <div className="grid gap-6">
        <Panel title={t("admin.catalog.categories")} description={t("admin.catalog.categoriesHelp")}>
          {(byParent.get(null) ?? []).length === 0 ? <EmptyState icon={FolderTree} title={t("admin.catalog.noCategories")} /> : (
            <ul className="divide-y divide-border">{(byParent.get(null) ?? []).map((c) => renderCategory(c, 0))}</ul>
          )}
        </Panel>
        <Panel
          title={t("admin.catalog.amenities")}
          description={t("admin.catalog.amenitiesHelp")}
          actions={<FormDialog action={saveAmenityAction.bind(null, null)} label={t("admin.catalog.addAmenity")} title={t("admin.catalog.addAmenity")} fields={amenityFields(null)} reason="none" successMessage={t("admin.catalog.saved")} icon={<Plus className="size-4" aria-hidden="true" />} />}
        >
          <div className="grid gap-5">
            {groups.map((group) => (
              <section key={group}>
                <h3 className="mb-2 text-small font-semibold capitalize text-ink">{group.replace(/_/g, " ")}</h3>
                <ul className="flex flex-wrap gap-2">
                  {view.amenities.filter((a) => a.group === group).map((a) => (
                    <li key={a.code} className="flex items-center gap-1.5 rounded-tile border border-border bg-surface px-2.5 py-1.5 text-small">
                      {a.icon ? <span aria-hidden="true">{a.icon}</span> : null}
                      <span className={a.isActive ? "text-ink" : "text-ink-subtle line-through"}>{a.nameEn}</span>
                      {a.nameBn ? <span className="text-ink-subtle">· {a.nameBn}</span> : null}
                      <span className="text-caption text-ink-subtle">({format.number(a.listingCount)})</span>
                      <FormDialog action={saveAmenityAction.bind(null, a.code)} label={t("admin.actions.edit")} title={t("admin.catalog.editAmenity", { name: a.nameEn })} fields={amenityFields(a.code, a)} reason="none" successMessage={t("admin.catalog.saved")} variant="ghost" size="sm" />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}

export default adminPage(ListingCategoriesPage);
