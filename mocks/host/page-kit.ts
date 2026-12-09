import "server-only";

import type { AssistantSuggestion } from "@/types/assistant";
import type {
  BlockRow,
  ChoiceItem,
  ConfirmDialog,
  FieldItem,
  FormButton,
  MoneyLine,
  OptionItem,
  PageBlock,
  RowTrailing,
} from "@/types/page";
import type { RowIcon, ViewLink, ViewStat, ViewTag, ViewTone } from "@/types/view";

/** Small builders that keep the sample screens readable. */

export const link = (label: string, href: string): ViewLink => ({ label, href });
export const tag = (label: string, tone: ViewTone): ViewTag => ({ label, tone });
export const stat = (label: string, value: string, note: string | null = null): ViewStat => ({ label, value, note });

export const go = (label: string, href: string, tone: "primary" | "danger" = "primary"): RowTrailing => ({
  kind: "link",
  link: link(label, href),
  tone,
});
export const tagged = (label: string, tone: ViewTone): RowTrailing => ({ kind: "tag", tag: tag(label, tone) });
export const amount = (value: number, tone: "default" | "danger" | "success" = "default"): RowTrailing => ({
  kind: "amount",
  amount: value,
  tone,
});
export const toggle = (name: string, value: boolean, formId: string | null = null): RowTrailing => ({
  kind: "toggle",
  name,
  value,
  formId,
});
export const chevron: RowTrailing = { kind: "chevron" };
export const none: RowTrailing = { kind: "none" };

interface RowExtras {
  href?: string;
  titleTone?: "default" | "danger";
  avatar?: { src: string | null; initials: string };
  thumbnail?: { src: string | null; alt: string };
}

export function row(
  id: string,
  icon: RowIcon | null,
  title: string,
  subtitle: string | null,
  trailing: RowTrailing,
  extras: RowExtras = {},
): BlockRow {
  return {
    id,
    icon,
    avatar: extras.avatar ?? null,
    thumbnail: extras.thumbnail ?? null,
    title,
    titleTone: extras.titleTone ?? "default",
    subtitle,
    href: extras.href ?? null,
    trailing,
  };
}

interface Heading {
  title?: string;
  description?: string;
  action?: ViewLink;
}

const heading = ({ title, description, action }: Heading) => ({
  title: title ?? null,
  description: description ?? null,
  action: action ?? null,
});

export const rows = (items: BlockRow[], options: Heading = {}): PageBlock => ({ kind: "rows", rows: items, ...heading(options) });
export const stats = (items: ViewStat[], options: Heading = {}): PageBlock => ({ kind: "stats", stats: items, ...heading(options) });
export const money = (lines: MoneyLine[], options: Heading = {}): PageBlock => ({ kind: "money", lines, ...heading(options) });
export const line = (label: string, value: number, tone: MoneyLine["tone"] = "default", strong = false): MoneyLine => ({
  label,
  amount: value,
  tone,
  strong,
});

export const options = (
  name: string,
  value: string,
  items: OptionItem[],
  settings: Heading & { columns?: 2 | 3 } = {},
): PageBlock => ({ kind: "options", name, value, columns: settings.columns ?? 2, options: items, ...heading(settings) });
export const option = (value: string, title: string, description: string | null = null): OptionItem => ({ value, title, description });

export const fields = (items: FieldItem[], options: Heading = {}): PageBlock => ({ kind: "fields", fields: items, ...heading(options) });
export function field(name: string, label: string, value: string, extras: Partial<Omit<FieldItem, "name" | "label" | "value">> = {}): FieldItem {
  return {
    name,
    label,
    value,
    placeholder: extras.placeholder ?? null,
    multiline: extras.multiline ?? false,
    span: extras.span ?? 1,
    readOnly: extras.readOnly ?? false,
  };
}

export const chips = (name: string, items: ChoiceItem[], selected: string[], options: Heading = {}): PageBlock => ({
  kind: "chips",
  name,
  options: items,
  selected,
  ...heading(options),
});
export const choice = (value: string, label: string): ChoiceItem => ({ value, label });

export const banner = (
  text: string,
  tone: "info" | "warning" | "error" | "success" = "info",
  icon: "lock" | "warning" | null = tone === "info" ? "lock" : "warning",
): PageBlock => ({ kind: "banner", tone, icon, text, ...heading({}) });

export const quote = (text: string, meta: string, options: Heading = {}): PageBlock => ({ kind: "quote", text, meta, ...heading(options) });
export const linkbar = (text: string, target: ViewLink): PageBlock => ({ kind: "linkbar", text, link: target, ...heading({}) });
export const segments = (items: { label: string; href: string }[], activeHref: string): PageBlock => ({
  kind: "segments",
  items: items.map((item) => ({ ...item, active: item.href === activeHref })),
});

export const submit = (label: string, intent = "submit", style: FormButton["style"] = "primary"): FormButton => ({
  label,
  kind: "submit",
  href: null,
  intent,
  style,
});
export const back = (label: string, href: string, style: FormButton["style"] = "text"): FormButton => ({
  label,
  kind: "link",
  href,
  intent: null,
  style,
});

export function dialog(settings: Omit<ConfirmDialog, "field" | "cancelLabel"> & Partial<Pick<ConfirmDialog, "field" | "cancelLabel">>): ConfirmDialog {
  return { field: null, cancelLabel: "Cancel", ...settings };
}

export function suggestion(
  id: string,
  title: string,
  body: string,
  actions: { label: string; href?: string }[] = [],
): AssistantSuggestion {
  return {
    id,
    title,
    body,
    actions: actions.map((action) => ({
      label: action.label,
      kind: action.href ? "link" : "dismiss",
      href: action.href ?? null,
    })),
  };
}
