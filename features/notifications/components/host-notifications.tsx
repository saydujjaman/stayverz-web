import { getSessionUser } from "@/lib/auth/session";
import { getNotifications } from "@/lib/api/notification";
import { NotificationsMenu } from "./notifications-menu";

export async function HostNotifications() {
  const user = await getSessionUser();
  if (!user) return null;
  const notifications = await getNotifications().catch(() => null);
  if (!notifications) return null;
  return <NotificationsMenu initialNotifications={notifications} />;
}
