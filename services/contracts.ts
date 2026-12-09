import type {
  DescriptionMode,
  DraftValues,
  IdDocument,
  ListingDraft,
  ListingStatus,
  OnboardingAssistant,
  OnboardingStart,
  OnboardingStep,
  PhotoRoom,
} from "@/types/onboarding";
import type { AiStreamRequest } from "@/types/ai";
import type { AssistantReply, AssistantSuggestion } from "@/types/assistant";
import type { AuthSession, Credentials, SessionUser } from "@/types/auth";
import type { CalendarMonthView } from "@/types/calendar";
import type { IsoMonth } from "@/lib/dates/iso-date";
import type { TodayView } from "@/types/dashboard";
import type { ChatMessage, InboxView } from "@/types/messages";
import type { FormOutcome, FormSubmission, PageView } from "@/types/page";
import type { HostNotification } from "@/types/notification";
import type { RealtimeTicket } from "@/lib/realtime/socket-types";
import type { PlatformConfig, RemoteDictionary } from "@/types/platform";
import type { SeoCategory, SeoCategoryPage, SeoDistrict, SeoListing, SeoLocationPage, SeoSitemapEntry, SitemapSegment } from "@/types/seo";

export interface AuthService {
  signIn(credentials: Credentials): Promise<AuthSession>;
  signOut(): Promise<void>;
  currentUser(token: string): Promise<SessionUser | null>;
  /** Exchanges the current session token for a fresh one, or fails with `unauthorized`. */
  refresh(token: string): Promise<AuthSession>;
}

export interface DashboardService {
  getToday(): Promise<TodayView>;
}

export interface CalendarService {
  /** `listingId` and `month` are optional; the backend picks the host's main listing and current month. */
  getMonth(listingId: string | null, month: IsoMonth | null): Promise<CalendarMonthView | null>;
}

export interface NotificationService {
  list(): Promise<HostNotification[]>;
  markAllRead(): Promise<void>;
}

export interface AssistantService {
  suggestions(): Promise<AssistantSuggestion[]>;
  ask(message: string): Promise<AssistantReply>;
}

/** Screens that follow the handoff's shared page pattern, addressed by their path under /host. */
export interface PageService {
  get(path: readonly string[], query: Record<string, string>): Promise<PageView | null>;
  submit(submission: FormSubmission): Promise<FormOutcome>;
}

export interface MessageService {
  inbox(threadId: string | null): Promise<InboxView>;
  send(threadId: string, text: string): Promise<ChatMessage>;
}

/** Add a place: the listing draft, its uploads and the Assistant helpers for each step. */
export interface OnboardingService {
  start(): Promise<OnboardingStart>;
  /** Returns the host's listing that is not live yet (a draft or one in review), or a new draft. */
  create(): Promise<ListingDraft>;
  get(draftId: string): Promise<ListingDraft | null>;
  save(draftId: string, step: OnboardingStep, values: DraftValues): Promise<ListingDraft>;
  addPhotos(draftId: string, files: File[]): Promise<PhotoRoom[]>;
  uploadDocument(draftId: string, documentId: string, file: File): Promise<IdDocument>;
  uploadRateCard(draftId: string, file: File): Promise<string>;
  submit(draftId: string, values: DraftValues): Promise<ListingStatus>;
  status(draftId: string): Promise<ListingStatus | null>;
  goLive(draftId: string): Promise<ListingStatus>;
  assistant(step: OnboardingStep | "start"): Promise<OnboardingAssistant>;
  ask(step: OnboardingStep | "start", message: string): Promise<string>;
  titles(draftId: string, page: number): Promise<string[]>;
  description(draftId: string, mode: DescriptionMode, attempt: number): Promise<string>;
  transcribe(draftId: string, field: "title" | "description"): Promise<string>;
  sendAppLink(): Promise<string>;
}

/** Streaming AI answers. Bodies are server-sent events of `AiStreamEvent` JSON. */
export interface AiService {
  stream(request: AiStreamRequest, signal: AbortSignal): Promise<ReadableStream<Uint8Array>>;
}

export interface RealtimeService {
  /** A short-lived ticket to open the WebSocket, or null when real-time is not available. */
  ticket(): Promise<RealtimeTicket | null>;
}

export interface HostServices {
  dashboard: DashboardService;
  calendar: CalendarService;
  notifications: NotificationService;
  assistant: AssistantService;
  pages: PageService;
  messages: MessageService;
  onboarding: OnboardingService;
  ai: AiService;
  realtime: RealtimeService;
}

/** Public, unauthenticated data for SEO pages. Implementations must not read cookies, so results can be cached. */
/** Public platform configuration and backend dictionaries (PROPOSED endpoints). */
export interface PlatformService {
  config(): Promise<PlatformConfig>;
  /** A language's dictionary override, or null when the backend has none. */
  dictionary(locale: string): Promise<RemoteDictionary | null>;
}

/** The signed-in user's saved application language (PROPOSED endpoints), so the choice follows them across devices. */
export interface PreferenceService {
  /** The saved language code, or null when none is saved. */
  language(): Promise<string | null>;
  setLanguage(code: string): Promise<void>;
}

/** Public SEO data in one language. An item without content in that language is null (the API answers 404). */
export interface SeoService {
  districts(locale: string): Promise<SeoDistrict[]>;
  locationPage(districtSlug: string, areaSlug: string | null, locale: string): Promise<SeoLocationPage | null>;
  categories(locale: string): Promise<SeoCategory[]>;
  categoryPage(categorySlug: string, locale: string): Promise<SeoCategoryPage | null>;
  listing(slug: string, locale: string): Promise<SeoListing | null>;
  /** Every indexable page in the segment, with the languages each has. */
  sitemap(segment: SitemapSegment): Promise<SeoSitemapEntry[]>;
}
