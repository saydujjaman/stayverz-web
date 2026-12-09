import type { AssistantSuggestion } from "./assistant";
import type { ViewLink, ViewRow, ViewStat } from "./view";

export type TodaySection =
  | { kind: "rows"; title: string; action: ViewLink | null; rows: ViewRow[] }
  | { kind: "stats"; title: string | null; stats: ViewStat[] };

/** Handoff 02.1 Today and 02.2 Nothing today. */
export interface TodayView {
  title: string;
  summary: string;
  assistant: AssistantSuggestion | null;
  sections: TodaySection[];
}
