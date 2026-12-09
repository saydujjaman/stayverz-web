import "server-only";

import { apiRequest } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { isApiError } from "@/lib/api/errors";
import { arrayOf, parse } from "@/lib/api/schema";
import type { HostCalendarQuery, HostMessagesQuery, LoginRequest } from "@/types/api";
import type { AuthService, HostServices } from "../contracts";
import { httpAiService } from "./ai";
import { httpOnboardingService } from "./onboarding";
import { httpRealtimeService } from "./realtime";
import { formOutcomeSchema, pageViewSchema } from "./page-schema";
import {
  assistantReplySchema,
  assistantSuggestionSchema,
  calendarMonthSchema,
  chatMessageSchema,
  inboxViewSchema,
  notificationSchema,
  sessionUserSchema,
  signInSchema,
  todayViewSchema,
} from "./schemas";

async function orNullWhenMissing<T>(request: () => Promise<T>): Promise<T | null> {
  try {
    return await request();
  } catch (error) {
    if (isApiError(error) && error.code === "not_found") return null;
    throw error;
  }
}

export const httpAuthService: AuthService = {
  async signIn(credentials) {
    const payload = await apiRequest(endpoints.auth.login, {
      method: "POST",
      body: credentials satisfies LoginRequest,
      authenticated: false,
    });
    return parse(signInSchema, payload);
  },

  async signOut() {
    await apiRequest(endpoints.auth.logout, { method: "POST" });
  },

  async currentUser() {
    try {
      return parse(sessionUserSchema, await apiRequest(endpoints.auth.me));
    } catch (error) {
      if (isApiError(error) && error.code === "unauthorized") return null;
      throw error;
    }
  },

  async refresh() {
    return parse(signInSchema, await apiRequest(endpoints.auth.refresh, { method: "POST" }));
  },
};

/** Section screens have their own endpoint; deeper screens are fetched by path. */
const SECTION_ENDPOINTS: Record<string, string> = {
  listings: endpoints.host.listings,
  reservations: endpoints.host.reservations,
  earnings: endpoints.host.earnings,
  account: endpoints.host.account,
};

export const httpHostServices: HostServices = {
  dashboard: {
    async getToday() {
      return parse(todayViewSchema, await apiRequest(endpoints.host.dashboard));
    },
  },

  calendar: {
    async getMonth(listingId, month) {
      return orNullWhenMissing(async () =>
        parse(calendarMonthSchema, await apiRequest(endpoints.host.calendar, { query: { listing: listingId ?? undefined, month: month ?? undefined } satisfies HostCalendarQuery })),
      );
    },
  },

  notifications: {
    async list() {
      return parse(arrayOf(notificationSchema), await apiRequest(endpoints.host.notifications));
    },
    async markAllRead() {
      await apiRequest(endpoints.host.notificationsRead, { method: "POST" });
    },
  },

  assistant: {
    async suggestions() {
      return parse(arrayOf(assistantSuggestionSchema), await apiRequest(endpoints.host.assistantSuggestions));
    },
    async ask(message) {
      const payload = await apiRequest(endpoints.host.assistantMessages, { method: "POST", body: { message } });
      return parse(assistantReplySchema, payload);
    },
  },

  pages: {
    async get(path, query) {
      const section = path.length === 1 ? SECTION_ENDPOINTS[path[0] ?? ""] : undefined;
      return orNullWhenMissing(async () =>
        parse(
          pageViewSchema,
          await apiRequest(section ?? endpoints.host.page, { query: section ? query : { ...query, path: path.join("/") } }),
        ),
      );
    },
    async submit({ formId, intent, values }) {
      const payload = await apiRequest(endpoints.host.form(formId), { method: "POST", body: { intent, values } });
      return parse(formOutcomeSchema, payload);
    },
  },

  messages: {
    async inbox(threadId) {
      return parse(inboxViewSchema, await apiRequest(endpoints.host.messages, { query: { thread: threadId ?? undefined } satisfies HostMessagesQuery }));
    },
    async send(threadId, text) {
      return parse(chatMessageSchema, await apiRequest(endpoints.host.thread(threadId), { method: "POST", body: { text } }));
    },
  },
  onboarding: httpOnboardingService,
  ai: httpAiService,
  realtime: httpRealtimeService,
};

export { httpSeoService } from "./seo";
