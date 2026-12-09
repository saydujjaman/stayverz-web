"use server";

import { getRealtimeTicket } from "@/lib/api/realtime";
import { requireStaff } from "@/lib/auth/admin";
import type { RealtimeTicket } from "@/lib/realtime/socket-types";

/**
 * A realtime ticket for the Admin console, or null when live updates are
 * unavailable (mock mode, or a backend error). The backend must only send
 * admin events (moderation:*, conversation:*) on staff tickets.
 */
export async function getAdminRealtimeTicketAction(): Promise<RealtimeTicket | null> {
  await requireStaff();
  try {
    return await getRealtimeTicket();
  } catch {
    return null;
  }
}
