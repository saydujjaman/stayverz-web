import type { Metadata } from "next";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { EMPTY_LISTING, ListingForm } from "@/features/admin/components/listing-form";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.listings.createOnBehalf") };
}

async function NewListingPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("listings.manage");
  if (!allowed) return <NoAccess />;
  const { host } = await searchParams;
  const [{ t }, hosts] = await Promise.all([getI18n(), adminApi().users.list({ page: 1, pageSize: 500, role: "host", status: "active", sort: "name", dir: "asc" })]);
  const options = hosts.items.map((item) => ({ id: item.id, name: item.name }));
  const preferred = options.findIndex((item) => item.id === host);
  if (preferred > 0) options.unshift(...options.splice(preferred, 1));
  return (
    <>
      <PageHeader back={{ href: "/admin/listings", label: t("admin.nav.listings") }} title={t("admin.listings.createOnBehalf")} description={t("admin.listings.createHelp")} />
      <ListingForm listingId={null} initial={EMPTY_LISTING} hosts={options} />
    </>
  );
}

export default adminPage(NewListingPage);
