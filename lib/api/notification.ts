import "server-only";

import { cache } from "react";
import { hostServices } from "@/services";
import type { HostNotification } from "@/types/notification";

/** GET /host/notifications */
export const getNotifications = cache((): Promise<HostNotification[]> => hostServices().notifications.list());

/** POST /host/notifications/read */
export function markAllNotificationsRead(): Promise<void> {
  return hostServices().notifications.markAllRead();
}
