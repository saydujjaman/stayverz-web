import "server-only";

import { MOCK_TODAY } from "@/mocks/host/fixtures";
import { addDays } from "@/lib/dates/iso-date";
import type { HostNotification } from "@/types/notification";
import type { NotificationService } from "../contracts";

const notifications: HostNotification[] = [
  { id: "ntf_imran", kind: "booking_request", title: "Imran wants to book 2 – 16 Jan", body: "Answer within 18 hours · 2 h ago", date: MOCK_TODAY, read: false, href: "/host/reservations/res_imran" },
  { id: "ntf_joy", kind: "booking_request", title: "Joy asked to change her dates", body: "27 – 30 Dec → 28 – 31 Dec · 3 h ago", date: MOCK_TODAY, read: false, href: "/host/reservations/res_joy/date-change" },
  { id: "ntf_sadia", kind: "booking_confirmed", title: "Sadia arrives today at 1 pm", body: "Karim bhai meets her at the gate · 5 h ago", date: MOCK_TODAY, read: false, href: "/host/reservations" },
  { id: "ntf_payout", kind: "payout", title: "BDT 12,610 sent to bKash ••••678", body: "Payout for Sadia's stay · yesterday", date: addDays(MOCK_TODAY, -1), read: true, href: "/host/earnings" },
  { id: "ntf_review", kind: "review", title: "Mitu Das left you a 5-star review", body: "Sea-view flat · 2 days ago", date: addDays(MOCK_TODAY, -2), read: true, href: "/host/account/reviews" },
];

/** Sample notifications (handoff 02.3). */
export const mockNotificationService: NotificationService = {
  async list(): Promise<HostNotification[]> {
    return structuredClone(notifications);
  },

  async markAllRead(): Promise<void> {
    for (const notification of notifications) notification.read = true;
  },
};
