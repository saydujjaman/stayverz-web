import { SubNav } from "@/components/admin/sub-nav";
import { getI18n } from "@/lib/i18n/server";

/** Tabs of the promo module. */
export async function PromoNav({ current }: { current: string }) {
  const { t } = await getI18n();
  return <SubNav current={current} items={[{ href: "/admin/promos", label: t("promo.nav.banners") }, { href: "/admin/promos/placements", label: t("promo.nav.placements") }, { href: "/admin/promos/analytics", label: t("promo.nav.analytics") }]} />;
}
