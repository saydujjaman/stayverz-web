import { encodeFrame, isPayload, readEnvelope } from "./socket-events";
import type { ClientEventName, ClientEvents, ConnectionState, RealtimeTicket, ServerEventName, ServerEvents } from "./socket-types";

const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 30_000;
/** Close code the gateway uses for a missing, expired or invalid ticket. */
const AUTH_CLOSE_CODE = 4401;
const MAX_AUTH_FAILURES = 3;

type Listener = (data: unknown) => void;

/**
 * One authenticated WebSocket on the native browser API. Each (re)connect asks
 * for a fresh single-use ticket over REST, reconnects with exponential backoff
 * and jitter, waits while the browser is offline, and stops for good when
 * real-time is not available (no ticket) or authentication keeps failing.
 */
export class SocketClient {
  private socket: WebSocket | null = null;
  private state: ConnectionState = "idle";
  private attempt = 0;
  private authFailures = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;
  private readonly listeners = new Map<ServerEventName, Set<Listener>>();
  private readonly stateListeners = new Set<(state: ConnectionState) => void>();

  constructor(private readonly getTicket: () => Promise<RealtimeTicket | null>) {}

  connect(): void {
    this.stopped = false;
    window.addEventListener("online", this.handleOnline);
    window.addEventListener("offline", this.handleOffline);
    void this.open();
  }

  close(): void {
    this.stopped = true;
    window.removeEventListener("online", this.handleOnline);
    window.removeEventListener("offline", this.handleOffline);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.socket?.close(1000, "client closed");
    this.socket = null;
    this.listeners.clear();
    this.setState("closed");
    this.stateListeners.clear();
  }

  /** Subscribes to a server event; payloads that do not match the contract are dropped. */
  on<Name extends ServerEventName>(event: Name, handler: (data: ServerEvents[Name]) => void): () => void {
    const listener: Listener = (data) => {
      if (isPayload(event, data)) handler(data);
    };
    const set = this.listeners.get(event) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(event, set);
    return () => {
      set.delete(listener);
    };
  }

  onState(handler: (state: ConnectionState) => void): () => void {
    this.stateListeners.add(handler);
    return () => {
      this.stateListeners.delete(handler);
    };
  }

  /** Sends an event when connected; returns false when it could not be sent (callers fall back to REST). */
  emit<Name extends ClientEventName>(event: Name, data: ClientEvents[Name]): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(encodeFrame(event, data));
    return true;
  }

  private async open(): Promise<void> {
    if (this.stopped) return;
    if (!navigator.onLine) {
      this.setState("offline");
      return;
    }
    this.setState(this.attempt === 0 ? "connecting" : "reconnecting");

    let ticket: RealtimeTicket | null;
    try {
      ticket = await this.getTicket();
    } catch {
      this.scheduleRetry();
      return;
    }
    if (this.stopped) return;
    if (!ticket) {
      this.setState("unavailable");
      return;
    }

    const url = new URL(ticket.url);
    url.searchParams.set("ticket", ticket.ticket);
    const socket = new WebSocket(url);
    this.socket = socket;

    socket.addEventListener("open", () => {
      this.attempt = 0;
      this.authFailures = 0;
      this.setState("open");
    });
    socket.addEventListener("message", (message) => {
      const envelope = readEnvelope(message.data);
      if (!envelope) return;
      for (const listener of this.listeners.get(envelope.event) ?? []) listener(envelope.data);
    });
    socket.addEventListener("close", (event) => {
      if (this.socket !== socket) return;
      this.socket = null;
      if (this.stopped) return;
      if (event.code === AUTH_CLOSE_CODE) {
        this.authFailures += 1;
        if (this.authFailures >= MAX_AUTH_FAILURES) {
          this.setState("unavailable");
          return;
        }
      }
      this.scheduleRetry();
    });
  }

  private scheduleRetry(): void {
    if (this.stopped) return;
    this.attempt += 1;
    const delay = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** (this.attempt - 1));
    const jitter = Math.random() * delay * 0.3;
    this.setState(navigator.onLine ? "reconnecting" : "offline");
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.open();
    }, delay + jitter);
  }

  private readonly handleOnline = () => {
    if (this.stopped || this.socket) return;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.attempt = 0;
    void this.open();
  };

  private readonly handleOffline = () => {
    if (!this.stopped) this.setState("offline");
  };

  private setState(state: ConnectionState): void {
    if (this.state === state) return;
    this.state = state;
    for (const listener of this.stateListeners) listener(state);
  }
}
