import type { IsoDate } from "@/lib/dates/iso-date";

export type NotificationKind = "booking_request" | "booking_confirmed" | "payout" | "review" | "listing";

export interface HostNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  date: IsoDate;
  read: boolean;
  href: string | null;
}
