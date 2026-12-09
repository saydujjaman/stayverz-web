/**
 * Shared request and response shapes for the proposed Stayverz REST API.
 * See docs/API_CONTRACT.md for every endpoint.
 */
import type { AuthSession, Credentials, SessionUser } from "@/types/auth";
import type { CalendarMonthView } from "@/types/calendar";
import type { TodayView } from "@/types/dashboard";
import type { InboxView } from "@/types/messages";
import type { DraftValues, ListingDraft, ListingStatus, OnboardingStep } from "@/types/onboarding";
import type { PageView } from "@/types/page";

/** One problem with one request field. `field` is null for problems with the request as a whole. */
export interface ApiFieldError {
  field: string | null;
  message: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  data: null;
  message: string;
  errors: ApiFieldError[];
}

/** Every response body uses this envelope. */
export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// Auth

export type LoginRequest = Credentials;
export type LoginResponse = AuthSession;
export type RefreshResponse = AuthSession;
export type MeResponse = SessionUser;

// Host

export type HostDashboardResponse = TodayView;

export interface HostCalendarQuery {
  listing?: string;
  /** YYYY-MM */
  month?: string;
}
export type HostCalendarResponse = CalendarMonthView;

export interface HostMessagesQuery {
  thread?: string;
}
export type HostMessagesResponse = InboxView;

/** Section screens (listings, reservations, earnings, account) are described by the backend. */
export type HostScreenResponse = PageView;

// Add a place

export interface PublishListingRequest {
  draftId: string;
}

export interface SaveDraftRequest {
  step: OnboardingStep;
  values: DraftValues;
}

export interface SubmitDraftRequest {
  values: DraftValues;
}

export type ListingDraftResponse = ListingDraft;
export type ListingStatusResponse = ListingStatus;
