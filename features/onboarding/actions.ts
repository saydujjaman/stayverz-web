"use server";

import { redirect } from "next/navigation";
import { userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { requireRole } from "@/lib/auth/session";
import { validateStep } from "@/lib/onboarding/validate";
import { getRequestI18n, type I18n } from "@/lib/i18n/server";
import { askOnboardingAssistant, suggestListingTitles, transcribeListingField } from "@/lib/api/ai";
import { createListing, getListingDraft, sendAppLink, startListingDraft, submitListing, updateListing } from "@/lib/api/listing";
import { uploadIdDocument, uploadListingPhotos, uploadRateCard } from "@/lib/api/upload";
import { draftValuesSchema } from "@/services/http/onboarding-schema";
import {
  ONBOARDING_STEPS,
  type DraftValues,
  type IdDocument,
  type ListingDraft,
  type OnboardingStep,
  type PhotoRoom,
} from "@/types/onboarding";

const ID_PATTERN = /^[a-z0-9_-]{1,80}$/i;
const MAX_TEXT = 2000;
const MAX_ITEMS = 100;
const MAX_FILES = 20;
const MAX_FILE_BYTES = 15 * 1024 * 1024;

function isStep(value: unknown): value is OnboardingStep {
  return typeof value === "string" && ONBOARDING_STEPS.some((step) => step === value);
}

function readValues(value: unknown): DraftValues | null {
  if (!draftValuesSchema(value)) return null;
  const texts = [value.area, value.building, value.title, value.description, value.hotel.name, ...value.customAmenities, ...value.custom.map((item) => item.value)];
  const lists = [value.counters, value.roomTypes, value.amenities, value.customAmenities, value.toggles, value.prices, value.discounts, value.custom];
  if (texts.some((text) => text.length > MAX_TEXT) || lists.some((list) => list.length > MAX_ITEMS)) return null;
  return value;
}

function readFiles(form: unknown, field: string): File[] | null {
  if (!(form instanceof FormData)) return null;
  const files = form.getAll(field).filter((item): item is File => item instanceof File && item.size > 0);
  if (files.length === 0 || files.length > MAX_FILES) return null;
  if (files.some((file) => file.size > MAX_FILE_BYTES || !/^(image\/|application\/pdf$)/.test(file.type))) return null;
  return files;
}

async function attempt<T>({ t }: I18n, work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    return { ok: false, message: userMessageFor(error, t) };
  }
}

/** S00 Start listing: resumes the host's unfinished listing, or starts a new one. */
export async function startListingAction(): Promise<void> {
  await requireRole("host");
  const draft = await startListingDraft();
  redirect(`/host/listings/new/${draft.id}/${draft.status === "draft" ? draft.step : "sent"}`);
}

/** Saves the draft. With `check`, the step must be complete (Next); Save and exit keeps partial work. */
export async function saveDraftAction(
  draftId: string,
  step: OnboardingStep,
  input: unknown,
  check: boolean,
): Promise<ActionResult<ListingDraft>> {
  await requireRole("host");
  const i18n = await getRequestI18n();
  const values = readValues(input);
  if (typeof draftId !== "string" || !ID_PATTERN.test(draftId) || !isStep(step) || !values) {
    return { ok: false, message: i18n.t("onboarding.stepInvalid") };
  }
  const draft = await getListingDraft(draftId);
  if (!draft) return { ok: false, message: i18n.t("onboarding.draftNotFound") };
  if (check) {
    const errors = validateStep(draft, values, step, i18n);
    if (Object.keys(errors).length > 0) return { ok: false, message: i18n.t("onboarding.checkFields"), fieldErrors: errors };
  }
  const next = check ? (ONBOARDING_STEPS[ONBOARDING_STEPS.indexOf(step) + 1] ?? step) : step;
  return attempt(i18n, () => updateListing(draftId, next, values));
}

export async function addPhotosAction(draftId: string, form: FormData): Promise<ActionResult<PhotoRoom[]>> {
  await requireRole("host");
  const i18n = await getRequestI18n();
  const files = readFiles(form, "photos");
  if (!ID_PATTERN.test(draftId) || !files) return { ok: false, message: i18n.t("onboarding.photosInvalid") };
  return attempt(i18n, () => uploadListingPhotos(draftId, files));
}

export async function uploadDocumentAction(draftId: string, documentId: string, form: FormData): Promise<ActionResult<IdDocument>> {
  await requireRole("host");
  const i18n = await getRequestI18n();
  const files = readFiles(form, "file");
  const file = files?.[0];
  if (!ID_PATTERN.test(draftId) || !ID_PATTERN.test(documentId) || !file || !file.type.startsWith("image/")) {
    return { ok: false, message: i18n.t("onboarding.nidInvalid") };
  }
  return attempt(i18n, () => uploadIdDocument(draftId, documentId, file));
}

export async function uploadRateCardAction(draftId: string, form: FormData): Promise<ActionResult<string>> {
  await requireRole("host");
  const i18n = await getRequestI18n();
  const file = readFiles(form, "file")?.[0];
  if (!ID_PATTERN.test(draftId) || !file) return { ok: false, message: i18n.t("onboarding.rateCardInvalid") };
  return attempt(i18n, () => uploadRateCard(draftId, file));
}

/** S6 Send for review. Every step must be complete. */
export async function submitListingAction(draftId: string, input: unknown): Promise<ActionResult<string>> {
  await requireRole("host");
  const i18n = await getRequestI18n();
  const values = readValues(input);
  if (!ID_PATTERN.test(draftId) || !values) return { ok: false, message: i18n.t("onboarding.listingInvalid") };
  const draft = await getListingDraft(draftId);
  if (!draft) return { ok: false, message: i18n.t("onboarding.draftNotFound") };
  const errors = validateStep(draft, values, "review", i18n);
  if (Object.keys(errors).length > 0) return { ok: false, message: i18n.t("onboarding.stepsNeedLook"), fieldErrors: errors };
  return attempt(i18n, async () => (await submitListing(draftId, values)).draftId);
}

export async function goLiveAction(draftId: string): Promise<ActionResult<string>> {
  await requireRole("host");
  const i18n = await getRequestI18n();
  if (!ID_PATTERN.test(draftId)) return { ok: false, message: i18n.t("onboarding.listingNotFound") };
  return attempt(i18n, async () => (await createListing(draftId)).draftId);
}

export async function askOnboardingAction(step: OnboardingStep | "start", message: string): Promise<ActionResult<string>> {
  await requireRole("host");
  const i18n = await getRequestI18n();
  const text = typeof message === "string" ? message.trim() : "";
  if ((step !== "start" && !isStep(step)) || !text || text.length > MAX_TEXT) return { ok: false, message: i18n.t("onboarding.writeQuestion") };
  return attempt(i18n, () => askOnboardingAssistant(step, text));
}

export async function suggestTitlesAction(draftId: string, page: number): Promise<ActionResult<string[]>> {
  await requireRole("host");
  const i18n = await getRequestI18n();
  if (!ID_PATTERN.test(draftId) || !Number.isInteger(page) || page < 0 || page > 50) return { ok: false, message: i18n.t("onboarding.tryAgain") };
  return attempt(i18n, () => suggestListingTitles(draftId, page));
}

export async function transcribeAction(draftId: string, field: "title" | "description"): Promise<ActionResult<string>> {
  await requireRole("host");
  const i18n = await getRequestI18n();
  if (!ID_PATTERN.test(draftId) || (field !== "title" && field !== "description")) return { ok: false, message: i18n.t("onboarding.tryAgain") };
  return attempt(i18n, () => transcribeListingField(draftId, field));
}

export async function sendAppLinkAction(): Promise<ActionResult<string>> {
  await requireRole("host");
  const i18n = await getRequestI18n();
  return attempt(i18n, () => sendAppLink());
}
