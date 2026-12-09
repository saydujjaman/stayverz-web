import "server-only";

import { cache } from "react";
import { hostServices } from "@/services";
import type { DraftValues, ListingDraft, ListingStatus, OnboardingStart, OnboardingStep } from "@/types/onboarding";
import type { PageView } from "@/types/page";
import { getHostScreen, screenQueryKey } from "./screen";

/** GET /host/listings */
export function getListings(query: Record<string, string> = {}): Promise<PageView | null> {
  return getHostScreen(["listings"], screenQueryKey(query));
}

/** GET /host/pages?path=listings/:id */
export function getListingById(listingId: string, query: Record<string, string> = {}): Promise<PageView | null> {
  return getHostScreen(["listings", listingId], screenQueryKey(query));
}

/** POST /host/listings: publishes an approved draft as a live listing. */
export function createListing(draftId: string): Promise<ListingStatus> {
  return hostServices().onboarding.goLive(draftId);
}

/** GET /host/onboarding/start */
export function getOnboardingStart(): Promise<OnboardingStart> {
  return hostServices().onboarding.start();
}

/** GET /host/listings/draft, else POST /host/listings/draft: the unfinished listing or a new draft. */
export function startListingDraft(): Promise<ListingDraft> {
  return hostServices().onboarding.create();
}

/** GET /host/listings/draft/:id */
export const getListingDraft = cache((draftId: string): Promise<ListingDraft | null> => hostServices().onboarding.get(draftId));

/** PATCH /host/listings/draft/:id */
export function updateListing(draftId: string, step: OnboardingStep, values: DraftValues): Promise<ListingDraft> {
  return hostServices().onboarding.save(draftId, step, values);
}

/** POST /host/listings/:id/submit */
export function submitListing(draftId: string, values: DraftValues): Promise<ListingStatus> {
  return hostServices().onboarding.submit(draftId, values);
}

/** GET /host/listings/:id/status */
export const getListingStatus = cache((draftId: string): Promise<ListingStatus | null> => hostServices().onboarding.status(draftId));

/** POST /host/app-link */
export function sendAppLink(): Promise<string> {
  return hostServices().onboarding.sendAppLink();
}
