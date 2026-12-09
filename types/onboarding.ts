/**
 * Add a place (SHORT host journey, S00 to S9). The backend owns the draft:
 * labels, options, prices, fee rates and readiness all come from it.
 */

export const ONBOARDING_STEPS = ["place", "amenities", "photos", "pricing", "verify", "review"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export type DraftStatus = "draft" | "in_review" | "approved" | "live";
export type PlaceKind = "home" | "hotel";
export type HostingAs = "person" | "business";

export interface Option {
  value: string;
  label: string;
}

export interface Counter {
  name: string;
  label: string;
  hint: string;
  min: number;
  max: number;
}

export interface RoomType {
  id: string;
  name: string;
  beds: string;
  rooms: number;
  guests: number;
  weeknightPrice: number;
  weekendPrice: number;
  extraBedPrice: number | null;
  meals: string;
  view: string;
  size: string;
  features: string[];
}

export interface HotelDetails {
  propertyType: string;
  name: string;
  rating: string;
  frontDesk: string;
  floors: string;
}

export interface DraftPhoto {
  id: string;
  label: string;
  src: string | null;
  cover: boolean;
  warning: string | null;
}

export interface PhotoRoom {
  id: string;
  name: string;
  photos: DraftPhoto[];
}

export interface PriceCategory {
  id: string;
  /** Shown as is, e.g. "Weeknight price (Sat to Wed)". */
  label: string;
  /** Short name for summaries, e.g. "weeknight". */
  shortLabel: string;
  price: number;
}

export interface Discount {
  id: string;
  percent: number;
  title: string;
  description: string;
  enabled: boolean;
  /** Nights needed for a length-of-stay discount; null for other kinds. */
  minNights: number | null;
}

export interface SafetyToggle {
  name: string;
  title: string;
  description: string;
  icon: "camera" | "noise" | "pets";
  value: boolean;
}

export interface IdentityItem {
  id: string;
  title: string;
  description: string;
  icon: "id" | "selfie" | "phone";
  status: string;
}

export interface IdDocument {
  id: string;
  label: string;
  uploaded: boolean;
}

export interface ReviewDefault {
  id: string;
  icon: "booking" | "time" | "rules" | "extras";
  title: string;
  value: string;
  href: string;
}

/** Everything the host can change. Sent back to the backend on each save. */
export interface DraftValues {
  kind: PlaceKind;
  placeType: string;
  area: string;
  building: string;
  counters: { name: string; value: number }[];
  hotel: HotelDetails;
  roomTypes: RoomType[];
  amenities: string[];
  generatorCover: string | null;
  customAmenities: string[];
  toggles: { name: string; value: boolean }[];
  title: string;
  description: string;
  prices: { id: string; price: number }[];
  discounts: { id: string; enabled: boolean }[];
  hostingAs: HostingAs;
  /** Answers to the admin-defined extra questions (DraftCustomField), by field id. Values are strings ("true"/"false" for yes/no). */
  custom: { id: string; value: string }[];
}

/** An extra question from the admin listing configuration, shown on its step. */
export interface DraftCustomField {
  id: string;
  label: string;
  help: string;
  type: "text" | "number" | "select" | "boolean";
  step: "place" | "amenities" | "photos" | "pricing";
  required: boolean;
  options: string[];
}

export interface ListingDraft {
  id: string;
  status: DraftStatus;
  /** The furthest step the host has reached. */
  step: OnboardingStep;
  filledByAssistant: boolean;
  values: DraftValues;
  /** Admin-defined extra questions currently offered (disabled ones stay only while they hold an answer). */
  customFields: DraftCustomField[];
  place: {
    homeTypes: Option[];
    counters: Counter[];
  };
  hotel: {
    propertyTypes: Option[];
    ratings: string[];
    frontDesks: string[];
    beds: string[];
    meals: string[];
    views: string[];
    features: Option[];
  };
  amenities: {
    groups: { id: string; title: string; options: Option[] }[];
    generator: { trigger: string; question: string; options: Option[] };
    toggles: SafetyToggle[];
    note: string;
  };
  photos: {
    rooms: PhotoRoom[];
    titleMax: number;
    descriptionMax: number;
    titleHint: string;
    tip: string;
  };
  pricing: {
    categories: PriceCategory[];
    discounts: Discount[];
    hostFeeRate: number;
    guestFeeRate: number;
    minPrice: number;
    maxPrice: number;
    market: { text: string; min: number; max: number };
    estimateNights: number[];
    highlightedNights: number;
    example: { label: string; nights: { categoryId: string; count: number }[] };
  };
  verify: {
    identity: IdentityItem[];
    documents: IdDocument[];
    note: string;
  };
  review: {
    area: string;
    score: number;
    scoreLabel: string;
    scoreNote: string;
    task: { title: string; points: string; step: OnboardingStep } | null;
    defaults: ReviewDefault[];
  };
}

export interface OnboardingStart {
  estimate: string;
  example: string;
  trust: { icon: "wallet" | "shield" | "chat"; title: string; text: string }[];
  images: { src: string | null; alt: string }[];
  /** An unfinished draft to resume, if the host has one. */
  resumeHref: string | null;
}

export interface OnboardingAssistant {
  greeting: string;
  options: { title: string; description: string }[];
  suggestion: { title: string; body: string; actions: string[] } | null;
}

export interface ListingStatus {
  draftId: string;
  status: DraftStatus;
  title: string;
  summary: string;
  hostFirstName: string;
  liveText: string;
  timeline: { title: string; meta: string; state: "done" | "now" | "next" }[];
  whileYouWait: { icon: "calendar" | "link" | "phone"; title: string; text: string; action: string; href: string | null }[];
  fixNote: { title: string; text: string };
  /** The founder's welcome video (S8); null until the team sends it. */
  welcomeVideo: { src: string | null; captionsSrc: string | null; duration: string };
}

export type DescriptionMode = "write" | "shorter" | "warmer";
