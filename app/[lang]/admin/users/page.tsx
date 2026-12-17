/*
 * File: app/[lang]/admin/users/page.tsx — the Users page (/admin/users).
 *
 * Why: the redesigned sidebar has one "Users" item and a "Verification" item; both open this page (web Sprint 18).
 * Until web Sprint 17 this address only sent people on to /admin/hosts or /admin/guests; now it is the combined
 * list of everyone who is not staff, with a tab per kind of member (features/admin/components/people-directory.tsx).
 * Older links (?role=host|guest, ?verification=pending) open the matching tab.
 */
import type { Metadata } from "next";
import { adminPage } from "@/components/admin/admin-page";
import { PeopleDirectoryPage } from "@/features/admin/components/people-directory";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.people.title") };
}

function UsersPage({ searchParams }: ListPageProps) {
  return <PeopleDirectoryPage searchParams={searchParams} />;
}

export default adminPage(UsersPage);
