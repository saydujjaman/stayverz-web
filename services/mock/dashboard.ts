import "server-only";

import { connection } from "next/server";
import { greetingFor, LISTING_IDS, MOCK_HOST } from "@/mocks/host/fixtures";
import type { TodayView } from "@/types/dashboard";
import type { DashboardService } from "../contracts";

const firstName = MOCK_HOST.name.split(" ")[0] ?? MOCK_HOST.name;

/** Sample Today screen (handoff 02.1). */
export const mockDashboardService: DashboardService = {
  async getToday(): Promise<TodayView> {
    // The greeting depends on the current hour, so it is computed per request.
    await connection();
    return {
      title: `${greetingFor()}, ${firstName}`,
      summary: "1 booking request and 2 arrivals need you today.",
      assistant: {
        id: "today_reply_farhana",
        title: "Reply to Farhana for you?",
        body: "She asked if there is parking. Your listing says 1 car space in the basement. I can send that.",
        actions: [
          { label: "Send reply", kind: "link", href: "/host/messages?thread=thr_farhana" },
          { label: "Edit first", kind: "link", href: "/host/messages?thread=thr_farhana" },
        ],
      },
      sections: [
        {
          kind: "rows",
          title: "Needs you now",
          action: null,
          rows: [
            {
              id: "need_imran",
              icon: "guests",
              title: "Imran wants to book 2–16 Jan",
              subtitle: "Sea-view flat · 14 nights · answer within 18 hours",
              href: null,
              action: { label: "Review", href: "/host/reservations/res_imran" },
              tag: null,
            },
            {
              id: "need_sadia",
              icon: "key",
              title: "Sadia arrives today at 1 pm",
              subtitle: "Karim bhai meets her at the gate",
              href: null,
              action: { label: "Message", href: "/host/messages?thread=thr_sadia" },
              tag: null,
            },
            {
              id: "need_farhana",
              icon: "chat",
              title: "Farhana asked about parking",
              subtitle: "2 hours ago · Hill house",
              href: null,
              action: { label: "Reply", href: "/host/messages?thread=thr_farhana" },
              tag: null,
            },
          ],
        },
        {
          kind: "stats",
          title: "This month",
          stats: [
            { label: "Earned", value: "BDT 1,76,400", note: "+12% on October" },
            { label: "Occupancy", value: "74%", note: "+6 points" },
            { label: "Rating", value: "4.8", note: "46 reviews" },
            { label: "Response", value: "100%", note: "under 1 hour" },
          ],
        },
        {
          kind: "rows",
          title: "Coming up",
          action: { label: "Open calendar", href: `/host/calendar?listing=${LISTING_IDS.seaView}` },
          rows: [
            {
              id: "up_sadia",
              icon: "calendar",
              title: "Sadia · 2 guests",
              subtitle: "Today to 20 Dec · Sea-view flat",
              href: "/host/reservations",
              action: null,
              tag: { label: "Arriving", tone: "primary" },
            },
            {
              id: "up_rahim",
              icon: "calendar",
              title: "Rahim · 4 guests",
              subtitle: "18 to 21 Dec · Hill house",
              href: "/host/reservations",
              action: null,
              tag: { label: "Confirmed", tone: "teal" },
            },
            {
              id: "up_tania",
              icon: "calendar",
              title: "Tania · 3 guests",
              subtitle: "22 to 24 Dec · Sea-view flat",
              href: "/host/reservations/res_tania",
              action: null,
              tag: { label: "Confirmed", tone: "teal" },
            },
          ],
        },
      ],
    };
  },
};
