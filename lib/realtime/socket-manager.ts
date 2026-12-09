import { SocketClient } from "./socket-client";
import type { RealtimeTicket } from "./socket-types";

/**
 * One shared connection per tab. Features acquire it while they are mounted
 * and release it on unmount; the socket closes when the last one leaves, so
 * pages without a real-time feature never hold a connection.
 */
let client: SocketClient | null = null;
let holders = 0;

export function acquireSocket(getTicket: () => Promise<RealtimeTicket | null>): SocketClient {
  if (!client) {
    client = new SocketClient(getTicket);
    client.connect();
  }
  holders += 1;
  return client;
}

export function releaseSocket(): void {
  holders = Math.max(0, holders - 1);
  if (holders === 0 && client) {
    client.close();
    client = null;
  }
}
