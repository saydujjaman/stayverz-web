import "server-only";

import { arrayOf, boolean, literal, nullable, number, object, string } from "@/lib/api/schema";
import { ONBOARDING_STEPS } from "@/types/onboarding";

/** Runtime checks for the Add a place payloads from the Node.js API. */

const option = object({ value: string, label: string });
const step = literal(...ONBOARDING_STEPS);
const status = literal("draft", "in_review", "approved", "live");

const roomType = object({
  id: string,
  name: string,
  beds: string,
  rooms: number,
  guests: number,
  weeknightPrice: number,
  weekendPrice: number,
  extraBedPrice: nullable(number),
  meals: string,
  view: string,
  size: string,
  features: arrayOf(string),
});

const draftValues = object({
  kind: literal("home", "hotel"),
  placeType: string,
  area: string,
  building: string,
  counters: arrayOf(object({ name: string, value: number })),
  hotel: object({ propertyType: string, name: string, rating: string, frontDesk: string, floors: string }),
  roomTypes: arrayOf(roomType),
  amenities: arrayOf(string),
  generatorCover: nullable(string),
  customAmenities: arrayOf(string),
  toggles: arrayOf(object({ name: string, value: boolean })),
  title: string,
  description: string,
  prices: arrayOf(object({ id: string, price: number })),
  discounts: arrayOf(object({ id: string, enabled: boolean })),
  hostingAs: literal("person", "business"),
  custom: arrayOf(object({ id: string, value: string })),
});

const customField = object({
  id: string,
  label: string,
  help: string,
  type: literal("text", "number", "select", "boolean"),
  step: literal("place", "amenities", "photos", "pricing"),
  required: boolean,
  options: arrayOf(string),
});

export const draftValuesSchema = draftValues;

export const photoRoomSchema = object({
  id: string,
  name: string,
  photos: arrayOf(object({ id: string, label: string, src: nullable(string), cover: boolean, warning: nullable(string) })),
});

export const idDocumentSchema = object({ id: string, label: string, uploaded: boolean });

export const listingDraftSchema = object({
  id: string,
  status,
  step,
  filledByAssistant: boolean,
  values: draftValues,
  customFields: arrayOf(customField),
  place: object({
    homeTypes: arrayOf(option),
    counters: arrayOf(object({ name: string, label: string, hint: string, min: number, max: number })),
  }),
  hotel: object({
    propertyTypes: arrayOf(option),
    ratings: arrayOf(string),
    frontDesks: arrayOf(string),
    beds: arrayOf(string),
    meals: arrayOf(string),
    views: arrayOf(string),
    features: arrayOf(option),
  }),
  amenities: object({
    groups: arrayOf(object({ id: string, title: string, options: arrayOf(option) })),
    generator: object({ trigger: string, question: string, options: arrayOf(option) }),
    toggles: arrayOf(
      object({ name: string, title: string, description: string, icon: literal("camera", "noise", "pets"), value: boolean }),
    ),
    note: string,
  }),
  photos: object({ rooms: arrayOf(photoRoomSchema), titleMax: number, descriptionMax: number, titleHint: string, tip: string }),
  pricing: object({
    categories: arrayOf(object({ id: string, label: string, shortLabel: string, price: number })),
    discounts: arrayOf(
      object({ id: string, percent: number, title: string, description: string, enabled: boolean, minNights: nullable(number) }),
    ),
    hostFeeRate: number,
    guestFeeRate: number,
    minPrice: number,
    maxPrice: number,
    market: object({ text: string, min: number, max: number }),
    estimateNights: arrayOf(number),
    highlightedNights: number,
    example: object({ label: string, nights: arrayOf(object({ categoryId: string, count: number })) }),
  }),
  verify: object({
    identity: arrayOf(object({ id: string, title: string, description: string, icon: literal("id", "selfie", "phone"), status: string })),
    documents: arrayOf(idDocumentSchema),
    note: string,
  }),
  review: object({
    area: string,
    score: number,
    scoreLabel: string,
    scoreNote: string,
    task: nullable(object({ title: string, points: string, step })),
    defaults: arrayOf(
      object({ id: string, icon: literal("booking", "time", "rules", "extras"), title: string, value: string, href: string }),
    ),
  }),
});

export const onboardingStartSchema = object({
  estimate: string,
  example: string,
  trust: arrayOf(object({ icon: literal("wallet", "shield", "chat"), title: string, text: string })),
  images: arrayOf(object({ src: nullable(string), alt: string })),
  resumeHref: nullable(string),
});

export const onboardingAssistantSchema = object({
  greeting: string,
  options: arrayOf(object({ title: string, description: string })),
  suggestion: nullable(object({ title: string, body: string, actions: arrayOf(string) })),
});

export const listingStatusSchema = object({
  draftId: string,
  status,
  title: string,
  summary: string,
  hostFirstName: string,
  liveText: string,
  timeline: arrayOf(object({ title: string, meta: string, state: literal("done", "now", "next") })),
  whileYouWait: arrayOf(
    object({ icon: literal("calendar", "link", "phone"), title: string, text: string, action: string, href: nullable(string) }),
  ),
  fixNote: object({ title: string, text: string }),
  welcomeVideo: object({ src: nullable(string), captionsSrc: nullable(string), duration: string }),
});

export const textSchema = object({ text: string });
export const titlesSchema = object({ titles: arrayOf(string) });
