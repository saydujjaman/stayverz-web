import type { Formatter } from "@/lib/i18n/format";
import type { MessageKey, Translate } from "@/lib/i18n/translate";
import type { DraftValues, ListingDraft, OnboardingStep } from "@/types/onboarding";
import { ONBOARDING_STEPS } from "@/types/onboarding";

/** Required fields per step, as the SHORT journey implies. Shared by the form and the server action. */
export type StepErrors = Record<string, string>;

const MAX_TEXT = 120;

type TextField = "area" | "building" | "hotelName" | "title" | "description";

const TEXT_MESSAGES: Record<TextField, { required: MessageKey; tooLong: MessageKey }> = {
  area: { required: "validation.areaRequired", tooLong: "validation.areaTooLong" },
  building: { required: "validation.buildingRequired", tooLong: "validation.buildingTooLong" },
  hotelName: { required: "validation.hotelNameRequired", tooLong: "validation.hotelNameTooLong" },
  title: { required: "validation.titleRequired", tooLong: "validation.titleTooLong" },
  description: { required: "validation.descriptionRequired", tooLong: "validation.descriptionTooLong" },
};

/** Messages come in the user's language: the form passes its translator, the server action the request's. */
export interface ValidationText {
  t: Translate;
  format: Formatter;
}

function inRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function validateStep(draft: ListingDraft, values: DraftValues, step: OnboardingStep, { t, format }: ValidationText): StepErrors {
  const errors: StepErrors = {};
  const put = (key: string, message: string | null) => {
    if (message) errors[key] = message;
  };
  const text = (value: string, field: TextField, max = MAX_TEXT): string | null => {
    const trimmed = value.trim();
    if (!trimmed) return t(TEXT_MESSAGES[field].required);
    if (trimmed.length > max) return t(TEXT_MESSAGES[field].tooLong, { max: format.number(max) });
    return null;
  };
  const { minPrice, maxPrice } = draft.pricing;
  const priceMessage = t("validation.priceRange", { min: format.money(minPrice), max: format.number(maxPrice) });

  switch (step) {
    case "place":
      put("area", text(values.area, "area"));
      put("building", text(values.building, "building"));
      if (values.kind === "home") {
        if (!draft.place.homeTypes.some((option) => option.value === values.placeType)) put("placeType", t("validation.placeType"));
        for (const counter of draft.place.counters) {
          const value = values.counters.find((item) => item.name === counter.name)?.value ?? Number.NaN;
          if (!inRange(value, counter.min, counter.max)) put(counter.name, t("validation.counterRange", { label: counter.label, min: format.number(counter.min), max: format.number(counter.max) }));
        }
      } else {
        put("hotelName", text(values.hotel.name, "hotelName"));
        if (values.roomTypes.length === 0) put("roomTypes", t("validation.roomTypeRequired"));
        for (const room of values.roomTypes) {
          if (!room.name.trim() || !inRange(room.rooms, 1, 999) || !inRange(room.guests, 1, 20)) put("roomTypes", t("validation.checkRoom", { name: room.name || t("validation.aRoomType") }));
          if (!inRange(room.weeknightPrice, minPrice, maxPrice) || !inRange(room.weekendPrice, minPrice, maxPrice)) put("roomTypes", priceMessage);
        }
      }
      break;
    case "amenities":
      if (values.amenities.includes(draft.amenities.generator.trigger) && !values.generatorCover) put("generatorCover", t("validation.generatorCover"));
      break;
    case "photos": {
      const count = draft.photos.rooms.reduce((total, room) => total + room.photos.length, 0);
      if (count === 0) put("photos", t("validation.photoRequired"));
      put("title", text(values.title, "title", draft.photos.titleMax));
      put("description", text(values.description, "description", draft.photos.descriptionMax));
      break;
    }
    case "pricing":
      for (const category of draft.pricing.categories) {
        const price = values.prices.find((item) => item.id === category.id)?.price ?? Number.NaN;
        if (!inRange(price, minPrice, maxPrice)) put(category.id, priceMessage);
      }
      break;
    case "verify":
      if (draft.verify.documents.some((document) => !document.uploaded)) put("documents", t("validation.nidRequired"));
      break;
    case "review":
      for (const earlier of ONBOARDING_STEPS) {
        if (earlier !== "review" && Object.keys(validateStep(draft, values, earlier, { t, format })).length > 0) put(earlier, t("validation.stepNeedsLook"));
      }
      break;
  }
  // Admin-defined extra questions (listing configuration) on this step.
  for (const field of draft.customFields) {
    if (field.step !== step) continue;
    const answer = values.custom.find((item) => item.id === field.id)?.value.trim() ?? "";
    if (field.required && !answer) put(`custom.${field.id}`, t("validation.customRequired", { label: field.label }));
    else if (answer && field.type === "number" && !Number.isFinite(Number(answer))) put(`custom.${field.id}`, t("validation.customNumber", { label: field.label }));
    else if (answer.length > MAX_TEXT * 4) put(`custom.${field.id}`, t("validation.customTooLong", { label: field.label }));
  }
  return errors;
}
