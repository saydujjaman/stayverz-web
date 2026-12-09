import { House, Repeat2, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListCard, ListRow } from "@/components/host/list";
import { PageViewScreen } from "@/components/host/page-view";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { LanguageSetting } from "@/features/i18n/components/language-setting";
import { withSession } from "@/lib/auth/session";
import { getAccount } from "@/lib/api/account";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("account.title") };
}

/**
 * Handoff 08.1 Account. Below 900 px it is also the Menu tab, so it lists the
 * sections that the desktop top bar shows but the bottom tab bar does not.
 */
export default async function AccountPage() {
  const view = await withSession(() => getAccount());
  if (!view) notFound();
  const { t } = await getI18n();
  return (
    <PageViewScreen
      view={view}
      lead={
        <nav aria-label={t("account.menu")} className="mb-6 desktop:hidden">
          <ListCard>
            <ListRow icon={House} title={t("account.listings")} subtitle={t("account.listingsSubtitle")} href="/host/listings" chevron />
            <ListRow icon={Wallet} title={t("account.earnings")} subtitle={t("account.earningsSubtitle")} href="/host/earnings" chevron />
            <ListRow icon={Repeat2} title={t("account.switchToTravelling")} subtitle={t("account.switchSubtitle")} />
          </ListCard>
        </nav>
      }
      trail={
        <>
          <LanguageSetting className="mt-6" />
          <SignOutButton variant="danger" className="mt-6 flex justify-center desktop:justify-start" />
        </>
      }
    />
  );
}
