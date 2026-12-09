import "server-only";

import { addDays, type IsoDate } from "@/lib/dates/iso-date";
import { samplePhoto } from "@/mocks/host/photos";
import type {
  ApprovalProcess,
  ApprovalRequest,
  Claim,
  GiftCard,
  LoyaltySettings,
  Provider,
  Referral,
  ReferralRule,
  ServiceCategory,
  ServiceItem,
  Wallet,
  WalletEntry,
} from "@/types/admin-ops";
import * as db from "./seed";

/* Development sample data for the admin operations screens, linked to the main seed (users, reservations, payouts). */

const day = (offset: number): IsoDate => addDays(db.TODAY, offset);
const at = (offset: number, hour = 11) => `${day(offset)}T${String(hour).padStart(2, "0")}:15:00+06:00`;
const photo = (path: string) => samplePhoto(path) ?? "";
const SEEDED = "2026-12-01T10:00:00+06:00";

const hosts = db.users.filter((user) => user.role === "host");
const guests = db.users.filter((user) => user.role === "guest");
const person = (user: { id: string; name: string } | undefined) => ({ id: user?.id ?? "unknown", name: user?.name ?? "—" });

export const processes: ApprovalProcess[] = [
  {
    id: "host_payout",
    enabled: true,
    steps: [
      { id: "review", name: "Finance review", approverRole: "admin", minAmount: 0, actions: ["recommend", "approve", "send_back", "reject"] },
      { id: "second", name: "Second approver (above 50,000)", approverRole: "super_admin", minAmount: 50000, actions: ["approve", "send_back", "reject"] },
    ],
    updatedAt: SEEDED,
    updatedBy: null,
  },
  { id: "refund", enabled: true, steps: [{ id: "review", name: "Refund approval", approverRole: "admin", minAmount: 0, actions: ["approve", "send_back", "reject"] }], updatedAt: SEEDED, updatedBy: null },
  {
    id: "damage_payout",
    enabled: true,
    steps: [
      { id: "review", name: "Trust & safety review", approverRole: "admin", minAmount: 0, actions: ["recommend", "approve", "send_back", "reject"] },
      { id: "fund", name: "Fund approval (Super Admin)", approverRole: "super_admin", minAmount: 0, actions: ["approve", "send_back", "reject"] },
    ],
    updatedAt: SEEDED,
    updatedBy: null,
  },
  { id: "referral_cashout", enabled: true, steps: [{ id: "review", name: "Referral cash-out review", approverRole: "admin", minAmount: 0, actions: ["approve", "send_back", "reject"] }], updatedAt: SEEDED, updatedBy: null },
  {
    id: "adjustment",
    enabled: true,
    steps: [
      { id: "review", name: "Finance review", approverRole: "admin", minAmount: 0, actions: ["approve", "send_back", "reject"] },
      { id: "second", name: "Super Admin (above 10,000)", approverRole: "super_admin", minAmount: 10000, actions: ["approve", "send_back", "reject"] },
    ],
    updatedAt: SEEDED,
    updatedBy: null,
  },
];

const finance = { id: "adm_finance", name: "Zahid Karim", role: "admin" as const };
const pendingPayouts = db.payouts.filter((payout) => payout.status === "pending");

export const approvals: ApprovalRequest[] = pendingPayouts.slice(0, 3).map((payout, index) => {
  const steps = processes[0]!.steps.filter((step) => payout.amount >= step.minAmount);
  return {
    id: `apr_seed_${index + 1}`,
    code: `APR-${2400 + index}`,
    process: "host_payout",
    title: `Payout to ${payout.hostName}`,
    amount: payout.amount,
    payee: { id: payout.hostId, name: payout.hostName },
    subjectId: payout.id,
    initiator: finance,
    createdAt: at(-1 - index, 10),
    status: "pending",
    steps,
    stepIndex: 0,
    history: [{ id: `ape_seed_${index}`, at: at(-1 - index, 10), actor: finance, action: "initiated", stepName: null, comment: "Daily payout run" }],
    payment: null,
  };
});

const referralHost = hosts[2];
approvals.push({
  id: "apr_seed_cashout",
  code: "APR-2410",
  process: "referral_cashout",
  title: `Referral cash-out for ${referralHost?.name ?? "host"}`,
  amount: 3750,
  payee: person(referralHost),
  subjectId: null,
  initiator: person(referralHost),
  createdAt: at(-2, 16),
  status: "pending",
  steps: processes[3]!.steps,
  stepIndex: 0,
  history: [{ id: "ape_seed_cashout", at: at(-2, 16), actor: person(referralHost), action: "initiated", stepName: null, comment: "Cash-out to bKash 01711-XXX204 (requested in the host app)" }],
  payment: null,
});

const completed = db.reservations.filter((reservation) => reservation.status === "completed");

function claim(index: number, kind: Claim["kind"], amount: number, response: Claim["guestResponse"], status: Claim["status"], filedOffset: number, description: string): Claim {
  const reservation = completed[index] ?? db.reservations[index]!;
  const filed = at(filedOffset, 12);
  return {
    id: `clm_seed_${index}`,
    code: `CLM-${5100 + index}`,
    kind,
    reservationId: reservation.id,
    reservationCode: reservation.code,
    listingId: reservation.listingId,
    listingTitle: reservation.listingTitle,
    guest: { id: reservation.guestId, name: reservation.guestName },
    host: { id: reservation.hostId, name: reservation.hostName },
    requestedAmount: amount,
    description,
    filedAt: filed,
    checkOut: reservation.checkOut,
    guestRespondBy: at(filedOffset + 1, 12),
    decideBy: at(filedOffset + 14, 12),
    guestResponse: response,
    guestStatement: response === "disputed" ? "The stain was already there when we arrived. We sent a photo to the host on day one." : response === "accepted" ? "Sorry about that, I agree to pay." : "",
    evidence: [
      { id: `ev_${index}_1`, name: "living-room.jpg", kind: "image", url: photo("listings/living-room.jpg") },
      { id: `ev_${index}_2`, name: "receipt.pdf", kind: "pdf", url: "" },
    ],
    status,
    decision: null,
    notes: [],
    history: [{ id: `che_${index}`, at: filed, actor: { id: reservation.hostId, name: reservation.hostName }, action: "initiated", stepName: null, comment: description }],
  };
}

export const claims: Claim[] = [
  claim(0, "damage", 3000, "disputed", "under_review", -3, "Broken glass table in the living room."),
  claim(1, "damage", 8000, "no_response", "escalated", -5, "Sofa fabric burned; replacement quote attached."),
  claim(2, "money_request", 1200, "awaiting", "awaiting_guest", 0, "Two extra guests stayed one night."),
  claim(3, "complaint", 0, "awaiting", "under_review", -1, "Guest reports no hot water for two days."),
  claim(4, "damage", 2500, "accepted", "under_review", -2, "Curtain rail pulled off the wall."),
];

export const rules: ReferralRule[] = [
  { direction: "guest_guest", enabled: true, referrer: { type: "fixed", value: 250 }, referee: { type: "fixed", value: 250 }, qualifyingBookings: 1, capPerReferee: 250, validityDays: 365, updatedAt: SEEDED, updatedBy: null },
  { direction: "guest_host", enabled: true, referrer: { type: "pct_commission", value: 5 }, referee: { type: "pct_commission", value: 5 }, qualifyingBookings: 3, capPerReferee: 10000, validityDays: 365, updatedAt: SEEDED, updatedBy: null },
  { direction: "host_guest", enabled: true, referrer: { type: "fixed", value: 250 }, referee: { type: "fixed", value: 250 }, qualifyingBookings: 1, capPerReferee: 250, validityDays: 365, updatedAt: SEEDED, updatedBy: null },
  { direction: "host_host", enabled: true, referrer: { type: "pct_commission", value: 5 }, referee: { type: "pct_commission", value: 5 }, qualifyingBookings: 3, capPerReferee: 10000, validityDays: 365, updatedAt: SEEDED, updatedBy: null },
];

export const referrals: Referral[] = Array.from({ length: 14 }, (_, index) => {
  const referrerIsHost = index % 3 === 0;
  const refereeIsHost = index % 4 === 1;
  const referrer = referrerIsHost ? hosts[index % hosts.length] : guests[index % guests.length];
  const referee = refereeIsHost ? hosts[(index + 3) % hosts.length] : guests[(index + 5) % guests.length];
  const direction = `${referrerIsHost ? "host" : "guest"}_${refereeIsHost ? "host" : "guest"}` as Referral["direction"];
  const flagged = index === 4 || index === 9;
  const status: Referral["status"] = flagged ? "flagged" : index % 5 === 2 ? "pending" : index % 7 === 3 ? "rejected" : "credited";
  const reward = refereeIsHost ? 1250 * Math.min(3, (index % 3) + 1) : 250;
  return {
    id: `ref_seed_${index}`,
    code: `${(referrer?.name ?? "USER").split(" ")[0]?.toUpperCase()}${100 + index}`,
    direction,
    referrer: person(referrer),
    referee: person(referee),
    createdAt: at(-40 + index * 2, 14),
    status,
    bookingsCounted: status === "pending" ? 0 : refereeIsHost ? Math.min(3, (index % 3) + 1) : 1,
    referrerReward: status === "rejected" ? 0 : reward,
    refereeReward: status === "rejected" ? 0 : reward,
    flags: index === 4 ? ["same_device", "same_phone"] : index === 9 ? ["same_payment"] : [],
  };
});

function entries(index: number): WalletEntry[] {
  const list: WalletEntry[] = [
    { id: `we_${index}_1`, kind: "loyalty", amount: 60 + index * 15, at: at(-60 + index, 9), expiresAt: day(300 + index), note: "1% of cash paid" },
    { id: `we_${index}_2`, kind: "referral", amount: index % 2 === 0 ? 250 : 0, at: at(-30 + index, 9), expiresAt: day(335), note: "Referral reward" },
    ...(index % 3 === 0 ? [{ id: `we_${index}_3`, kind: "refund" as const, amount: 1800, at: at(-10, 9), expiresAt: null, note: "Cancelled booking refund" }] : []),
  ];
  return list.filter((entry) => entry.amount > 0);
}

export const wallets: Wallet[] = guests.slice(0, 12).map((guest, index) => {
  const list = entries(index);
  const balances = { loyalty: 0, referral: 0, gift_card: 0, refund: 0, travel_credit: 0 };
  for (const entry of list) balances[entry.kind] += entry.amount;
  return { userId: guest.id, name: guest.name, role: "guest", balances, entries: list };
});

export const loyalty: LoyaltySettings = { earnRate: 0.01, expiryMonths: 12, maxCoverRate: 1, pointValue: 1 };

export const giftCards: GiftCard[] = [
  { id: "gc_seed_1", code: "GIFT-EID-5000", amount: 5000, balance: 5000, issuedTo: null, expiresAt: day(180), status: "active", createdAt: at(-20), createdBy: "Stayverz Admin" },
  { id: "gc_seed_2", code: "GIFT-CORP-2000", amount: 2000, balance: 650, issuedTo: person(guests[1]), expiresAt: day(90), status: "active", createdAt: at(-45), createdBy: "Stayverz Admin" },
  { id: "gc_seed_3", code: "GIFT-WINTER-1000", amount: 1000, balance: 0, issuedTo: person(guests[2]), expiresAt: day(30), status: "redeemed", createdAt: at(-80), createdBy: "Stayverz Admin" },
];

export const categories: ServiceCategory[] = [
  { id: "cat_cleaning", kind: "assistance", name: "Cleaning", nameBn: "পরিষ্কার-পরিচ্ছন্নতা", enabled: true },
  { id: "cat_cook", kind: "assistance", name: "Cook", nameBn: "রাঁধুনি", enabled: true },
  { id: "cat_driver", kind: "assistance", name: "Driver and pick-up", nameBn: "ড্রাইভার ও পিক-আপ", enabled: true },
  { id: "cat_photo", kind: "assistance", name: "Listing photography", nameBn: "লিস্টিং ফটোগ্রাফি", enabled: true },
  { id: "cat_tour", kind: "experience", name: "Guided tours", nameBn: "গাইডেড ট্যুর", enabled: true },
  { id: "cat_food", kind: "experience", name: "Food and cooking", nameBn: "খাবার ও রান্না", enabled: true },
  { id: "cat_boat", kind: "experience", name: "Boat trips", nameBn: "নৌকা ভ্রমণ", enabled: false },
];

const PROVIDERS: [string, string, string[], Provider["status"]][] = [
  ["Clean Nest BD", "Dhaka", ["cat_cleaning"], "verified"],
  ["Ruma's Kitchen", "Cox's Bazar", ["cat_cook", "cat_food"], "verified"],
  ["Sea Breeze Tours", "Cox's Bazar", ["cat_tour"], "pending"],
  ["Sylhet Tea Walks", "Sylhet", ["cat_tour"], "pending"],
  ["Quick Ride CTG", "Chattogram", ["cat_driver"], "suspended"],
  ["Frame Studio", "Dhaka", ["cat_photo"], "rejected"],
];

export const providers: Provider[] = PROVIDERS.map(([name, area, categoryIds, status], index) => ({
  id: `prv_seed_${index}`,
  name,
  email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`,
  phone: `01${7 + (index % 3)}11-XXX${300 + index}`,
  area,
  categoryIds,
  status,
  appliedAt: at(-30 + index * 3, 10),
  documents: [
    { id: `pd_${index}_1`, name: "trade-licence.pdf", kind: "pdf", url: "" },
    { id: `pd_${index}_2`, name: "nid-front.jpg", kind: "image", url: "" },
  ],
  statusReason: status === "rejected" ? "Trade licence expired" : status === "suspended" ? "Two no-show reports" : null,
}));

const SERVICES: [number, string, string, number, ServiceItem["unit"], ServiceItem["status"]][] = [
  [0, "cat_cleaning", "Turnover cleaning, 2-bedroom flat", 1500, "per_booking", "approved"],
  [1, "cat_cook", "Home-cooked Bangladeshi dinner", 900, "per_person", "approved"],
  [1, "cat_food", "Shutki market and cooking class", 2200, "per_person", "pending"],
  [2, "cat_tour", "Himchari and Inani sunset tour", 1800, "per_person", "pending"],
  [3, "cat_tour", "Sreemangal tea garden walk", 1200, "per_person", "pending"],
  [4, "cat_driver", "Airport pick-up, Chattogram", 1600, "per_booking", "suspended"],
];

export const services: ServiceItem[] = SERVICES.map(([providerIndex, categoryId, title, price, unit, status], index) => ({
  id: `svc_seed_${index}`,
  kind: categories.find((category) => category.id === categoryId)?.kind ?? "assistance",
  providerId: providers[providerIndex]!.id,
  providerName: providers[providerIndex]!.name,
  categoryId,
  title,
  price,
  unit,
  days: [0, 1, 2, 3, 4, 5, 6].filter((weekday) => (weekday + index) % 3 !== 0),
  status,
  reports: status === "suspended" ? 2 : index === 1 ? 1 : 0,
  statusReason: status === "suspended" ? "Two no-show reports" : null,
  createdAt: at(-25 + index * 2, 10),
}));
