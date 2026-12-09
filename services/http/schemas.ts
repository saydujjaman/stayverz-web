import "server-only";

import { chatMessageSchema, notificationSchema } from "@/lib/api/shared-schemas";

import {
  arrayOf,
  isoDate,
  isoMonth,
  literal,
  nullable,
  number,
  object,
  string,
  union,
  type Validator,
} from "@/lib/api/schema";
import type { AssistantReply, AssistantSuggestion } from "@/types/assistant";
import { ROLES, type SessionUser } from "@/types/auth";
import type { CalendarMonthView } from "@/types/calendar";
import type { InboxView } from "@/types/messages";
import type { TodaySection, TodayView } from "@/types/dashboard";
import type { ViewRow, ViewStat } from "@/types/view";

function assistantSuggestionSchemaRef(): Validator<AssistantSuggestion> {
  return object({
    id: string,
    title: string,
    body: string,
    actions: arrayOf(object({ label: string, kind: literal("link", "dismiss"), href: nullable(string) })),
  });
}

export const sessionUserSchema: Validator<SessionUser> = object({
  id: string,
  name: string,
  email: string,
  phone: nullable(string),
  avatarUrl: nullable(string),
  role: literal(...ROLES),
});

export const signInSchema: Validator<{ token: string; user: SessionUser }> = object({
  token: string,
  user: sessionUserSchema,
});

const viewTagSchema = object({ label: string, tone: literal("primary", "teal", "neutral", "success", "warning", "danger") });
const viewLinkSchema = object({ label: string, href: string });

export const viewRowSchema: Validator<ViewRow> = object({
  id: string,
  icon: nullable(
    literal(
      "guests", "key", "chat", "calendar", "star", "tag", "home", "bolt", "photos", "wallet", "clock", "globe",
      "shield", "eye", "bed", "bell", "lock", "receipt", "upload", "warning", "close", "chart", "file",
    ),
  ),
  title: string,
  subtitle: nullable(string),
  href: nullable(string),
  action: nullable(viewLinkSchema),
  tag: nullable(viewTagSchema),
});

export const viewStatSchema: Validator<ViewStat> = object({ label: string, value: string, note: nullable(string) });

export const calendarMonthSchema: Validator<CalendarMonthView> = object({
  listingId: string,
  listingShortTitle: string,
  month: isoMonth,
  today: isoDate,
  assistant: nullable(assistantSuggestionSchemaRef()),
  cells: arrayOf(
    object({
      date: isoDate,
      state: literal("past", "open", "booked", "blocked", "imported"),
      label: nullable(string),
      price: nullable(number),
      reservationHref: nullable(string),
    }),
  ),
  sync: nullable(object({ text: string, link: viewLinkSchema })),
});

const todaySectionSchema: Validator<TodaySection> = union(
  object({ kind: literal("rows"), title: string, action: nullable(viewLinkSchema), rows: arrayOf(viewRowSchema) }),
  object({ kind: literal("stats"), title: nullable(string), stats: arrayOf(viewStatSchema) }),
);

export const todayViewSchema: Validator<TodayView> = object({
  title: string,
  summary: string,
  assistant: nullable(assistantSuggestionSchemaRef()),
  sections: arrayOf(todaySectionSchema),
});


export const assistantSuggestionSchema: Validator<AssistantSuggestion> = assistantSuggestionSchemaRef();

export const assistantReplySchema: Validator<AssistantReply> = object({ id: string, text: string });


export const inboxViewSchema: Validator<InboxView> = object({
  assistant: nullable(assistantSuggestionSchemaRef()),
  autoReply: object({ text: string, link: object({ label: string, href: string }) }),
  threads: arrayOf(object({ id: string, name: string, avatar: nullable(string), preview: string, time: string })),
  thread: nullable(
    object({
      id: string,
      name: string,
      subtitle: string,
      priceLink: nullable(object({ label: string, href: string })),
      messages: arrayOf(chatMessageSchema),
    }),
  ),
});

export { chatMessageSchema, notificationSchema };
