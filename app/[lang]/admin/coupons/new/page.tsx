import type { Metadata } from "next";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { campaignOptions } from "@/features/admin/components/campaign-options";
import { CouponForm } from "@/features/admin/components/coupon-form";
import { addDays } from "@/lib/dates/iso-date";
import { staffWith } from "@/lib/auth/admin";
import { todayInDhaka } from "@/lib/admin/format";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.coupons.create") };
}

async function NewCouponPage() {
  const { allowed } = await staffWith("coupons.manage");
  if (!allowed) return <NoAccess />;
  const [{ t }, options] = await Promise.all([getI18n(), campaignOptions()]);
  const today = todayInDhaka();
  return (
    <>
      <PageHeader back={{ href: "/admin/coupons", label: t("admin.nav.coupons") }} title={t("admin.coupons.create")} />
      <CouponForm
        couponId={null}
        listings={options.listings}
        hosts={options.hosts}
        initial={{ code: "", description: "", type: "percent", value: 10, maxDiscount: null, minBookingAmount: 0, startsAt: today, expiresAt: addDays(today, 30), usageLimit: null, perUserLimit: 1, firstBookingOnly: false, restrictions: { listingIds: [], categories: [], hostIds: [] }, active: true }}
      />
    </>
  );
}

export default adminPage(NewCouponPage);
