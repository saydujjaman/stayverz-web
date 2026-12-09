import "server-only";

import type { ListingConfig } from "@/types/admin";

const on = (value: string, label: string) => ({ value, label, enabled: true });

/** Development defaults, matching the options the Host Journey sample data offers today. */
export const DEFAULT_LISTING_CONFIG: ListingConfig = {
  homeTypes: [on("flat", "Flat"), on("private_room", "Private room"), on("studio", "Studio room"), on("duplex", "Duplex"), on("farmhouse", "Farmhouse")],
  propertyTypes: [on("hotel", "Hotel"), on("resort", "Resort"), on("guest_house", "Guest house"), on("eco_resort", "Eco resort")],
  counters: [
    { name: "guests", label: "Guests", hint: "Adults and children over 2", min: 1, max: 30 },
    { name: "bedrooms", label: "Bedrooms", hint: "Rooms with a door", min: 0, max: 20 },
    { name: "beds", label: "Beds", hint: "Including sofa beds", min: 1, max: 40 },
    { name: "bathrooms", label: "Bathrooms", hint: "Private to guests", min: 1, max: 20 },
  ],
  amenityGroups: [
    {
      id: "must_haves",
      title: "Bangladesh must-haves",
      options: [on("generator", "Generator backup"), on("ips", "IPS backup"), on("lift", "Lift"), on("guard", "Security guard"), on("cctv", "CCTV in common areas"), on("water_filter", "Water filter"), on("line_gas", "Line gas"), on("parking", "Parking")],
    },
    {
      id: "comfort",
      title: "Comfort",
      options: [on("ac", "Air conditioning"), on("wifi", "Wi-Fi"), on("hot_water", "Hot water"), on("kitchen", "Kitchen"), on("washing_machine", "Washing machine"), on("smart_tv", "Smart TV"), on("workspace", "Workspace")],
    },
  ],
  houseRules: [on("no_smoking", "No smoking inside"), on("no_parties", "No parties"), on("pets_ask", "Pets ask first"), { value: "quiet_hours", label: "Quiet hours after 10 pm", enabled: false }],
  pricing: {
    minPrice: 500,
    maxPrice: 200000,
    discounts: [
      { id: "new_listing", percent: 20, title: "New listing deal", description: "Your first 3 bookings. Ends by itself.", minNights: null, enabledByDefault: true, available: true },
      { id: "monthly", percent: 20, title: "Monthly stay", description: "28 nights or more", minNights: 28, enabledByDefault: true, available: true },
      { id: "weekly", percent: 10, title: "Weekly stay", description: "7 nights or more", minNights: 7, enabledByDefault: true, available: true },
      { id: "trio", percent: 5, title: "Trio discount", description: "3 nights or more", minNights: 3, enabledByDefault: true, available: true },
      { id: "last_minute", percent: 5, title: "Last minute", description: "Booked 7 days or less before arrival", minNights: null, enabledByDefault: false, available: true },
    ],
  },
  media: { minPhotos: 5, maxPhotos: 40, maxFileMb: 15, titleMax: 60, descriptionMax: 1000 },
  locations: [
    { district: "Cox's Bazar", areas: ["Kolatoli", "Sugandha", "Inani", "Laboni"], enabled: true },
    { district: "Dhaka", areas: ["Gulshan", "Banani", "Dhanmondi", "Uttara"], enabled: true },
    { district: "Sylhet", areas: ["Sreemangal", "Jaflong", "Zindabazar"], enabled: true },
    { district: "Chattogram", areas: ["Agrabad", "Patenga"], enabled: true },
    { district: "Bandarban", areas: ["Nilgiri", "Thanchi"], enabled: false },
  ],
  customFields: [
    { id: "floor", label: "Which floor is the place on?", help: "Guests with elderly parents ask this often.", type: "number", step: "place", required: false, options: [], enabled: true },
    { id: "women_safe", label: "Is the building women-safe?", help: "A guard at the gate and CCTV in common areas count.", type: "boolean", step: "amenities", required: false, options: [], enabled: true },
  ],
  updatedAt: "2026-12-01T10:00:00+06:00",
  updatedBy: null,
};
