"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getRealtimeTicketAction } from "@/features/realtime/actions";
import { acquireSocket, releaseSocket, SERVER_EVENT_NAMES, type ClientEventName, type ClientEvents, type ConnectionState, type ServerEventName, type ServerEvents, type SocketClient } from "@/lib/realtime";

export type SocketHandlers = { [Name in ServerEventName]?: (data: ServerEvents[Name]) => void };

function bind<Name extends ServerEventName>(client: SocketClient, name: Name, handlers: { current: SocketHandlers }): () => void {
  return client.on(name, (data) => handlers.current[name]?.(data));
}

/**
 * Joins the shared realtime connection while the calling feature is mounted
 * (Messages, Notifications), and leaves it on unmount. In sample mode there is
 * no ticket, so no socket opens and `state` becomes "unavailable".
 */
export function useSocket(handlers: SocketHandlers, enabled = true) {
  const [state, setState] = useState<ConnectionState>("idle");
  const handlersRef = useRef(handlers);
  const clientRef = useRef<SocketClient | null>(null);

  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return;
    const client = acquireSocket(getRealtimeTicketAction);
    clientRef.current = client;
    const offState = client.onState(setState);
    const offEvents = SERVER_EVENT_NAMES.map((name) => bind(client, name, handlersRef));
    return () => {
      offState();
      for (const off of offEvents) off();
      clientRef.current = null;
      releaseSocket();
    };
  }, [enabled]);

  const emit = useCallback(
    <Name extends ClientEventName>(event: Name, data: ClientEvents[Name]): boolean => clientRef.current?.emit(event, data) ?? false,
    [],
  );

  return { state: enabled ? state : "idle", live: enabled && state === "open", emit };
}
