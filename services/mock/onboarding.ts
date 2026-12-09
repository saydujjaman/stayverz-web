import "server-only";

import { ApiError } from "@/lib/api/errors";
import { applyListingConfig, configProblem, defaultValuesFrom } from "@/lib/listing-config/apply";
import {
  assistantFor,
  assistantReplies,
  descriptionDrafts,
  newDraft,
  onboardingStart,
  statusFor,
  titleSuggestions,
  transcripts,
} from "@/mocks/host/onboarding";
import { ONBOARDING_STEPS, type ListingDraft, type OnboardingStep } from "@/types/onboarding";
import type { OnboardingService } from "../contracts";
import { currentListingConfig } from "./listing-config-store";

/**
 * In-memory drafts for development. Each draft lives for the life of the dev
 * server. File uploads keep only their names: document images are never stored.
 */
const drafts = new Map<string, ListingDraft>();
let sequence = 0;

function draftOrThrow(draftId: string): ListingDraft {
  const draft = drafts.get(draftId);
  if (!draft) throw new ApiError("not_found", "We could not find this listing draft.", 404);
  return draft;
}

/** What the host sees: the stored draft with options and limits from the admin listing configuration. */
function view(draft: ListingDraft): ListingDraft {
  return applyListingConfig(draft, currentListingConfig());
}

function furthest(a: OnboardingStep, b: OnboardingStep): OnboardingStep {
  return ONBOARDING_STEPS.indexOf(a) >= ONBOARDING_STEPS.indexOf(b) ? a : b;
}

/** A newly chosen option the admin has turned off (or never offered) is refused; kept values are fine. */
function rejectUnavailable(draft: ListingDraft, values: ListingDraft["values"]): void {
  const field = configProblem(currentListingConfig(), draft.values, values);
  if (field) throw new ApiError("validation", "This option is no longer offered. Choose another one.", 422, { [field]: "unavailable" });
}

/** The host's listing that is not live yet: still a draft, or with the team. */
function unfinished(): ListingDraft | null {
  return [...drafts.values()].find((draft) => draft.status !== "live") ?? null;
}

export const mockOnboardingService: OnboardingService = {
  async start() {
    const draft = unfinished();
    const resumeHref = draft ? `/host/listings/new/${draft.id}/${draft.status === "draft" ? draft.step : "sent"}` : null;
    return { ...onboardingStart, resumeHref };
  },

  async create() {
    const existing = unfinished();
    if (existing) return view(existing);
    sequence += 1;
    const draft = newDraft(`draft_${sequence}`);
    draft.values = defaultValuesFrom(currentListingConfig(), draft.values);
    drafts.set(draft.id, draft);
    return view(draft);
  },

  async get(draftId) {
    const draft = drafts.get(draftId);
    return draft ? view(draft) : null;
  },

  async save(draftId, step, values) {
    const draft = draftOrThrow(draftId);
    rejectUnavailable(draft, values);
    draft.values = structuredClone(values);
    draft.step = furthest(draft.step, step);
    draft.review.area = values.area;
    return view(draft);
  },

  async addPhotos(draftId, files) {
    const draft = draftOrThrow(draftId);
    for (const file of files) {
      // The Assistant sorts new photos into the room with the fewest photos.
      const room = draft.photos.rooms.reduce((least, item) => (item.photos.length < least.photos.length ? item : least));
      room.photos.push({ id: `ph_${Date.now()}_${room.photos.length}`, label: file.name || room.name, src: null, cover: false, warning: null });
    }
    return draft.photos.rooms;
  },

  async uploadDocument(draftId, documentId, file) {
    const draft = draftOrThrow(draftId);
    const document = draft.verify.documents.find((item) => item.id === documentId);
    if (!document || file.size === 0) throw new ApiError("validation", "Choose a photo of your NID.", 422);
    document.uploaded = true;
    return document;
  },

  async uploadRateCard(draftId, file) {
    draftOrThrow(draftId);
    if (file.size === 0) throw new ApiError("validation", "Choose a photo or PDF of your rate card.", 422);
    return "Rate card received. Check the room types before you go on.";
  },

  async submit(draftId, values) {
    const draft = draftOrThrow(draftId);
    rejectUnavailable(draft, values);
    draft.values = structuredClone(values);
    draft.status = "in_review";
    return statusFor(draft);
  },

  async status(draftId) {
    const draft = drafts.get(draftId);
    if (!draft || draft.status === "draft") return null;
    const status = statusFor(draft);
    // Sample review: the team approves once the host has seen the status page.
    if (draft.status === "in_review") draft.status = "approved";
    return status;
  },

  async goLive(draftId) {
    const draft = draftOrThrow(draftId);
    draft.status = "live";
    return statusFor(draft);
  },

  async assistant(step) {
    return assistantFor(step);
  },

  async ask(step, message) {
    return assistantReplies[message] ?? assistantFor(step).greeting;
  },

  async titles(draftId, page) {
    draftOrThrow(draftId);
    const start = (page * 3) % titleSuggestions.length;
    return titleSuggestions.slice(start, start + 3);
  },

  async description(draftId, mode, attempt) {
    draftOrThrow(draftId);
    const options = descriptionDrafts[mode];
    return options[attempt % options.length] ?? options[0];
  },

  async transcribe(draftId, field) {
    draftOrThrow(draftId);
    return transcripts[field];
  },

  async sendAppLink() {
    return "We sent the app link to your phone.";
  },
};
