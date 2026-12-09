import "server-only";

import { apiRequest } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { object, parse, string, type Validator } from "@/lib/api/schema";
import type { RealtimeTicket } from "@/lib/realtime/socket-types";
import type { RealtimeService } from "../contracts";

const ticketSchema: Validator<RealtimeTicket> = object({ url: string, ticket: string, expiresAt: string });

export const httpRealtimeService: RealtimeService = {
  async ticket() {
    return parse(ticketSchema, await apiRequest(endpoints.realtime.ticket, { method: "POST" }));
  },
};
