import { Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import { FormDialog, type FormDialogField } from "@/components/admin/form-dialog";
import { Badge } from "@/components/admin/badge";
import { NoAccess, PageHeader, Panel } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { savePlacementFormAction } from "@/features/promo/actions";
import { PromoNav } from "@/features/promo/components/promo-nav";
import { promoApi } from "@/lib/api/promo";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { aspectRatio } from "@/lib/promo/validate";
import type { PromoPlacement } from "@/types/promo";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("promo.nav.placements") };
}

async function PlacementsPage() {
  const { staff, allowed } = await staffWith("promos.view");
  if (!allowed) return <NoAccess />;
  const [{ t, format }, placements] = await Promise.all([getI18n(), promoApi().placements.list()]);
  const canEdit = hasPermission(staff.permissions, "promos.placements");
  const fields = (placement: PromoPlacement | null): FormDialogField[] => [
    { name: "name", label: t("promo.placement.name"), type: "text", required: true, initial: placement?.name },
    { name: "key", label: t("promo.placement.key"), type: "text", required: true, initial: placement?.key, helper: t("promo.placement.keyHelp") },
    { name: "description", label: t("promo.placement.description"), type: "textarea", initial: placement?.description },
    { name: "location", label: t("promo.placement.location"), type: "text", initial: placement?.location },
    { name: "devices", label: t("promo.placement.devices"), type: "checkboxes", options: [{ value: "desktop", label: t("promo.placement.desktop") }, { value: "mobile", label: t("promo.placement.mobile") }], initial: (placement?.devices ?? ["desktop", "mobile"]).join(",") },
    { name: "desktopWidth", label: t("promo.placement.desktopWidth"), type: "number", min: 100, max: 4000, initial: String(placement?.desktopWidth ?? 1600) },
    { name: "desktopHeight", label: t("promo.placement.desktopHeight"), type: "number", min: 50, max: 3000, initial: String(placement?.desktopHeight ?? 400) },
    { name: "mobileWidth", label: t("promo.placement.mobileWidth"), type: "number", min: 100, max: 2000, initial: String(placement?.mobileWidth ?? 800) },
    { name: "mobileHeight", label: t("promo.placement.mobileHeight"), type: "number", min: 50, max: 2000, initial: String(placement?.mobileHeight ?? 600) },
    { name: "maxActive", label: t("promo.placement.maxActive"), type: "number", min: 1, max: 10, initial: String(placement?.maxActive ?? 1) },
    { name: "mode", label: t("promo.placement.mode"), type: "select", options: [{ value: "priority", label: t("promo.placement.modePriority") }, { value: "rotation", label: t("promo.placement.modeRotation") }], initial: placement?.mode ?? "priority" },
    { name: "rotationSeconds", label: t("promo.placement.rotationSeconds"), type: "number", min: 3, max: 60, initial: String(placement?.rotationSeconds ?? 6) },
    { name: "active", label: t("promo.placement.active"), type: "select", options: [{ value: "yes", label: t("promo.placement.activeYes") }, { value: "no", label: t("promo.placement.activeNo") }], initial: placement && !placement.active ? "no" : "yes" },
  ];
  return (
    <>
      <PageHeader
        title={t("promo.title")}
        description={t("promo.placement.help")}
        actions={canEdit ? <FormDialog action={savePlacementFormAction.bind(null, "new")} label={t("promo.placement.new")} title={t("promo.placement.new")} description={t("promo.placement.superAdminOnly")} variant="primary" icon={<Plus className="size-4" aria-hidden="true" />} fields={fields(null)} successMessage={t("promo.placement.saved")} /> : null}
      />
      <PromoNav current="/admin/promos/placements" />
      {!canEdit ? <p className="mb-4 rounded-tile bg-surface-subtle px-4 py-3 text-small text-ink-secondary">{t("promo.placement.readOnly")}</p> : null}
      <div className="grid gap-4 desktop:grid-cols-2">
        {placements.map((placement) => (
          <Panel
            key={placement.id}
            title={placement.name}
            description={placement.description}
            actions={canEdit ? <FormDialog action={savePlacementFormAction.bind(null, placement.id)} label={t("promo.placement.edit")} title={placement.name} description={t("promo.placement.superAdminOnly")} icon={<Pencil className="size-4" aria-hidden="true" />} fields={fields(placement)} successMessage={t("promo.placement.saved")} /> : null}
          >
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-small">
              <div><dt className="text-ink-subtle">{t("promo.placement.key")}</dt><dd><code className="rounded-sm bg-surface-subtle px-1.5 py-0.5 text-caption">{placement.key}</code></dd></div>
              <div><dt className="text-ink-subtle">{t("admin.common.status")}</dt><dd><Badge tone={placement.active ? "success" : "neutral"}>{placement.active ? t("promo.placement.activeYes") : t("promo.placement.activeNo")}</Badge></dd></div>
              <div className="col-span-2"><dt className="text-ink-subtle">{t("promo.placement.location")}</dt><dd className="text-ink">{placement.location || "—"}</dd></div>
              <div><dt className="text-ink-subtle">{t("promo.placement.desktop")}</dt><dd className="tabular-nums text-ink">{placement.devices.includes("desktop") ? `${placement.desktopWidth}×${placement.desktopHeight} (${aspectRatio(placement.desktopWidth, placement.desktopHeight)})` : "—"}</dd></div>
              <div><dt className="text-ink-subtle">{t("promo.placement.mobile")}</dt><dd className="tabular-nums text-ink">{placement.devices.includes("mobile") ? `${placement.mobileWidth}×${placement.mobileHeight} (${aspectRatio(placement.mobileWidth, placement.mobileHeight)})` : "—"}</dd></div>
              <div><dt className="text-ink-subtle">{t("promo.placement.mode")}</dt><dd className="text-ink">{placement.mode === "rotation" ? t("promo.placement.rotatesEvery", { seconds: placement.rotationSeconds }) : t("promo.placement.modePriority")}</dd></div>
              <div><dt className="text-ink-subtle">{t("promo.placement.liveOfMax")}</dt><dd className="tabular-nums text-ink">{format.number(placement.liveCount)} / {format.number(placement.maxActive)}</dd></div>
            </dl>
          </Panel>
        ))}
      </div>
    </>
  );
}

export default adminPage(PlacementsPage);
