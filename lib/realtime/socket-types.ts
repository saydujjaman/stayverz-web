import type { ChatMessage } from "@/types/messages";
import type { ConversationStatus, ModerationFlag } from "@/types/admin";
import type { HostNotification } from "@/types/notification";

/** Returned by `POST /realtime/ticket`: where to connect and a single-use ticket. */
export interface RealtimeTicket {
  /** wss:// URL of the realtime gateway. */
  url: string;
  ticket: string;
  /** ISO 8601; the ticket must be used before this. */
  expiresAt: string;
}

/** Events the server sends. */
export interface ServerEvents {
  "message:new": { threadId: string; message: ChatMessage };
  "message:read": { threadId: string; messageId: string; readAt: string };
  "typing:start": { threadId: string; from: "guest" | "host" };
  "typing:stop": { threadId: string; from: "guest" | "host" };
  "notification:new": { notification: HostNotification };
  /** Admin console only: a conversation was flagged by the backend's policy checks or a report. */
  "moderation:flagged": { conversationId: string; flags: ModerationFlag[] };
  /** Admin console only: a conversation's status or last message changed. */
  "conversation:updated": { conversationId: string; status: ConversationStatus; lastMessageAt: string };
}

/** Events the client sends. */
export interface ClientEvents {
  "thread:join": { threadId: string };
  "thread:leave": { threadId: string };
  "typing:start": { threadId: string };
  "typing:stop": { threadId: string };
  "message:read": { threadId: string; messageId: string };
}

export type ServerEventName = keyof ServerEvents;
export type ClientEventName = keyof ClientEvents;

/** Every frame is JSON: `{ "event": <name>, "data": <payload> }`. */
export interface SocketFrame<Name extends string, Data> {
  event: Name;
  data: Data;
}

export type ConnectionState = "idle" | "connecting" | "open" | "reconnecting" | "offline" | "closed" | "unavailable";
