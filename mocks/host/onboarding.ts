import "server-only";

import { MOCK_HOST } from "@/mocks/host/fixtures";
import { samplePhoto } from "@/mocks/host/photos";
import type {
  DraftValues,
  ListingDraft,
  ListingStatus,
  OnboardingAssistant,
  OnboardingStart,
  OnboardingStep,
  PhotoRoom,
  RoomType,
} from "@/types/onboarding";

/** Sample data for Add a place, as filled by the Assistant in the SHORT journey frames. */

const firstName = MOCK_HOST.name.split(" ")[0] ?? MOCK_HOST.name;

export const onboardingStart: OnboardingStart = {
  estimate: "Your place could earn BDT 1,26,545 a month",
  example: "For example, a 2-bedroom flat in Kolatoli, booked 20 nights a month, after our fee.",
  trust: [
    { icon: "wallet", title: "Paid every day", text: "bKash, Nagad or bank" },
    { icon: "shield", title: "Verified guests", text: "Phone and ID checked" },
    { icon: "chat", title: "Help in Bangla", text: "By phone, 9 am to 9 pm" },
  ],
  images: [
    { src: samplePhoto("listings/lounge-balcony.jpg"), alt: "Lounge with a sofa beside an open balcony" },
    { src: samplePhoto("listings/living-room.jpg"), alt: "Sunlit living room with sheer curtains" },
    { src: samplePhoto("listings/city-balcony.jpg"), alt: "Balcony with a lounge chair and city view" },
    { src: samplePhoto("listings/bedroom.jpg"), alt: "Bright bedroom with a window garden" },
    { src: samplePhoto("listings/balcony-doors.jpg"), alt: "Open balcony doors with potted plants" },
  ],
  resumeHref: null,
};

const startAssistant: OnboardingAssistant = {
  greeting: "Assalamu alaikum! I can fill in your listing with you. Just talk or type, in Bangla or English.",
  options: [
    { title: "Help me list my place", description: "I ask 6 short questions" },
    { title: "What could I earn?", description: "Based on places near you" },
    { title: "What papers do I need?", description: "NID or passport" },
    { title: "Talk to a person", description: "9 am to 9 pm" },
  ],
  suggestion: null,
};

const stepAssistants: Record<OnboardingStep, OnboardingAssistant> = {
  place: {
    greeting: "I filled in the type, area and rooms from what you told me. Check the pin is on your building gate.",
    options: [],
    suggestion: null,
  },
  amenities: {
    greeting: "You said the building has a lift, a guard and full generator backup, so I ticked those. 11 in total.",
    options: [],
    suggestion: {
      title: "Is the building women-safe?",
      body: "A guard at the gate and CCTV in common areas count. Women travelling alone filter for this.",
      actions: ["Yes, keep it", "Not sure"],
    },
  },
  photos: {
    greeting: "I sorted your photos into rooms and drafted the title. One bedroom photo is too dark, so try another.",
    options: [],
    suggestion: null,
  },
  pricing: {
    greeting: "Similar flats in Kolatoli get BDT 5,200 to 7,800 a night. Yours is in the middle.",
    options: [],
    suggestion: null,
  },
  verify: {
    greeting: "Your NID, selfie and phone are done. Our team checks them once.",
    options: [],
    suggestion: null,
  },
  review: {
    greeting: "Your listing scores 78. Checking the Bangla description adds 4 points.",
    options: [],
    suggestion: null,
  },
};

export function assistantFor(step: OnboardingStep | "start"): OnboardingAssistant {
  return step === "start" ? startAssistant : stepAssistants[step];
}

export const assistantReplies: Record<string, string> = {
  "Help me list my place": "Great. First, is it a flat, a room or a whole house? Tap Start listing and I fill in each step with you.",
  "What could I earn?": "A 2-bedroom flat in Kolatoli, booked 20 nights a month, earns about BDT 1,26,545 after our fee.",
  "What papers do I need?": "Your NID or passport, a selfie and your phone number. Businesses also add a trade licence and BIN.",
  "Talk to a person": "Call 09678 123 456, 9 am to 9 pm. We speak Bangla and English.",
};

export const titleSuggestions = [
  "Sea-view flat near Laboni Beach, with generator",
  "Bright 2-bedroom flat, 5 min walk to the sea",
  "Family flat in Kolatoli with a sea-view balcony",
  "Quiet sea-view flat with lift and guard",
  "2-bedroom flat by Laboni Beach, full backup",
  "Balcony flat in Kolatoli, 5 min to the beach",
];

export const descriptionDrafts = {
  write: [
    "A calm 2-bedroom flat on the 5th floor, with a balcony that looks over the Bay of Bengal. Lift, guard and full generator backup. Laboni Beach is a 5-minute walk. Good for families of up to 4.",
    "Wake up to the sea from a bright 2-bedroom flat in Kolatoli. The building has a lift, a guard at the gate and full generator backup. Laboni Beach is 5 minutes away on foot.",
  ],
  shorter: [
    "Bright 2-bedroom sea-view flat on the 5th floor. Lift, guard and full generator backup. 5 minutes to Laboni Beach.",
  ],
  warmer: [
    "Wake up to the Bay of Bengal from our bright 2-bedroom flat on the 5th floor. You will have a lift, a friendly guard at the gate and full generator backup, so the AC keeps running. Laboni Beach is a short 5-minute walk away.",
  ],
} as const;

export const transcripts = {
  title: "Sea-view 2-bedroom flat, 5 min to Laboni Beach",
  description:
    "Wake up to the Bay of Bengal from a bright 2-bedroom flat on the 5th floor. The building has a lift, a guard at the gate and full generator backup.",
} as const;

const roomTypes: RoomType[] = [
  {
    id: "rt_deluxe",
    name: "Deluxe sea-view double",
    beds: "1 queen bed",
    rooms: 12,
    guests: 2,
    weeknightPrice: 7800,
    weekendPrice: 8800,
    extraBedPrice: 1200,
    meals: "Breakfast included",
    view: "Sea view",
    size: "280 sq ft",
    features: ["ac", "private_bathroom", "hot_water", "wifi", "smart_tv", "generator"],
  },
  {
    id: "rt_family",
    name: "Family suite",
    beds: "2 queen beds",
    rooms: 6,
    guests: 4,
    weeknightPrice: 11500,
    weekendPrice: 12900,
    extraBedPrice: null,
    meals: "Breakfast included",
    view: "Balcony",
    size: "",
    features: ["ac", "balcony"],
  },
  {
    id: "rt_twin",
    name: "Standard twin",
    beds: "2 single beds",
    rooms: 20,
    guests: 2,
    weeknightPrice: 4900,
    weekendPrice: 5400,
    extraBedPrice: null,
    meals: "Room only",
    view: "City view",
    size: "",
    features: ["fan_ac"],
  },
];

function photo(id: string, label: string, extras: { cover?: boolean; warning?: string } = {}) {
  return { id, label, src: null, cover: extras.cover ?? false, warning: extras.warning ?? null };
}

const photoRooms: PhotoRoom[] = [
  { id: "balcony", name: "Balcony and view", photos: [photo("ph_1", "Balcony and view", { cover: true }), photo("ph_2", "Balcony and view")] },
  { id: "living", name: "Living room", photos: [photo("ph_3", "Living room"), photo("ph_4", "Living room")] },
  { id: "bedroom_1", name: "Bedroom 1", photos: [photo("ph_5", "Bedroom 1"), photo("ph_6", "Bedroom 1", { warning: "Too dark" })] },
  { id: "bedroom_2", name: "Bedroom 2", photos: [photo("ph_7", "Bedroom 2"), photo("ph_8", "Bedroom 2")] },
  { id: "kitchen", name: "Kitchen", photos: [photo("ph_9", "Kitchen"), photo("ph_10", "Kitchen")] },
  { id: "bathroom", name: "Bathroom", photos: [photo("ph_11", "Bathroom"), photo("ph_12", "Bathroom")] },
];

const values: DraftValues = {
  kind: "home",
  placeType: "flat",
  area: "Kolatoli, Cox's Bazar",
  building: "Sea Pearl Tower, Road 5",
  counters: [
    { name: "guests", value: 4 },
    { name: "bedrooms", value: 2 },
    { name: "beds", value: 3 },
    { name: "bathrooms", value: 2 },
  ],
  hotel: { propertyType: "hotel", name: "Hotel Sea Crown", rating: "3 star", frontDesk: "24 hours", floors: "8 floors, with lift" },
  roomTypes,
  amenities: ["generator", "lift", "guard", "cctv", "water_filter", "parking", "ac", "wifi", "hot_water", "kitchen", "smart_tv"],
  generatorCover: "whole_flat",
  customAmenities: [],
  toggles: [
    { name: "cameras", value: true },
    { name: "noise", value: false },
    { name: "pets", value: false },
  ],
  title: "Sea-view 2-bedroom flat, 5 min to Laboni Beach",
  description:
    "Wake up to the Bay of Bengal from a bright 2-bedroom flat on the 5th floor. The building has a lift, a guard at the gate and full generator backup, so the AC keeps running during load-shedding. Laboni Beach is a 5-minute walk, with restaurants and CNG stands right outside.",
  prices: [
    { id: "weeknight", price: 6500 },
    { id: "weekend", price: 7500 },
  ],
  discounts: [
    { id: "new_listing", enabled: true },
    { id: "monthly", enabled: true },
    { id: "weekly", enabled: true },
    { id: "trio", enabled: true },
    { id: "last_minute", enabled: false },
  ],
  hostingAs: "person",
  custom: [],
};

export function newDraft(id: string): ListingDraft {
  return {
    id,
    status: "draft",
    step: "place",
    filledByAssistant: true,
    values: structuredClone(values),
    customFields: [],
    place: {
      homeTypes: [
        { value: "flat", label: "Flat" },
        { value: "private_room", label: "Private room" },
        { value: "studio", label: "Studio room" },
        { value: "duplex", label: "Duplex" },
        { value: "farmhouse", label: "Farmhouse" },
      ],
      counters: [
        { name: "guests", label: "Guests", hint: "Adults and children over 2", min: 1, max: 30 },
        { name: "bedrooms", label: "Bedrooms", hint: "Rooms with a door", min: 0, max: 20 },
        { name: "beds", label: "Beds", hint: "Including sofa beds", min: 1, max: 40 },
        { name: "bathrooms", label: "Bathrooms", hint: "Private to guests", min: 1, max: 20 },
      ],
    },
    hotel: {
      propertyTypes: [
        { value: "hotel", label: "Hotel" },
        { value: "resort", label: "Resort" },
        { value: "guest_house", label: "Guest house" },
        { value: "eco_resort", label: "Eco resort" },
      ],
      ratings: ["No rating", "1 star", "2 star", "3 star", "4 star", "5 star"],
      frontDesks: ["24 hours", "Day only", "No front desk"],
      beds: ["1 single bed", "2 single beds", "1 double bed", "1 queen bed", "2 queen beds", "1 king bed"],
      meals: ["Room only", "Breakfast included", "Half board", "Full board"],
      views: ["Sea view", "City view", "Garden view", "Hill view", "Balcony", "No view"],
      features: [
        { value: "ac", label: "Air conditioning" },
        { value: "private_bathroom", label: "Private bathroom" },
        { value: "hot_water", label: "Hot water" },
        { value: "wifi", label: "Wi-Fi" },
        { value: "balcony", label: "Balcony" },
        { value: "smart_tv", label: "Smart TV" },
        { value: "mini_fridge", label: "Mini fridge" },
        { value: "generator", label: "Generator backup" },
        { value: "bathtub", label: "Bathtub" },
        { value: "wardrobe", label: "Wardrobe" },
        { value: "fan_ac", label: "Fan and AC" },
      ],
    },
    amenities: {
      groups: [
        {
          id: "must_haves",
          title: "Bangladesh must-haves",
          options: [
            { value: "generator", label: "Generator backup" },
            { value: "ips", label: "IPS backup" },
            { value: "lift", label: "Lift" },
            { value: "guard", label: "Security guard" },
            { value: "cctv", label: "CCTV in common areas" },
            { value: "water_filter", label: "Water filter" },
            { value: "line_gas", label: "Line gas" },
            { value: "parking", label: "Parking" },
          ],
        },
        {
          id: "comfort",
          title: "Comfort",
          options: [
            { value: "ac", label: "Air conditioning" },
            { value: "wifi", label: "Wi-Fi" },
            { value: "hot_water", label: "Hot water" },
            { value: "kitchen", label: "Kitchen" },
            { value: "washing_machine", label: "Washing machine" },
            { value: "smart_tv", label: "Smart TV" },
            { value: "workspace", label: "Workspace" },
          ],
        },
      ],
      generator: {
        trigger: "generator",
        question: "What does the generator cover?",
        options: [
          { value: "lights_fans", label: "Lights and fans" },
          { value: "whole_flat", label: "Whole flat, with AC" },
          { value: "lift_only", label: "Lift only" },
        ],
      },
      toggles: [
        { name: "cameras", title: "Security cameras outside", description: "Main gate and corridor", icon: "camera", value: true },
        { name: "noise", title: "Noise monitor", description: "Measures sound only, no recording", icon: "noise", value: false },
        { name: "pets", title: "Pets live here", description: "Cats, dogs or other animals", icon: "pets", value: false },
      ],
      note: "Cameras are never allowed inside bedrooms or bathrooms.",
    },
    photos: {
      rooms: structuredClone(photoRooms),
      titleMax: 60,
      descriptionMax: 1000,
      titleHint: "Say what is special: the view, the area, the walk to the beach.",
      tip: "Tip: one photo of the generator or the building gate builds trust fast.",
    },
    pricing: {
      categories: [
        { id: "weeknight", label: "Weeknight price (Sat to Wed)", shortLabel: "weeknights", price: 6500 },
        { id: "weekend", label: "Weekend price (Thu, Fri)", shortLabel: "weekend nights", price: 7500 },
      ],
      discounts: [
        { id: "new_listing", percent: 20, title: "New listing deal", description: "Your first 3 bookings. Ends by itself.", enabled: true, minNights: null },
        { id: "monthly", percent: 20, title: "Monthly stay", description: "28 nights or more", enabled: true, minNights: 28 },
        { id: "weekly", percent: 10, title: "Weekly stay", description: "7 nights or more", enabled: true, minNights: 7 },
        { id: "trio", percent: 5, title: "Trio discount", description: "3 nights or more", enabled: true, minNights: 3 },
        { id: "last_minute", percent: 5, title: "Last minute", description: "Booked 7 days or less before arrival", enabled: false, minNights: null },
      ],
      hostFeeRate: 0.03,
      guestFeeRate: 0.025,
      minPrice: 500,
      maxPrice: 200000,
      market: { text: "Similar flats in Kolatoli: BDT 5,200 to 7,800 a night.", min: 5200, max: 7800 },
      estimateNights: [10, 20, 25],
      highlightedNights: 20,
      example: {
        label: "Example: 7 nights, after your first 3 bookings",
        nights: [
          { categoryId: "weeknight", count: 5 },
          { categoryId: "weekend", count: 2 },
        ],
      },
    },
    verify: {
      identity: [
        { id: "nid", title: "National ID (NID)", description: "Front and back photo, or passport", icon: "id", status: "Uploaded" },
        { id: "selfie", title: "Selfie", description: "Takes 30 seconds on your phone", icon: "selfie", status: "Done" },
        { id: "phone", title: "Phone number", description: "01711-XXX678 · guests can call after booking", icon: "phone", status: "Verified" },
      ],
      documents: [
        { id: "nid_front", label: "NID front", uploaded: true },
        { id: "nid_back", label: "NID back", uploaded: true },
      ],
      note: 'Your NID stays private. Only our verification team sees it. Guests see a "Verified host" badge.',
    },
    review: {
      area: "Kolatoli, Cox's Bazar",
      score: 78,
      scoreLabel: "Good",
      scoreNote: "Enough to go live. Add the rest later to reach 90 and above.",
      task: { title: "Check the Bangla description", points: "+4 points", step: "photos" },
      defaults: [
        { id: "booking", icon: "booking", title: "Booking", value: "Book now · Moderate cancellation", href: "/host/listings" },
        { id: "times", icon: "time", title: "Check-in and check-out", value: "From 2:00 pm · out by 12:00 pm", href: "/host/listings" },
        { id: "rules", icon: "rules", title: "House rules", value: "No smoking inside · no parties · pets ask first", href: "/host/listings" },
        { id: "extras", icon: "extras", title: "Extras", value: "Breakfast, pick-up · none yet", href: "/host/listings" },
      ],
    },
  };
}

export function statusFor(draft: ListingDraft): ListingStatus {
  const price = draft.values.prices[0]?.price ?? 0;
  return {
    draftId: draft.id,
    status: draft.status,
    title: draft.values.kind === "hotel" ? draft.values.hotel.name : draft.values.title,
    summary: `${draft.values.area.split(",")[0] ?? draft.values.area} · BDT ${price.toLocaleString("en-IN")} a night`,
    hostFirstName: firstName,
    liveText: "Guests can now find and book your sea-view flat near Laboni Beach.",
    timeline: [
      { title: "Listing finished", meta: "21 Nov", state: "done" },
      { title: "Sent for review", meta: "Today, 4:12 pm", state: "done" },
      { title: "Team check", meta: "Photos and NID · usually within 24 hours", state: "now" },
      { title: "Live on Stayverz", meta: "We will send you an SMS and an email", state: "next" },
    ],
    whileYouWait: [
      { icon: "calendar", title: "Open your calendar", text: "Block nights you are not free", action: "Set up", href: "/host/calendar" },
      { icon: "link", title: "Connect other booking sites", text: "Two-way sync, so a night is never sold twice", action: "Connect", href: "/host/calendar/sync" },
      { icon: "phone", title: "Get the host app", text: "Accept bookings and reply to guests", action: "Send link", href: null },
    ],
    fixNote: {
      title: "If something needs fixing",
      text: "We show you exactly what to change. You fix it here, and the second check takes under 2 hours. Everything else stays saved.",
    },
    welcomeVideo: { src: null, captionsSrc: null, duration: "1:30" },
  };
}
