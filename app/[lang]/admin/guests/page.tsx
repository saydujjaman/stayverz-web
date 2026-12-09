import type { Metadata } from "next";
import { UserListPage } from "@/features/admin/components/user-list";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.users.guestsTitle") };
}

function Page({ searchParams }: ListPageProps) {
  return <UserListPage role="guest" searchParams={searchParams} />;
}

export default adminPage(Page);
