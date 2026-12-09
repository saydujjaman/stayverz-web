"use server";

import { getRealtimeTicket } from "@/lib/api/realtime";
import type { RealtimeTicket } from "@/lib/realtime/socket-types";
import { requireRole } from "@/lib/auth/session";

/** A ticket for the realtime gateway, or null when real-time is unavailable (sample mode or a backend error). */
export async function getRealtimeTicketAction(): Promise<RealtimeTicket | null> {
  await requireRole("host");
  try {
    return await getRealtimeTicket();
  } catch {
    return null;
  }
}
