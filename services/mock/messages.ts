import "server-only";

import { ApiError } from "@/lib/api/errors";
import { samplePhoto } from "@/mocks/host/photos";
import type { ChatMessage, ChatThread, InboxView, ThreadSummary } from "@/types/messages";
import type { MessageService } from "../contracts";

const threads: ThreadSummary[] = [
  { id: "thr_farhana", name: "Farhana", avatar: null, preview: "Is there parking for one car?", time: "2 h" },
  { id: "thr_imran", name: "Imran", avatar: samplePhoto("people/cohost-1.png"), preview: "Booking request · 2–16 Jan", time: "5 h" },
  { id: "thr_sadia", name: "Sadia", avatar: null, preview: "Thank you! See you at 1 pm.", time: "Yesterday" },
  { id: "thr_support", name: "Stayverz support", avatar: null, preview: "Your payout of BDT 12,610 is on its way.", time: "Mon" },
];

const chats = new Map<string, ChatThread>([
  [
    "thr_farhana",
    {
      id: "thr_farhana",
      name: "Farhana Kabir",
      subtitle: "Hill house · asking about 6–11 Jan · 6 guests",
      priceLink: { label: "Send a price", href: "/host/messages/quote" },
      messages: [
        { id: "m1", from: "guest", text: "Assalamu alaikum! We are coming by car. Is there parking for one car?" },
        { id: "m2", from: "assistant-draft", text: "Walaikum assalam Farhana! Yes, there is 1 free car space in the basement. The guard will show you where." },
      ],
    },
  ],
  [
    "thr_imran",
    {
      id: "thr_imran",
      name: "Imran Kabir",
      subtitle: "Sea-view flat · booking request 2–16 Jan · 2 guests",
      priceLink: null,
      messages: [{ id: "m1", from: "guest", text: "Assalamu alaikum. I am coming with my wife for 2 weeks of office work in Cox's Bazar. Is the Wi-Fi good for video calls?" }],
    },
  ],
  [
    "thr_sadia",
    {
      id: "thr_sadia",
      name: "Sadia Rahman",
      subtitle: "Sea-view flat · 18–20 Dec · 2 guests",
      priceLink: null,
      messages: [
        { id: "m1", from: "host", text: "Karim bhai will meet you at the gate at 1 pm." },
        { id: "m2", from: "guest", text: "Thank you! See you at 1 pm." },
      ],
    },
  ],
  [
    "thr_support",
    {
      id: "thr_support",
      name: "Stayverz support",
      subtitle: "Payouts and account help",
      priceLink: null,
      messages: [{ id: "m1", from: "guest", text: "Your payout of BDT 12,610 is on its way." }],
    },
  ],
]);

let sent = 0;

/** Sample inbox (handoff 06.1). */
export const mockMessageService: MessageService = {
  async inbox(threadId): Promise<InboxView> {
    const activeId = threadId && chats.has(threadId) ? threadId : (threads[0]?.id ?? null);
    return structuredClone({
      assistant: {
        id: "msg_draft_farhana",
        title: "I drafted a reply to Farhana",
        body: "It uses your listing details. Check it, then press Send. I never send without you.",
        actions: [
          { label: "Use draft", kind: "link", href: "/host/messages?thread=thr_farhana&draft=1" },
          { label: "Write my own", kind: "dismiss", href: null },
        ],
      },
      autoReply: {
        text: "Assistant auto-reply is on · answered 38 messages this week",
        link: { label: "Auto-reply settings", href: "/host/messages/auto-reply" },
      },
      threads,
      thread: activeId ? (chats.get(activeId) ?? null) : null,
    });
  },

  async send(threadId, text): Promise<ChatMessage> {
    const chat = chats.get(threadId);
    if (!chat) throw new ApiError("not_found", "This conversation no longer exists.", 404);
    sent += 1;
    const message: ChatMessage = { id: `sent_${sent}`, from: "host", text };
    chat.messages = [...chat.messages.filter((item) => item.from !== "assistant-draft"), message];
    const summary = threads.find((item) => item.id === threadId);
    if (summary) {
      summary.preview = text;
      summary.time = "Now";
    }
    return structuredClone(message);
  },
};
