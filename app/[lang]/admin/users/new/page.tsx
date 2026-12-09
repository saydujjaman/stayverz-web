import type { Metadata } from "next";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import { CreateUserForm } from "@/features/admin/components/user-forms";
import { isLiveArea } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata({ searchParams }: ListPageProps): Promise<Metadata> {
  const [{ t }, { role }] = await Promise.all([getI18n(), searchParams]);
  return { title: t(role === "guest" ? "admin.users.createGuest" : "admin.users.createHost") };
}

async function NewUserPage({ searchParams }: ListPageProps) {
  const { allowed } = await staffWith("users.manage");
  if (!allowed) return <NoAccess />;
  const { role: raw } = await searchParams;
  const role = raw === "guest" ? "guest" : "host";
  const { t } = await getI18n();
  return (
    <>
      <PageHeader
        back={role === "guest" ? { href: "/admin/guests", label: t("admin.nav.guests") } : { href: "/admin/hosts", label: t("admin.nav.hosts") }}
        title={t(role === "guest" ? "admin.users.createGuest" : "admin.users.createHost")}
        // with the Stayverz API the person sets their own password ("Forgot password"); a host shows under
        // Hosts once they have a listing
        description={isLiveArea("users") ? t("admin.users.createLiveHelp") : t(role === "guest" ? "admin.users.createGuestHelp" : "admin.users.createHostHelp")}
      />
      <CreateUserForm key={role} role={role} />
    </>
  );
}

export default adminPage(NewUserPage);
