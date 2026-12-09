import type { Metadata } from "next";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { BannerEditor } from "@/features/promo/components/banner-editor";
import { promoApi } from "@/lib/api/promo";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("promo.new") };
}

async function NewBannerPage() {
  const { staff, allowed } = await staffWith("promos.manage");
  if (!allowed) return <NoAccess />;
  const [{ t }, placements] = await Promise.all([getI18n(), promoApi().placements.list()]);
  return (
    <>
      <PageHeader back={{ href: "/admin/promos", label: t("promo.title") }} title={t("promo.new")} description={t("promo.newHelp")} />
      <BannerEditor
        bannerId={null}
        status="draft"
        version={0}
        placements={placements}
        stats={null}
        can={{ manage: true, publish: hasPermission(staff.permissions, "promos.publish"), media: hasPermission(staff.permissions, "media.manage") }}
        initial={{ internalName: "", title: "", subtitle: "", desktopImage: null, mobileImage: null, alt: "", ctaLabel: "", ctaUrl: "", locale: "en", startsAt: null, endsAt: null, priority: 50, displayOrder: 0, placements: [], audience: "everyone", location: "", campaign: "" }}
      />
    </>
  );
}

export default adminPage(NewBannerPage);
