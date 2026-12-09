"use client";

import { useEffect, useRef, useState } from "react";
import { getAdminRealtimeTicketAction } from "@/features/admin/realtime";
import { acquireSocket, releaseSocket, type ConnectionState, type ServerEvents } from "@/lib/realtime";

type AdminEvent = "moderation:flagged" | "conversation:updated";
export type AdminSocketHandlers = { [Name in AdminEvent]?: (data: ServerEvents[Name]) => void };

/** Live admin events. With no backend (mock mode) no socket opens and `state` becomes "unavailable". */
export function useAdminSocket(handlers: AdminSocketHandlers) {
  const [state, setState] = useState<ConnectionState>("idle");
  const handlersRef = useRef(handlers);

  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    const client = acquireSocket(getAdminRealtimeTicketAction);
    const offState = client.onState(setState);
    const offFlagged = client.on("moderation:flagged", (data) => handlersRef.current["moderation:flagged"]?.(data));
    const offUpdated = client.on("conversation:updated", (data) => handlersRef.current["conversation:updated"]?.(data));
    return () => {
      offState();
      offFlagged();
      offUpdated();
      releaseSocket();
    };
  }, []);

  return { state, live: state === "open" };
}
