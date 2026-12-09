import type { Metadata } from "next";
import { NoAccess, NotFoundPanel, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { BannerEditor } from "@/features/promo/components/banner-editor";
import { promoApi } from "@/lib/api/promo";
import { staffWith } from "@/lib/auth/admin";
import type { DetailPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { PromoBannerInput } from "@/types/promo";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("promo.edit") };
}

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

async function EditBannerPage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("promos.view");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const [{ t }, banner, placements, analytics] = await Promise.all([getI18n(), promoApi().banners.get(id), promoApi().placements.list(), promoApi().analytics({ from: day(-29), to: day(0), bannerId: id })]);
  if (!banner) return <NotFoundPanel />;
  const { status, version, updatedAt } = banner;
  const input: PromoBannerInput = { internalName: banner.internalName, title: banner.title, subtitle: banner.subtitle, desktopImage: banner.desktopImage, mobileImage: banner.mobileImage, alt: banner.alt, ctaLabel: banner.ctaLabel, ctaUrl: banner.ctaUrl, locale: banner.locale, startsAt: banner.startsAt, endsAt: banner.endsAt, priority: banner.priority, displayOrder: banner.displayOrder, placements: banner.placements, audience: banner.audience, location: banner.location, campaign: banner.campaign };
  const has = (permission: Parameters<typeof hasPermission>[1]) => hasPermission(staff.permissions, permission);
  return (
    <>
      <PageHeader back={{ href: "/admin/promos", label: t("promo.title") }} title={banner.internalName} description={banner.updatedBy ? t("cms.pages.lastEdited", { name: banner.updatedBy.name, when: new Date(updatedAt).toLocaleString() }) : undefined} />
      <BannerEditor key={`${version}`} bannerId={id} initial={input} status={status} version={version} placements={placements} stats={analytics.totals} can={{ manage: has("promos.manage"), publish: has("promos.publish"), media: has("media.manage") }} />
    </>
  );
}

export default adminPage(EditBannerPage);
