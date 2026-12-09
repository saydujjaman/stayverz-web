"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { HOST_NOTIFICATIONS } from "@/config/navigation";
import { useI18n, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { HostNotification } from "@/types/notification";
import { useNotifications } from "@/hooks/use-notifications";

const SETTINGS_HREF = "/host/account/notifications";

/** Bell: drop-down with the last 5 notifications on desktop (02.3); the Notifications page on mobile. */
export function NotificationsMenu({ initialNotifications }: { initialNotifications: HostNotification[] }) {
  const [open, setOpen] = useState(false);
  const { notifications, markAllRead: markAll, pending } = useNotifications(initialNotifications, open);
  const containerRef = useRef<HTMLDivElement>(null);
  const { notify } = useToast();
  const { t, format } = useI18n();
  const unread = notifications.filter((item) => !item.read).length;

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const markAllRead = () => {
    void markAll().then((result) => {
      if (!result.ok) notify({ tone: "error", message: result.message });
    });
  };

  const label = unread > 0 ? t("notifications.unreadLabel", { count: format.number(unread) }) : t("notifications.title");
  const iconClass = "relative flex size-9 items-center justify-center rounded-full text-ink hover:bg-surface-subtle";

  return (
    <div ref={containerRef} className="relative">
      <Link href={HOST_NOTIFICATIONS} aria-label={label} className={cn(iconClass, "desktop:hidden")}>
        <Bell className="size-5" aria-hidden="true" />
      </Link>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(iconClass, "hidden desktop:flex")}
      >
        <Bell className="size-5" aria-hidden="true" />
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label={t("notifications.title")}
          className="absolute right-[-60px] top-[calc(100%+14px)] z-40 hidden w-[378px] animate-fade-in overflow-hidden rounded-tile border border-border bg-surface shadow-popover desktop:block"
        >
          <div className="flex items-center justify-between px-4 pb-2.5 pt-4">
            <p className="text-[16px] font-semibold text-ink">{t("notifications.title")}</p>
            <button
              type="button"
              onClick={markAllRead}
              disabled={unread === 0 || pending}
              className="text-small font-semibold text-primary disabled:text-ink-disabled"
            >
              {t("notifications.markAllRead")}
            </button>
          </div>
          <NotificationList notifications={notifications.slice(0, 5)} onNavigate={() => setOpen(false)} />
          <div className="border-t border-border px-4 py-3">
            <Link href={SETTINGS_HREF} onClick={() => setOpen(false)} className="text-small font-semibold text-primary">
              {t("notifications.settings")}
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function NotificationList({ notifications, onNavigate }: { notifications: HostNotification[]; onNavigate?: () => void }) {
  const t = useT();
  return (
    <ul>
      {notifications.map((item) => {
        const body = (
          <>
            <span className="flex w-2 shrink-0 justify-center pt-[7px]" aria-hidden="true">
              {item.read ? null : <span className="size-2 rounded-full bg-primary" />}
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] leading-5 text-ink">
                {item.title}
                {item.read ? null : <span className="sr-only">{t("notifications.unread")}</span>}
              </span>
              <span className="mt-0.5 block text-caption font-normal text-ink-subtle">{item.body}</span>
            </span>
          </>
        );
        const rowClass = cn("flex gap-3 px-4 py-3", !item.read && "bg-primary-tint");
        return (
          <li key={item.id}>
            {item.href ? (
              <Link href={item.href} onClick={onNavigate} className={cn(rowClass, "hover:bg-surface-subtle")}>
                {body}
              </Link>
            ) : (
              <div className={rowClass}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
