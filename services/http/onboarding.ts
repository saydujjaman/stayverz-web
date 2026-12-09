import "server-only";

import { apiRequest } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { isApiError } from "@/lib/api/errors";
import { arrayOf, parse } from "@/lib/api/schema";
import type { PublishListingRequest, SaveDraftRequest, SubmitDraftRequest } from "@/types/api";
import type { OnboardingService } from "../contracts";
import {
  idDocumentSchema,
  listingDraftSchema,
  listingStatusSchema,
  onboardingAssistantSchema,
  onboardingStartSchema,
  photoRoomSchema,
  textSchema,
  titlesSchema,
} from "./onboarding-schema";

const { host } = endpoints;

async function orNull<T>(request: () => Promise<T>): Promise<T | null> {
  try {
    return await request();
  } catch (error) {
    if (isApiError(error) && error.code === "not_found") return null;
    throw error;
  }
}

function filesForm(field: string, files: File[]): FormData {
  const form = new FormData();
  for (const file of files) form.append(field, file);
  return form;
}

export const httpOnboardingService: OnboardingService = {
  async start() {
    return parse(onboardingStartSchema, await apiRequest(host.onboardingStart));
  },
  async create() {
    const unfinished = await orNull(async () => parse(listingDraftSchema, await apiRequest(host.draft)));
    return unfinished ?? parse(listingDraftSchema, await apiRequest(host.draft, { method: "POST" }));
  },
  async get(draftId) {
    return orNull(async () => parse(listingDraftSchema, await apiRequest(host.draftById(draftId))));
  },
  async save(draftId, step, values) {
    const body: SaveDraftRequest = { step, values };
    return parse(listingDraftSchema, await apiRequest(host.draftById(draftId), { method: "PATCH", body }));
  },
  async addPhotos(draftId, files) {
    const payload = await apiRequest(host.draftPart(draftId, "photos"), { method: "POST", body: filesForm("photos", files) });
    return parse(arrayOf(photoRoomSchema), payload);
  },
  async uploadDocument(draftId, documentId, file) {
    const payload = await apiRequest(host.draftPart(draftId, `documents/${encodeURIComponent(documentId)}`), { method: "PUT", body: filesForm("file", [file]) });
    return parse(idDocumentSchema, payload);
  },
  async uploadRateCard(draftId, file) {
    const payload = await apiRequest(host.draftPart(draftId, "rate-card"), { method: "POST", body: filesForm("file", [file]) });
    return parse(textSchema, payload).text;
  },
  async submit(draftId, values) {
    const body: SubmitDraftRequest = { values };
    return parse(listingStatusSchema, await apiRequest(host.submitListing(draftId), { method: "POST", body }));
  },
  async status(draftId) {
    return orNull(async () => parse(listingStatusSchema, await apiRequest(host.listingStatus(draftId))));
  },
  async goLive(draftId) {
    const body: PublishListingRequest = { draftId };
    return parse(listingStatusSchema, await apiRequest(host.listings, { method: "POST", body }));
  },
  async assistant(step) {
    return parse(onboardingAssistantSchema, await apiRequest(host.onboardingAssistant, { query: { step } }));
  },
  async ask(step, message) {
    return parse(textSchema, await apiRequest(host.onboardingAssistant, { method: "POST", body: { step, message } })).text;
  },
  async titles(draftId, page) {
    return parse(titlesSchema, await apiRequest(host.draftPart(draftId, "titles"), { query: { page } })).titles;
  },
  async description(draftId, mode, attempt) {
    const payload = await apiRequest(host.draftPart(draftId, "description"), { method: "POST", body: { mode, attempt } });
    return parse(textSchema, payload).text;
  },
  async transcribe(draftId, field) {
    return parse(textSchema, await apiRequest(host.draftPart(draftId, "transcribe"), { method: "POST", body: { field } })).text;
  },
  async sendAppLink() {
    return parse(textSchema, await apiRequest(host.appLink, { method: "POST" })).text;
  },
};
