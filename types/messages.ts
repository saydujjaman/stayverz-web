import type { AssistantSuggestion } from "./assistant";
import type { ViewLink } from "./view";

export interface ThreadSummary {
  id: string;
  name: string;
  avatar: string | null;
  preview: string;
  time: string;
}

export interface ChatMessage {
  id: string;
  from: "guest" | "host" | "assistant-draft";
  text: string;
}

export interface ChatThread {
  id: string;
  name: string;
  subtitle: string;
  priceLink: ViewLink | null;
  messages: ChatMessage[];
}

/** Handoff 06.1: inbox and one chat. */
export interface InboxView {
  assistant: AssistantSuggestion | null;
  autoReply: { text: string; link: ViewLink };
  threads: ThreadSummary[];
  thread: ChatThread | null;
}
