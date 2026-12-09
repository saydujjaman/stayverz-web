import type { Metadata } from "next";
import Link from "next/link";
import { HostPage, PageHeader } from "@/components/host/page";
import { NotificationList } from "@/features/notifications/components/notifications-menu";
import { withSession } from "@/lib/auth/session";
import { getNotifications } from "@/lib/api/notification";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("notifications.title") };
}

/** Notifications page for small screens, where the bell opens a page instead of a drop-down. */
export default async function NotificationsPage() {
  const notifications = await withSession(() => getNotifications());
  const { t } = await getI18n();
  return (
    <HostPage>
      <PageHeader title={t("notifications.title")} />
      <div className="-mx-4 overflow-hidden border-y border-border desktop:mx-0 desktop:rounded-tile desktop:border">
        <NotificationList notifications={notifications} />
      </div>
      <Link href="/host/account/notifications" className="mt-4 inline-block text-body font-semibold text-primary hover:text-primary-strong">
        {t("notifications.settings")}
      </Link>
    </HostPage>
  );
}
