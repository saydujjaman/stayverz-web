/**
 * Screen-level view models. The backend composes these for each host screen so
 * the frontend renders them without re-deriving business rules.
 */
export type RowIcon =
  | "guests"
  | "key"
  | "chat"
  | "calendar"
  | "star"
  | "tag"
  | "home"
  | "bolt"
  | "photos"
  | "wallet"
  | "clock"
  | "globe"
  | "shield"
  | "eye"
  | "bed"
  | "bell"
  | "lock"
  | "receipt"
  | "upload"
  | "warning"
  | "close"
  | "chart"
  | "file";

export type ViewTone = "primary" | "teal" | "neutral" | "success" | "warning" | "danger";

export interface ViewTag {
  label: string;
  tone: ViewTone;
}

export interface ViewLink {
  label: string;
  href: string;
}

export interface ViewRow {
  id: string;
  icon: RowIcon | null;
  title: string;
  subtitle: string | null;
  href: string | null;
  action: ViewLink | null;
  tag: ViewTag | null;
}

export interface ViewStat {
  label: string;
  value: string;
  note: string | null;
}
