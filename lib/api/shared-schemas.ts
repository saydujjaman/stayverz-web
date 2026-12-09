import type { ChatMessage } from "@/types/messages";
import type { HostNotification } from "@/types/notification";
import { boolean, isoDate, literal, nullable, object, string, type Validator } from "./schema";

/** Validators used by both the REST client (server) and the realtime client (browser). */

export const chatMessageSchema: Validator<ChatMessage> = object({
  id: string,
  from: literal("guest", "host", "assistant-draft"),
  text: string,
});

export const notificationSchema: Validator<HostNotification> = object({
  id: string,
  kind: literal("booking_request", "booking_confirmed", "payout", "review", "listing"),
  title: string,
  body: string,
  date: isoDate,
  read: boolean,
  href: nullable(string),
});
