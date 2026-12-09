import { hasPermission } from "@/config/admin-permissions";
import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { MetricCard, NoAccess, NotFoundPanel, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { deleteCouponAction, setCouponActiveAction } from "@/features/admin/actions";
import { campaignOptions } from "@/features/admin/components/campaign-options";
import { CouponForm } from "@/features/admin/components/coupon-form";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { couponState, dayOf, omit, todayInDhaka } from "@/lib/admin/format";
import type { DetailPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.coupons.detail") };
}

async function CouponPage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("coupons.manage");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const [{ t, format }, coupon, usage, options] = await Promise.all([getI18n(), adminApi().coupons.get(id), adminApi().coupons.usage(id), campaignOptions()]);
  if (!coupon) return <NotFoundPanel />;
  const { usedCount, totalDiscount, bookingRevenue } = coupon;
  const input = omit(coupon, ["id", "usedCount", "totalDiscount", "bookingRevenue", "createdAt"]);
  return (
    <>
      <PageHeader
        back={{ href: "/admin/coupons", label: t("admin.nav.coupons") }}
        title={<span className="font-mono">{coupon.code}</span>}
        description={coupon.description}
        actions={
          <>
            <StatusBadge status={couponState(coupon, todayInDhaka())} />
            <ActionButton action={setCouponActiveAction.bind(null, id, !coupon.active)} label={t(coupon.active ? "admin.coupons.deactivate" : "admin.coupons.activate")} confirmTitle={t(coupon.active ? "admin.coupons.deactivateTitle" : "admin.coupons.activateTitle", { code: coupon.code })} successMessage={t("admin.coupons.saved")} />
            {hasPermission(staff.permissions, "coupons.delete") ? <ActionButton action={deleteCouponAction.bind(null, id)} label={t("admin.actions.delete")} confirmTitle={t("admin.coupons.deleteTitle", { code: coupon.code })} confirmBody={t("admin.coupons.deleteBody")} reason="required" variant="danger" successMessage={t("admin.coupons.deleted")} redirectTo="/admin/coupons" /> : null}
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 desktop:grid-cols-4">
        <MetricCard label={t("admin.coupons.used")} value={format.number(usedCount)} note={coupon.usageLimit ? t("admin.coupons.ofLimit", { limit: format.number(coupon.usageLimit) }) : t("admin.coupons.unlimited")} />
        <MetricCard label={t("admin.coupons.totalDiscount")} value={format.money(totalDiscount)} />
        <MetricCard label={t("admin.coupons.bookingRevenue")} value={format.money(bookingRevenue)} tone="success" />
        <MetricCard label={t("admin.coupons.avgDiscount")} value={usedCount ? format.money(totalDiscount / usedCount) : "—"} />
      </div>
      <div className="mt-6 grid gap-6 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <CouponForm couponId={id} initial={input} listings={options.listings} hosts={options.hosts} />
        <Panel title={t("admin.coupons.usageHistory")} flush className="self-start">
          {usage.length === 0 ? <p className="px-5 py-6 text-small text-ink-subtle">{t("admin.coupons.noUsage")}</p> : (
            <ul className="divide-y divide-border">
              {usage.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-ink">{item.reservationCode}</p>
                    <p className="truncate text-caption text-ink-subtle">{item.guestName} · {format.date(dayOf(item.usedAt), "dayMonthYear")}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-small font-semibold tabular-nums text-ink">− {format.money(item.discount)}</p>
                    <p className="text-caption text-ink-subtle">{format.money(item.bookingAmount)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

export default adminPage(CouponPage);
