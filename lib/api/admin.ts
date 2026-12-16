import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { serverEnv } from "@/config/env";
import { adminListingsService, adminOpsService, adminReservationsService, adminService, adminUsersService, isLive, publicBlogService, usesSampleData } from "@/services";
import { liveListingDetail, type LiveListingExtras } from "@/services/stayverz/listings";
import { catalogView, type CatalogView } from "@/services/stayverz/catalog";
import { liveBookingDetail, liveBookingsPage, type LiveBooking } from "@/services/stayverz/bookings";
import { platformSetting, platformSettings } from "@/services/stayverz/settings";
import { supportCase, supportDesk, type DeskQuery } from "@/services/stayverz/support";
import { languagesDesk, languageTexts, type TextsQuery } from "@/services/stayverz/languages";
import { aiAssistant, aiDocuments, aiExamples, aiFaqs, aiIntents, aiOverview, type AssistantKey } from "@/services/stayverz/ai";
import { blockedSenders, chatConversations, chatInbox, chatRestrictions, guardEvents, guardRules, inboxThread, moderationQueue, type ChatListQuery, type GuardLogQuery } from "@/services/stayverz/chat";
import { moneyOverview, moneyPayout, moneyPayouts, moneyRefunds, moneyTransaction, moneyTransactions } from "@/services/stayverz/money";
import type { AdminListing, ListQuery } from "@/types/admin";
import type { LiveArea } from "@/config/live-areas";
import type { AdminOpsService } from "@/services/admin-ops-contract";
import type { AdminService } from "@/services/admin-contract";
import type { BlogLocale, PublicBlogPost } from "@/types/admin";

/**
 * Admin console API. Server Components and server actions call this; UI
 * components never call HTTP or services directly. Mode-selected by
 * STAYVERZ_API_MODE: mock data in development, the Node.js API otherwise.
 * Callers check permissions first (lib/auth/admin.ts); the backend checks again.
 */
export function adminApi(): AdminService {
  return adminService();
}

/** The Users area (hosts, guests, profiles, identity checks): the Stayverz API once config/live-areas.ts lists it. */
export function adminUsersApi(): AdminService["users"] {
  return adminUsersService();
}

/** The Listings area: the Stayverz API once config/live-areas.ts lists it. */
export function adminListingsApi(): AdminService["listings"] {
  return adminListingsService();
}

/** A listing with the API's own status, the note to the host and what is missing; null with sample data. */
export async function getLiveListingDetail(id: string): Promise<(AdminListing & LiveListingExtras) | null> {
  return isLive("listings") ? liveListingDetail(id) : null;
}

/** The Reservations area: the Stayverz API once config/live-areas.ts lists it (web Sprint 5). */
export function adminReservationsApi(): AdminService["reservations"] {
  return adminReservationsService();
}

/** The live bookings list with the count per API status (null with sample data). */
export async function getLiveBookingsPage(query: ListQuery) {
  return isLive("reservations") ? liveBookingsPage(query) : null;
}

/** One booking as the live booking page shows it; null with sample data or when there is no such booking. */
export async function getLiveBooking(id: string): Promise<LiveBooking | null> {
  return isLive("reservations") ? liveBookingDetail(id) : null;
}

/**
 * The Finance area on the Stayverz API (web Sprint 6). Each returns null with sample data, so a page can fall back
 * to its sample-data version; the detail readers also return null when the item does not exist.
 */
export const liveMoney = {
  overview: () => (isLive("finance") ? moneyOverview() : null),
  transactions: (query: ListQuery & { kind?: string }) => (isLive("finance") ? moneyTransactions(query) : null),
  transaction: (ref: string) => (isLive("finance") ? moneyTransaction(ref) : null),
  refunds: (query: ListQuery) => (isLive("finance") ? moneyRefunds(query) : null),
  payouts: (query: ListQuery) => (isLive("finance") ? moneyPayouts(query) : null),
  payout: (id: string) => (isLive("finance") ? moneyPayout(id) : null),
};

/** The support desk on the Stayverz API (web Sprint 8); null with sample data. */
export const liveSupport = {
  desk: (query: DeskQuery) => (isLive("support") ? supportDesk(query) : null),
  case: (id: string) => (isLive("support") ? supportCase(id) : null),
};

/** Conversations, the inbox and moderation on the Stayverz API (web Sprint 9); null with sample data. */
export const liveChat = {
  conversations: (query: ChatListQuery) => (isLive("conversations") ? chatConversations(query) : null),
  inbox: (query: ListQuery & { channel?: string }) => (isLive("conversations") ? chatInbox(query) : null),
  thread: (id: string) => (isLive("conversations") ? inboxThread(id) : null),
  moderation: (query: ListQuery) => (isLive("conversations") ? moderationQueue(query) : null),
  restrictions: () => (isLive("conversations") ? chatRestrictions() : null),
  // web Sprint 10: the guard's rules, blocked senders and log
  guardRules: () => (isLive("conversations") ? guardRules() : null),
  blocks: (query: ListQuery & { kind?: string }) => (isLive("conversations") ? blockedSenders(query) : null),
  guardLog: (query: GuardLogQuery) => (isLive("conversations") ? guardEvents(query) : null),
};

/** Languages and their texts on the Stayverz API (web Sprint 11); null with sample data. */
export const liveLanguages = {
  list: () => (isLive("languages") ? languagesDesk() : null),
  texts: (code: string, query: TextsQuery) => (isLive("languages") ? languageTexts(code, query) : null),
};

/** The AI assistants on the Stayverz API (web Sprint 13); null with sample data. */
export const liveAi = {
  overview: () => (isLive("ai") ? aiOverview() : null),
  assistant: (key: AssistantKey) => (isLive("ai") ? aiAssistant(key) : null),
  intents: (key: AssistantKey) => (isLive("ai") ? aiIntents(key) : null),
  faqs: (key: AssistantKey) => (isLive("ai") ? aiFaqs(key) : null),
  documents: (key: AssistantKey) => (isLive("ai") ? aiDocuments(key) : null),
  examples: (query: { status?: string; page: number; pageSize: number }) => (isLive("ai") ? aiExamples(query) : null),
};

/** The Settings area on the Stayverz API (web Sprint 7); null with sample data. */
export const liveSettings = {
  list: () => (isLive("settings") ? platformSettings() : null),
  one: (key: string) => (isLive("settings") ? platformSetting(key) : null),
};

/** Listing categories, custom fields and amenities (Stayverz API only; web Sprint 4). */
export function getCatalogView(): Promise<CatalogView> {
  return catalogView();
}

/** Admin operations API (approvals, resolution centre, referrals and loyalty, providers, reports). Same rules as adminApi. */
export function adminOpsApi(): AdminOpsService {
  return adminOpsService();
}

/** Cache tags purged when articles change (features/admin/actions). */
export const BLOG_TAG = "public-blog";

/** Published articles in one language, newest first. Cached; scheduled posts appear within minutes. */
export async function getPublicBlogPosts(locale: BlogLocale): Promise<PublicBlogPost[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(BLOG_TAG);
  return publicBlogService().posts(locale);
}

export async function getPublicBlogPost(slug: string, locale: BlogLocale): Promise<PublicBlogPost | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(BLOG_TAG, `${BLOG_TAG}-${slug}`);
  return publicBlogService().post(slug, locale);
}

/**
 * True when some screens show development sample data instead of the Stayverz API: always with
 * STAYVERZ_API_MODE=mock, and during development in "api" mode for the areas not moved yet
 * (config/live-areas.ts). The console shows a badge while this is true.
 */
export function isMockData(): boolean {
  return usesSampleData();
}

/** True when this area already uses the Stayverz API (config/live-areas.ts). */
export function isLiveArea(area: LiveArea): boolean {
  return isLive(area);
}

/** True when everything is sample data (STAYVERZ_API_MODE=mock), e.g. demo codes may be shown. */
export function isAllSampleData(): boolean {
  return serverEnv.dataSource === "mock";
}
