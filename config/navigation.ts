import { CalendarDays, ClipboardList, Ellipsis, MessageSquare, Sun, type LucideIcon } from "lucide-react";
import type { MessageKey } from "@/lib/i18n/translate";

export interface NavItem {
  href: string;
  /** Dictionary key for the label. */
  label: MessageKey;
  /** Other path prefixes that also mark this item as current. */
  alsoMatches?: readonly string[];
}

export interface TabItem extends NavItem {
  icon: LucideIcon;
}

export const HOST_HOME = "/host/dashboard";
export const HOST_ACCOUNT = "/host/account";
export const HOST_NOTIFICATIONS = "/host/notifications";

/** Desktop top bar, in the handoff's order. */
export const hostNavigation: NavItem[] = [
  { href: HOST_HOME, label: "nav.today" },
  { href: "/host/reservations", label: "nav.reservations" },
  { href: "/host/calendar", label: "nav.calendar" },
  { href: "/host/listings", label: "nav.listings" },
  { href: "/host/messages", label: "nav.messages" },
  { href: "/host/earnings", label: "nav.earnings" },
];

/** Mobile bottom tab bar: Listings, Earnings and Account live under Menu. */
export const hostMobileTabs: TabItem[] = [
  { href: HOST_HOME, label: "nav.today", icon: Sun },
  { href: "/host/reservations", label: "nav.reservations", icon: ClipboardList },
  { href: "/host/calendar", label: "nav.calendar", icon: CalendarDays },
  { href: "/host/messages", label: "nav.inbox", icon: MessageSquare },
  { href: HOST_ACCOUNT, label: "nav.menu", icon: Ellipsis, alsoMatches: ["/host/listings", "/host/earnings", HOST_NOTIFICATIONS] },
];

function normalize(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

function matches(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/** The most specific item whose section contains the path, including nested and dynamic routes. */
export function activeItem<T extends NavItem>(items: readonly T[], pathname: string): T | null {
  const path = normalize(pathname);
  let best: { item: T; length: number } | null = null;
  for (const item of items) {
    for (const prefix of [item.href, ...(item.alsoMatches ?? [])]) {
      if (matches(path, prefix) && (!best || prefix.length > best.length)) best = { item, length: prefix.length };
    }
  }
  return best?.item ?? null;
}

const mobileTitles: { prefix: string; title: MessageKey }[] = [
  { prefix: HOST_HOME, title: "nav.today" },
  { prefix: "/host/reservations", title: "nav.reservations" },
  { prefix: "/host/calendar", title: "nav.calendar" },
  { prefix: "/host/listings", title: "nav.listings" },
  { prefix: "/host/messages", title: "nav.inbox" },
  { prefix: "/host/earnings", title: "nav.earnings" },
  { prefix: HOST_NOTIFICATIONS, title: "nav.notifications" },
  { prefix: HOST_ACCOUNT, title: "nav.menu" },
];

/** Dictionary key of the mobile top-bar title for a path. */
export function mobilePageTitle(pathname: string): MessageKey {
  const path = normalize(pathname);
  return mobileTitles.find((entry) => matches(path, entry.prefix))?.title ?? "nav.hosting";
}
