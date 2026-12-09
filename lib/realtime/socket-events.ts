import { chatMessageSchema, notificationSchema } from "@/lib/api/shared-schemas";
import { arrayOf, literal, object, string, type Validator } from "@/lib/api/schema";
import type { ClientEventName, ClientEvents, ServerEventName, ServerEvents } from "./socket-types";

const party = literal("guest", "host");

/** Payload validators for every server event; unknown events and bad payloads are dropped. */
const SERVER_EVENT_SCHEMAS: { [Name in ServerEventName]: Validator<ServerEvents[Name]> } = {
  "message:new": object({ threadId: string, message: chatMessageSchema }),
  "message:read": object({ threadId: string, messageId: string, readAt: string }),
  "typing:start": object({ threadId: string, from: party }),
  "typing:stop": object({ threadId: string, from: party }),
  "notification:new": object({ notification: notificationSchema }),
  "moderation:flagged": object({ conversationId: string, flags: arrayOf(literal("contact_info", "off_platform_payment", "abusive_language", "reported")) }),
  "conversation:updated": object({ conversationId: string, status: literal("active", "flagged", "archived"), lastMessageAt: string }),
};

export const SERVER_EVENT_NAMES = Object.keys(SERVER_EVENT_SCHEMAS).filter(isServerEventName);

export function isServerEventName(value: unknown): value is ServerEventName {
  return typeof value === "string" && Object.hasOwn(SERVER_EVENT_SCHEMAS, value);
}

/** True when `data` is a well-formed payload for `event`. */
export function isPayload<Name extends ServerEventName>(event: Name, data: unknown): data is ServerEvents[Name] {
  const validate: Validator<ServerEvents[Name]> = SERVER_EVENT_SCHEMAS[event];
  return validate(data);
}

/** Reads the `{ "event", "data" }` envelope of a text frame; the payload is checked when dispatched. */
export function readEnvelope(raw: unknown): { event: ServerEventName; data: unknown } | null {
  if (typeof raw !== "string") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || !("event" in parsed) || !("data" in parsed)) return null;
  return isServerEventName(parsed.event) ? { event: parsed.event, data: parsed.data } : null;
}

export function encodeFrame<Name extends ClientEventName>(event: Name, data: ClientEvents[Name]): string {
  return JSON.stringify({ event, data });
}
