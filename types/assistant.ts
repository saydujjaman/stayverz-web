export type AssistantActionKind = "link" | "dismiss";

export interface AssistantSuggestionAction {
  label: string;
  kind: AssistantActionKind;
  href: string | null;
}

export interface AssistantSuggestion {
  id: string;
  title: string;
  body: string;
  actions: AssistantSuggestionAction[];
}

export interface AssistantReply {
  id: string;
  text: string;
}
