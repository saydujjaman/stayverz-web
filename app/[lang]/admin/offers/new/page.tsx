import type { Metadata } from "next";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { campaignOptions } from "@/features/admin/components/campaign-options";
import { OfferForm } from "@/features/admin/components/coupon-form";
import { addDays } from "@/lib/dates/iso-date";
import { staffWith } from "@/lib/auth/admin";
import { todayInDhaka } from "@/lib/admin/format";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.offers.create") };
}

async function NewOfferPage() {
  const { allowed } = await staffWith("coupons.manage");
  if (!allowed) return <NoAccess />;
  const [{ t }, options] = await Promise.all([getI18n(), campaignOptions()]);
  const today = todayInDhaka();
  return (
    <>
      <PageHeader back={{ href: "/admin/offers", label: t("admin.nav.offers") }} title={t("admin.offers.create")} />
      <OfferForm offerId={null} listings={options.listings} initial={{ title: "", description: "", bannerUrl: "", discountType: "percent", discountValue: 10, audience: "all", listingIds: [], categories: [], startsAt: today, endsAt: addDays(today, 30), featured: false, enabled: false }} />
    </>
  );
}

export default adminPage(NewOfferPage);
