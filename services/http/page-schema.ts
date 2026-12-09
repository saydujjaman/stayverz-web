import "server-only";

import { arrayOf, boolean, literal, nullable, number, object, string, union, type Validator } from "@/lib/api/schema";
import type { BlockRow, ConfirmDialog, FormOutcome, PageBlock, PageView, RowTrailing } from "@/types/page";
import { assistantSuggestionSchema, viewStatSchema } from "./schemas";

const tone = literal("primary", "teal", "neutral", "success", "warning", "danger");
const link = object({ label: string, href: string });
const tag = object({ label: string, tone });
const icon = literal(
  "guests", "key", "chat", "calendar", "star", "tag", "home", "bolt", "photos", "wallet", "clock", "globe",
  "shield", "eye", "bed", "bell", "lock", "receipt", "upload", "warning", "close", "chart", "file",
);

const dialogSchema: Validator<ConfirmDialog> = object({
  title: string,
  body: string,
  confirmLabel: string,
  cancelLabel: string,
  tone: literal("primary", "danger"),
  field: nullable(object({ name: string, label: string, placeholder: string })),
  formId: string,
  intent: string,
});

const trailingSchemas: Validator<RowTrailing>[] = [
  object({ kind: literal("link"), link, tone: literal("primary", "danger") }),
  object({ kind: literal("links"), links: arrayOf(link) }),
  object({ kind: literal("tag"), tag }),
  object({ kind: literal("tag-link"), tag, link }),
  object({ kind: literal("amount"), amount: number, tone: literal("default", "danger", "success") }),
  object({ kind: literal("text"), text: string }),
  object({ kind: literal("chevron") }),
  object({ kind: literal("toggle"), name: string, value: boolean, formId: nullable(string) }),
  object({ kind: literal("dialog"), label: string, tone: literal("primary", "danger"), dialog: dialogSchema }),
  object({ kind: literal("none") }),
];

const trailingSchema: Validator<RowTrailing> = trailingSchemas.reduce((combined, next) => union(combined, next));

const rowSchema: Validator<BlockRow> = object({
  id: string,
  icon: nullable(icon),
  avatar: nullable(object({ src: nullable(string), initials: string })),
  thumbnail: nullable(object({ src: nullable(string), alt: string })),
  title: string,
  titleTone: literal("default", "danger"),
  subtitle: nullable(string),
  href: nullable(string),
  trailing: trailingSchema,
});

const heading = { title: nullable(string), description: nullable(string), action: nullable(link) };

const blockSchemas: Validator<PageBlock>[] = [
  object({ kind: literal("segments"), items: arrayOf(object({ label: string, href: string, active: boolean })) }),
  object({ kind: literal("stats"), stats: arrayOf(viewStatSchema), ...heading }),
  object({ kind: literal("rows"), rows: arrayOf(rowSchema), ...heading }),
  object({
    kind: literal("money"),
    lines: arrayOf(object({ label: string, amount: number, tone: literal("default", "danger", "success"), strong: boolean })),
    ...heading,
  }),
  object({
    kind: literal("options"),
    name: string,
    columns: (value: unknown): value is 2 | 3 => value === 2 || value === 3,
    value: string,
    options: arrayOf(object({ value: string, title: string, description: nullable(string) })),
    ...heading,
  }),
  object({
    kind: literal("fields"),
    fields: arrayOf(
      object({
        name: string,
        label: string,
        value: string,
        placeholder: nullable(string),
        multiline: boolean,
        span: (value: unknown): value is 1 | 2 => value === 1 || value === 2,
        readOnly: boolean,
      }),
    ),
    ...heading,
  }),
  object({ kind: literal("chips"), name: string, options: arrayOf(object({ value: string, label: string })), selected: arrayOf(string), ...heading }),
  object({ kind: literal("banner"), tone: literal("info", "warning", "error", "success"), icon: nullable(literal("lock", "warning")), text: string, ...heading }),
  object({ kind: literal("quote"), text: string, meta: string, ...heading }),
  object({ kind: literal("linkbar"), text: string, link, ...heading }),
  object({
    kind: literal("ratings"),
    items: arrayOf(object({ name: string, label: string, value: number })),
    answer: nullable(object({ label: string, tag })),
    ...heading,
  }),
  object({
    kind: literal("photos"),
    items: arrayOf(object({ id: string, label: string, src: nullable(string), flag: nullable(tag) })),
    addLabel: nullable(string),
    ...heading,
  }),
  object({
    kind: literal("matrix"),
    columns: arrayOf(string),
    rows: arrayOf(object({ name: string, icon, title: string, subtitle: string, values: arrayOf(boolean) })),
    ...heading,
  }),
  object({ kind: literal("profile"), name: string, subtitle: string, photo: nullable(string), tags: arrayOf(object({ label: string, tone })), ...heading }),
  object({
    kind: literal("review"),
    review: object({ id: string, author: string, stars: number, text: string, meta: string }),
    ...heading,
  }),
  object({ kind: literal("actions"), ...heading }),
];

const blockSchema: Validator<PageBlock> = blockSchemas.reduce((combined, next) => union(combined, next));

export const pageViewSchema: Validator<PageView> = object({
  back: nullable(link),
  eyebrow: nullable(object({ text: string, tone: literal("primary", "danger") })),
  title: string,
  subtitle: nullable(string),
  headerAction: nullable(object({ label: string, href: string })),
  assistant: nullable(assistantSuggestionSchema),
  blocks: arrayOf(blockSchema),
  form: nullable(
    object({
      id: string,
      buttons: arrayOf(
        object({
          label: string,
          kind: literal("link", "submit"),
          href: nullable(string),
          intent: nullable(string),
          style: literal("text", "outline", "danger-outline", "primary"),
        }),
      ),
    }),
  ),
});

export const formOutcomeSchema: Validator<FormOutcome> = object({ message: string, redirectTo: nullable(string) });
