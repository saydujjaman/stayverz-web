import "server-only";

import { cache } from "react";
import { hostServices } from "@/services";
import type { ChatMessage, InboxView } from "@/types/messages";

/** GET /host/messages?thread */
export const getMessages = cache((threadId: string | null): Promise<InboxView> => hostServices().messages.inbox(threadId));

/** POST /host/messages/:threadId */
export function sendMessage(threadId: string, text: string): Promise<ChatMessage> {
  return hostServices().messages.send(threadId, text);
}
