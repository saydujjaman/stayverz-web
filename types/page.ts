import type { AssistantSuggestion } from "./assistant";
import type { RowIcon, ViewLink, ViewStat, ViewTag, ViewTone } from "./view";

/**
 * Screen description returned by the backend for host pages that follow the
 * handoff's shared pattern: header, Assistant card, then a stack of blocks and an
 * optional form. Special screens (Today, Calendar, Messages) have their own types.
 */

export interface ConfirmDialog {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  tone: "primary" | "danger";
  /** Optional single text field shown in the dialog, e.g. a pasted iCal link. */
  field: { name: string; label: string; placeholder: string } | null;
  /** Form id and intent sent when the dialog is confirmed. */
  formId: string;
  intent: string;
}

export type RowTrailing =
  | { kind: "link"; link: ViewLink; tone: "primary" | "danger" }
  | { kind: "links"; links: ViewLink[] }
  | { kind: "tag"; tag: ViewTag }
  | { kind: "tag-link"; tag: ViewTag; link: ViewLink }
  | { kind: "amount"; amount: number; tone: "default" | "danger" | "success" }
  | { kind: "text"; text: string }
  | { kind: "chevron" }
  | { kind: "toggle"; name: string; value: boolean; formId: string | null }
  | { kind: "dialog"; label: string; tone: "primary" | "danger"; dialog: ConfirmDialog }
  | { kind: "none" };

export interface BlockRow {
  id: string;
  icon: RowIcon | null;
  avatar: { src: string | null; initials: string } | null;
  thumbnail: { src: string | null; alt: string } | null;
  title: string;
  titleTone: "default" | "danger";
  subtitle: string | null;
  href: string | null;
  trailing: RowTrailing;
}

export interface MoneyLine {
  label: string;
  amount: number;
  tone: "default" | "danger" | "success";
  strong: boolean;
}

export interface OptionItem {
  value: string;
  title: string;
  description: string | null;
}

export interface FieldItem {
  name: string;
  label: string;
  value: string;
  placeholder: string | null;
  multiline: boolean;
  /** 2 spans the full row on desktop; 1 is half width. */
  span: 1 | 2;
  readOnly: boolean;
}

export interface ChoiceItem {
  value: string;
  label: string;
}

export interface MatrixRow {
  name: string;
  icon: RowIcon;
  title: string;
  subtitle: string;
  values: boolean[];
}

export interface PhotoItem {
  id: string;
  label: string;
  src: string | null;
  flag: ViewTag | null;
}

export interface ReviewCard {
  id: string;
  author: string;
  stars: number;
  text: string;
  meta: string;
}

interface BlockHeading {
  title: string | null;
  description: string | null;
  action: ViewLink | null;
}

export type PageBlock =
  | { kind: "segments"; items: { label: string; href: string; active: boolean }[] }
  | ({ kind: "stats"; stats: ViewStat[] } & BlockHeading)
  | ({ kind: "rows"; rows: BlockRow[] } & BlockHeading)
  | ({ kind: "money"; lines: MoneyLine[] } & BlockHeading)
  | ({ kind: "options"; name: string; columns: 2 | 3; value: string; options: OptionItem[] } & BlockHeading)
  | ({ kind: "fields"; fields: FieldItem[] } & BlockHeading)
  | ({ kind: "chips"; name: string; options: ChoiceItem[]; selected: string[] } & BlockHeading)
  | ({ kind: "banner"; tone: "info" | "warning" | "error" | "success"; icon: "lock" | "warning" | null; text: string } & BlockHeading)
  | ({ kind: "quote"; text: string; meta: string } & BlockHeading)
  | ({ kind: "linkbar"; text: string; link: ViewLink } & BlockHeading)
  | ({ kind: "ratings"; items: { name: string; label: string; value: number }[]; answer: { label: string; tag: ViewTag } | null } & BlockHeading)
  | ({ kind: "photos"; items: PhotoItem[]; addLabel: string | null } & BlockHeading)
  | ({ kind: "matrix"; columns: string[]; rows: MatrixRow[] } & BlockHeading)
  | ({ kind: "profile"; name: string; subtitle: string; photo: string | null; tags: { label: string; tone: ViewTone }[] } & BlockHeading)
  | ({ kind: "review"; review: ReviewCard } & BlockHeading)
  | ({ kind: "actions" } & BlockHeading);

export interface FormButton {
  label: string;
  kind: "link" | "submit";
  href: string | null;
  intent: string | null;
  style: "text" | "outline" | "danger-outline" | "primary";
}

export interface FormSpec {
  id: string;
  buttons: FormButton[];
}

export interface HeaderAction {
  label: string;
  href: string;
}

export interface PageView {
  back: ViewLink | null;
  eyebrow: { text: string; tone: "primary" | "danger" } | null;
  title: string;
  subtitle: string | null;
  headerAction: HeaderAction | null;
  assistant: AssistantSuggestion | null;
  blocks: PageBlock[];
  form: FormSpec | null;
}

export interface FormSubmission {
  formId: string;
  intent: string;
  values: Record<string, string | string[]>;
}

export interface FormOutcome {
  message: string;
  redirectTo: string | null;
}
