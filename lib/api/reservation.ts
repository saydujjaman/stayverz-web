import "server-only";

import type { PageView } from "@/types/page";
import { getHostScreen, screenQueryKey } from "./screen";

/** GET /host/reservations */
export function getReservations(query: Record<string, string> = {}): Promise<PageView | null> {
  return getHostScreen(["reservations"], screenQueryKey(query));
}

/** GET /host/pages?path=reservations/:id */
export function getReservationById(reservationId: string): Promise<PageView | null> {
  return getHostScreen(["reservations", reservationId], "");
}
