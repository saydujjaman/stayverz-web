"use client";

import { useCallback, useState } from "react";
import { markAllNotificationsRead } from "@/features/notifications/actions";
import type { HostNotification } from "@/types/notification";
import { useAction } from "./use-action";
import { useSocket } from "./use-socket";

/** Notifications with optimistic "mark all as read" and, while `live` is requested, new ones over the socket. */
export function useNotifications(initialNotifications: HostNotification[], live = false) {
  const [notifications, setNotifications] = useState(initialNotifications);
  const { run, pending, error } = useAction(markAllNotificationsRead);

  const socket = useSocket(
    {
      "notification:new": ({ notification }) =>
        setNotifications((current) => (current.some((item) => item.id === notification.id) ? current : [notification, ...current])),
    },
    live,
  );

  const markAllRead = useCallback(async () => {
    let previous: HostNotification[] = [];
    setNotifications((current) => {
      previous = current;
      return current.map((item) => ({ ...item, read: true }));
    });
    const result = await run();
    if (!result.ok) setNotifications(previous);
    return result;
  }, [run]);

  return { notifications, unread: notifications.filter((item) => !item.read).length, markAllRead, pending, error, live: socket.live };
}
