"use client";

import { useCallback, useEffect, useState } from "react";
import { sendMessageAction } from "@/features/messages/actions";
import type { ActionResult } from "@/lib/api/types";
import { useT } from "@/lib/i18n/client";
import type { ChatMessage } from "@/types/messages";
import { useAction } from "./use-action";
import { useSocket } from "./use-socket";

/**
 * One conversation: messages from the server render, new messages over the
 * realtime connection when it is live, and sending over REST.
 */
export function useMessages(threadId: string | null, initialMessages: ChatMessage[]) {
  const t = useT();
  const [messages, setMessages] = useState(initialMessages);
  const [guestTyping, setGuestTyping] = useState(false);
  const { run, pending, error } = useAction(sendMessageAction);

  const { live, emit } = useSocket(
    {
      "message:new": ({ threadId: id, message }) => {
        if (id !== threadId) return;
        setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]));
        setGuestTyping(false);
      },
      "typing:start": ({ threadId: id, from }) => setGuestTyping(id === threadId && from === "guest"),
      "typing:stop": ({ threadId: id }) => {
        if (id === threadId) setGuestTyping(false);
      },
    },
    threadId !== null,
  );

  useEffect(() => {
    if (!live || !threadId) return;
    emit("thread:join", { threadId });
    return () => {
      emit("thread:leave", { threadId });
    };
  }, [live, threadId, emit]);

  const send = useCallback(
    async (text: string): Promise<ActionResult<ChatMessage>> => {
      if (!threadId) return { ok: false, message: t("messages.chooseConversation") };
      const result = await run(threadId, text);
      if (result.ok) setMessages((current) => [...current.filter((item) => item.from !== "assistant-draft"), result.data]);
      return result;
    },
    [run, threadId, t],
  );

  return { messages, send, pending, error, live, guestTyping };
}
