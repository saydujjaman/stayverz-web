import "server-only";

import { hostServices } from "@/services";
import type { RealtimeTicket } from "@/lib/realtime/socket-types";

/** POST /realtime/ticket; null when real-time is not available (sample mode). */
export function getRealtimeTicket(): Promise<RealtimeTicket | null> {
  return hostServices().realtime.ticket();
}
