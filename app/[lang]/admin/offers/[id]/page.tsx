import { hasPermission } from "@/config/admin-permissions";
import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { MetricCard, NoAccess, NotFoundPanel, PageHeader, StatusBadge } from "@/components/admin/ui";
import { deleteOfferAction, setOfferEnabledAction } from "@/features/admin/actions";
import { campaignOptions } from "@/features/admin/components/campaign-options";
import { OfferForm } from "@/features/admin/components/coupon-form";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { omit } from "@/lib/admin/format";
import type { DetailPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.offers.detail") };
}

async function OfferPage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("coupons.manage");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const [{ t, format }, offer, options] = await Promise.all([getI18n(), adminApi().offers.get(id), campaignOptions()]);
  if (!offer) return <NotFoundPanel />;
  const { views, clicks, bookings, revenue } = offer;
  const input = omit(offer, ["id", "views", "clicks", "bookings", "revenue", "createdAt"]);
  return (
    <>
      <PageHeader
        back={{ href: "/admin/offers", label: t("admin.nav.offers") }}
        title={offer.title}
        actions={
          <>
            <StatusBadge status={offer.enabled ? "enabled" : "disabled"} />
            <ActionButton action={setOfferEnabledAction.bind(null, id, !offer.enabled)} label={t(offer.enabled ? "admin.offers.disable" : "admin.offers.enable")} confirmTitle={t(offer.enabled ? "admin.offers.disableTitle" : "admin.offers.enableTitle")} successMessage={t("admin.offers.saved")} />
            {hasPermission(staff.permissions, "coupons.delete") ? <ActionButton action={deleteOfferAction.bind(null, id)} label={t("admin.actions.delete")} confirmTitle={t("admin.offers.deleteTitle")} reason="required" variant="danger" successMessage={t("admin.offers.deleted")} redirectTo="/admin/offers" /> : null}
          </>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 desktop:grid-cols-4">
        <MetricCard label={t("admin.offers.views")} value={format.number(views)} />
        <MetricCard label={t("admin.offers.clickRate")} value={views ? format.percent(clicks / views) : "—"} note={t("admin.offers.clicks", { count: format.number(clicks) })} />
        <MetricCard label={t("admin.offers.bookings")} value={format.number(bookings)} note={clicks ? t("admin.offers.conversion", { rate: format.percent(bookings / clicks) }) : undefined} />
        <MetricCard label={t("admin.offers.revenue")} value={format.money(revenue)} tone="success" />
      </div>
      <OfferForm offerId={id} initial={input} listings={options.listings} />
    </>
  );
}

export default adminPage(OfferPage);
