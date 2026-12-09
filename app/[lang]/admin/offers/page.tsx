import { Plus, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.offers") };
}

async function OffersPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("coupons.manage");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const [{ t, format }, page] = await Promise.all([getI18n(), adminApi().offers.list({ ...readListQuery(params), pageSize: 50 })]);
  return (
    <>
      <PageHeader title={t("admin.offers.title")} description={t("admin.offers.subtitle")} actions={<ButtonLink href="/admin/offers/new" size="sm" leadingIcon={<Plus className="size-4" aria-hidden="true" />}>{t("admin.offers.create")}</ButtonLink>} />
      {page.items.length === 0 ? (
        <div className="rounded-card border border-border/80 bg-surface shadow-card"><EmptyState title={t("admin.offers.empty")} /></div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 wide:grid-cols-3">
          {page.items.map((offer) => (
            <li key={offer.id}>
              <Link href={`/admin/offers/${offer.id}`} className="block overflow-hidden rounded-card border border-border/80 bg-surface shadow-card transition-colors hover:border-border-strong">
                {offer.bannerUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- admin-provided banner URL
                  <img src={offer.bannerUrl} alt="" className="aspect-[2/1] w-full bg-surface-subtle object-cover" />
                ) : (
                  <div className="aspect-[2/1] w-full bg-primary-tint" />
                )}
                <div className="p-4">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={offer.enabled ? "enabled" : "disabled"} />
                    {offer.featured ? <span className="inline-flex items-center gap-1 text-caption font-semibold text-warning"><Star className="size-3.5 fill-current" aria-hidden="true" />{t("admin.offers.featured")}</span> : null}
                  </div>
                  <p className="mt-2 text-[16px] font-semibold text-ink">{offer.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-small text-ink-subtle">{offer.description}</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
                    <div><dt className="text-caption text-ink-subtle">{t("admin.offers.views")}</dt><dd className="text-small font-semibold">{format.number(offer.views)}</dd></div>
                    <div><dt className="text-caption text-ink-subtle">{t("admin.offers.bookings")}</dt><dd className="text-small font-semibold">{format.number(offer.bookings)}</dd></div>
                    <div><dt className="text-caption text-ink-subtle">{t("admin.offers.revenue")}</dt><dd className="truncate text-small font-semibold">{format.money(offer.revenue)}</dd></div>
                  </dl>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default adminPage(OffersPage);
