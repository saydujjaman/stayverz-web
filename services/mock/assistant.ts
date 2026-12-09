import "server-only";

import type { AssistantReply, AssistantSuggestion } from "@/types/assistant";
import type { AssistantService } from "../contracts";

const SUGGESTIONS: AssistantSuggestion[] = [
  {
    id: "sug_reply_farhana",
    title: "Reply to Farhana for you?",
    body: "She asked if there is parking. Your listing says 1 car space in the basement. I can send that.",
    actions: [
      { label: "Send reply", kind: "link", href: "/host/messages" },
      { label: "Edit first", kind: "link", href: "/host/messages" },
    ],
  },
  {
    id: "sug_weekend_price",
    title: "December weekends are filling up",
    body: "Similar flats in Kolatoli charge BDT 8,000 on Thursday and Friday nights. Yours is BDT 7,500.",
    actions: [
      { label: "Raise to 8,000", kind: "link", href: "/host/listings/lst_sea_view/pricing" },
      { label: "Keep mine", kind: "dismiss", href: null },
    ],
  },
];

let replyCount = 0;

/** Sample Assistant: fixed suggestions and a canned reply. The real Assistant runs on the backend. */
export const mockAssistantService: AssistantService = {
  async suggestions(): Promise<AssistantSuggestion[]> {
    return structuredClone(SUGGESTIONS);
  },

  async ask(message: string): Promise<AssistantReply> {
    replyCount += 1;
    const topic = message.trim().slice(0, 80);
    return {
      id: `rep_${replyCount}`,
      text: `This is a sample reply while the Assistant service is being connected. You asked: “${topic}”.`,
    };
  },
};
