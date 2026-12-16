import "server-only";

/*
 * File: services/stayverz/bookings.ts — the admin console's Reservations area on the Stayverz API (web Sprint 5).
 *
 * Why: the bookings list, a booking's page and the two things staff do most — cancel and change dates — move from
 * sample data to the real API. The list fills the console's `reservations` contract (services/admin-contract.ts), so
 * other screens (a member's bookings tab) keep working; the booking page reads a richer live view, and cancelling
 * or changing always shows the API's own preview of the money first.
 *
 * API endpoints used:
 *   GET  /v1/admin/bookings                          list: search, status / group, host, guest, listing, dates, sort
 *   GET  /v1/admin/bookings/:id                      one booking + contacts, payments, refunds, earning, changes
 *   GET  /v1/admin/bookings/:id/cancel-preview       refund for onBehalfOf = stayverz | guest | host
 *   POST /v1/admin/bookings/:id/cancel               { reason, onBehalfOf }
 *   POST /v1/admin/bookings/preview                  web Sprint 12: book for a guest — checks and price, no booking
 *   POST /v1/admin/bookings                          web Sprint 12: book for a guest { …, reason }
 *   POST /v1/admin/bookings/:id/record-payment       web Sprint 12: a payment taken outside the app { reference, amountPaisa }
 *   GET  /v1/admin/bookings/:id/changes/preview      revised charges for new dates / guests
 *   POST /v1/admin/bookings/:id/changes              { checkIn?, checkOut?, guests?, reason }
 *
 * Mapping to the console's words (the sample-data screens know five statuses; the live screens show the API's own):
 *   status   requested, pending_payment, on_hold_verification → pending · confirmed, in_progress → confirmed ·
 *            completed, review_closed → completed · cancelled, expired, no_show → cancelled · declined → declined
 *   payment  unpaid → pending · paid, refund_pending → paid · refunded → refunded · partly_refunded → partially_refunded
 *   money    paisa → taka
 * Not live yet: booking for a guest, and the sample screens' "mark paid / failed" (hidden while bookings are live).
 */
import { apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { IsoDate } from "@/lib/dates/iso-date";
import type { AdminService } from "@/services/admin-contract";
import type { AdminReservation, BookingProblem, BookingQuote, GuestBookingRequest, ListQuery, Page, PaymentStatus, ReservationStatus } from "@/types/admin";
import { bool, list, num, obj, str, strOrNull, taka, type Json } from "./parse";

type ReservationsService = AdminService["reservations"];

const STATUS_FROM_API: Record<string, ReservationStatus> = {
  requested: "pending",
  pending_payment: "pending",
  on_hold_verification: "pending",
  confirmed: "confirmed",
  in_progress: "confirmed",
  completed: "completed",
  review_closed: "completed",
  cancelled: "cancelled",
  expired: "cancelled",
  no_show: "cancelled",
  declined: "declined",
};
const PAYMENT_FROM_API: Record<string, PaymentStatus> = {
  unpaid: "pending",
  paid: "paid",
  refund_pending: "paid",
  refunded: "refunded",
  partly_refunded: "partially_refunded",
};
/** The console's sort keys the API knows (others fall back to newest first). */
const SORTS = new Set(["code", "guestName", "checkIn", "total", "createdAt"]);

/** Who staff cancel for: Stayverz and the host refund everything; the guest follows the cancellation policy. */
export type CancelFor = "stayverz" | "guest" | "host";

/** A list row as the console's AdminReservation, plus the API's own status and payment words. */
function toReservation(row: unknown): AdminReservation {
  const b = obj(row);
  const listing = obj(b.listing);
  const host = obj(b.host);
  const guest = obj(b.guest);
  const status = str(b.status);
  const payment = str(b.payment);
  const subtotal = taka(b.subtotalPaisa);
  const commission = b.commissionPaisa == null ? 0 : taka(b.commissionPaisa);
  return {
    id: str(b.id),
    code: str(b.code),
    listingId: str(listing.id),
    listingTitle: str(listing.title),
    hostId: str(host.id),
    hostName: str(host.displayName),
    guestId: str(guest.id),
    guestName: str(guest.displayName),
    checkIn: str(b.checkIn) as IsoDate,
    checkOut: str(b.checkOut) as IsoDate,
    nights: num(b.nights, 1),
    guests: num(b.guests, 1),
    status: STATUS_FROM_API[status] ?? "pending",
    paymentStatus: PAYMENT_FROM_API[payment] ?? "pending",
    subtotal,
    discount: taka(b.discountPaisa),
    serviceFee: taka(b.guestServiceFeePaisa),
    total: taka(b.totalPaisa),
    commission,
    // before payment there is no earning yet: show what the host would get after commission
    hostPayout: b.hostPayoutPaisa == null ? subtotal - commission : taka(b.hostPayoutPaisa),
    couponCode: strOrNull(b.couponCode),
    createdAt: str(b.createdAt),
    liveStatus: status,
    livePayment: payment,
    listingCity: strOrNull(listing.city),
    openChange: bool(b.openChange),
  };
}

/** Console list query → API query string. */
function toApiQuery(query: ListQuery): Record<string, string | number> {
  const q: Record<string, string | number> = { page: query.page, pageSize: query.pageSize };
  if (query.status) q.status = query.status;
  if (query.q) q.q = query.q;
  if (query.hostId) q.hostId = query.hostId;
  if (query.guestId) q.guestId = query.guestId;
  if (query.listingId) q.listingId = query.listingId;
  if (query.from) q.from = query.from;
  if (query.to) q.to = query.to;
  if (query.sort && SORTS.has(query.sort)) q.sort = query.sort;
  if (query.dir) q.dir = query.dir;
  return q;
}

/** One page of bookings and how many each API status has with the same filters (for the tabs). */
export async function liveBookingsPage(query: ListQuery): Promise<Page<AdminReservation> & { counts: Record<string, number> }> {
  const body = obj(await apiRequest("/v1/admin/bookings", { query: toApiQuery(query) }));
  const counts = Object.fromEntries(Object.entries(obj(body.counts)).map(([key, value]) => [key, num(value)]));
  return { items: list(body.items).map(toReservation), total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize), counts };
}

// ───────────────────────── one booking ─────────────────────────

export interface LivePerson {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  identityVerified: boolean;
  status: string;
}

export interface LiveBookingMoney {
  nightsTotal: number;
  cleaningFee: number;
  extraGuestFee: number;
  extraFees: number;
  hostDiscount: number;
  subtotal: number;
  serviceFee: number;
  platformDiscount: number;
  total: number;
  creditApplied: number;
  giftCardApplied: number;
  amountDue: number;
}

export interface LiveBooking {
  id: string;
  code: string;
  status: string;
  instant: boolean;
  listing: { id: string; title: string; kind: string; city: string | null; hotelTitle: string | null };
  place: { district: string | null; area: string | null; city: string | null; addressLine: string | null };
  checkIn: IsoDate;
  checkOut: IsoDate;
  checkInAt: string;
  checkOutAt: string;
  nights: number;
  guests: number;
  party: { adults: number | null; children: number; infants: number; pets: number };
  units: number;
  guest: LivePerson | null;
  host: LivePerson | null;
  guestMessage: string | null;
  cancellationPolicy: string | null;
  ratePlan: string;
  money: LiveBookingMoney;
  couponCode: string | null;
  payment: string;
  paidAt: string | null;
  refunded: number;
  earning: { gross: number; commission: number; commissionPercent: number; net: number; status: string; dueAt: string } | null;
  payments: { id: string; purpose: string; provider: string; method: string | null; status: string; amount: number; refunded: number; reference: string | null; failureReason: string | null; at: string; recordedBy: string | null }[];
  refunds: { id: string; reason: string; status: string; amount: number; note: string | null; lastError: string | null; at: string; completedAt: string | null; completedBy: string | null }[];
  changes: { id: string; code: string; status: string; requestedRole: string; requestedBy: string | null; checkIn: IsoDate; checkOut: IsoDate; guests: number; message: string | null; guestDelta: number; hostDelta: number; at: string }[];
  followUps: { id: string; kind: string; note: string | null; at: string }[];
  cancellation: { at: string; by: string | null; reason: string | null; refundDue: number | null; staffName: string | null } | null;
  events: { from: string | null; to: string; by: string | null; note: string | null; at: string }[];
  waitingForVerification: boolean;
  requestExpiresAt: string | null;
  holdExpiresAt: string | null;
  createdAt: string;
  staff: { canCancel: boolean; canChange: boolean; changeBlockedBy: string | null };
}

function person(value: unknown): LivePerson | null {
  const p = obj(value);
  if (!p.id) return null;
  return { id: str(p.id), displayName: str(p.displayName), email: strOrNull(p.email), phone: strOrNull(p.phone), identityVerified: bool(p.identityVerified), status: str(p.status) };
}

/** Name of the staff member (or person) an API reference points at. */
const nameOf = (value: unknown) => (value == null ? null : strOrNull(obj(value).displayName));

function toLiveBooking(raw: Json): LiveBooking {
  const listing = obj(raw.listing);
  const place = obj(raw.place);
  const price = obj(raw.price);
  const party = obj(raw.party);
  const earning = raw.earning ? obj(raw.earning) : null;
  const cancellation = raw.cancellation ? obj(raw.cancellation) : null;
  const staff = obj(raw.staff);
  const checkIn = str(raw.checkIn) as IsoDate;
  const checkOut = str(raw.checkOut) as IsoDate;
  return {
    id: str(raw.id),
    code: str(raw.code),
    status: str(raw.status),
    instant: bool(raw.instant),
    listing: { id: str(listing.id), title: str(listing.title), kind: str(listing.kind), city: strOrNull(listing.city), hotelTitle: listing.hotel ? strOrNull(obj(listing.hotel).title) : null },
    place: { district: strOrNull(place.district), area: strOrNull(place.area), city: strOrNull(place.city), addressLine: strOrNull(place.addressLine) },
    checkIn,
    checkOut,
    checkInAt: str(raw.checkInAt),
    checkOutAt: str(raw.checkOutAt),
    nights: Math.max(1, Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000) || 1),
    guests: num(raw.guests, 1),
    party: { adults: party.adults == null ? null : num(party.adults), children: num(party.children), infants: num(party.infants), pets: num(party.pets) },
    units: num(raw.units, 1),
    // the booking view's own guest has no contacts; the staff extras add them
    guest: person(raw.guestContact) ?? person(raw.guest),
    host: person(raw.host),
    guestMessage: strOrNull(raw.guestMessage),
    cancellationPolicy: strOrNull(raw.cancellationPolicy),
    ratePlan: str(raw.ratePlan, "standard"),
    money: {
      nightsTotal: taka(price.nightsTotalPaisa),
      cleaningFee: taka(price.cleaningFeePaisa),
      extraGuestFee: taka(price.extraGuestFeePaisa),
      extraFees: taka(price.extraFeesPaisa),
      hostDiscount: taka(price.hostDiscountPaisa),
      subtotal: taka(price.subtotalPaisa),
      serviceFee: taka(price.guestServiceFeePaisa),
      platformDiscount: taka(price.platformDiscountPaisa),
      total: taka(price.totalPaisa),
      creditApplied: taka(price.creditAppliedPaisa),
      giftCardApplied: taka(price.giftCardAppliedPaisa),
      amountDue: taka(price.amountDuePaisa),
    },
    couponCode: strOrNull(raw.couponCode),
    payment: str(raw.payment, "unpaid"),
    paidAt: strOrNull(raw.paidAt),
    refunded: taka(raw.refundedPaisa),
    earning: earning
      ? { gross: taka(earning.grossPaisa), commission: taka(earning.commissionPaisa), commissionPercent: num(earning.commissionBp) / 100, net: taka(earning.netPaisa), status: str(earning.status), dueAt: str(earning.dueAt) }
      : null,
    payments: list(raw.payments).map((item) => {
      const p = obj(item);
      return {
        id: str(p.id), purpose: str(p.purpose), provider: str(p.provider), method: strOrNull(p.method), status: str(p.status), amount: taka(p.amountPaisa), refunded: taka(p.refundedPaisa),
        reference: strOrNull(p.reference), failureReason: strOrNull(p.failureReason), at: str(p.succeededAt) || str(p.createdAt), recordedBy: nameOf(p.recordedBy),
      };
    }),
    refunds: list(raw.refunds).map((item) => {
      const r = obj(item);
      return { id: str(r.id), reason: str(r.reason), status: str(r.status), amount: taka(r.amountPaisa), note: strOrNull(r.note), lastError: strOrNull(r.lastError), at: str(r.createdAt), completedAt: strOrNull(r.completedAt), completedBy: nameOf(r.completedBy) };
    }),
    changes: list(raw.changes).map((item) => {
      const c = obj(item);
      return {
        id: str(c.id), code: str(c.code), status: str(c.status), requestedRole: str(c.requestedRole), requestedBy: nameOf(c.requestedBy),
        checkIn: str(c.checkIn) as IsoDate, checkOut: str(c.checkOut) as IsoDate, guests: num(c.guests), message: strOrNull(c.message),
        guestDelta: taka(c.guestDeltaPaisa), hostDelta: taka(c.hostDeltaPaisa), at: str(c.createdAt),
      };
    }),
    followUps: list(raw.followUps).map((item) => {
      const f = obj(item);
      return { id: str(f.id), kind: str(f.kind), note: strOrNull(f.note), at: str(f.createdAt) };
    }),
    cancellation: cancellation
      ? { at: str(cancellation.at), by: strOrNull(cancellation.by), reason: strOrNull(cancellation.reason), refundDue: cancellation.refundDuePaisa == null ? null : taka(cancellation.refundDuePaisa), staffName: nameOf(raw.cancelledBy) }
      : null,
    events: list(raw.events).map((item) => {
      const e = obj(item);
      return { from: strOrNull(e.from), to: str(e.to), by: strOrNull(e.by), note: strOrNull(e.note), at: str(e.at) };
    }),
    waitingForVerification: bool(raw.waitingForVerification),
    requestExpiresAt: strOrNull(raw.requestExpiresAt),
    holdExpiresAt: strOrNull(raw.holdExpiresAt),
    createdAt: str(raw.createdAt),
    staff: { canCancel: bool(staff.canCancel), canChange: bool(staff.canChange), changeBlockedBy: strOrNull(staff.changeBlockedBy) },
  };
}

/** One booking for its page; null when there is no such booking. */
export async function liveBookingDetail(id: string): Promise<LiveBooking | null> {
  try {
    return toLiveBooking(obj(await apiRequest(`/v1/admin/bookings/${encodeURIComponent(id)}`)));
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

// ───────────────────────── cancel and change (preview first) ─────────────────────────

export interface CancelPreview {
  canCancel: boolean;
  policy: string | null;
  paid: number;
  refund: number;
  refundPercent: number;
  hoursBeforeCheckIn: number;
  unpaidBalanceCancelled: number;
  total: number;
}

export async function cancelPreview(id: string, onBehalfOf: CancelFor): Promise<CancelPreview> {
  const p = obj(await apiRequest(`/v1/admin/bookings/${encodeURIComponent(id)}/cancel-preview`, { query: { onBehalfOf } }));
  return {
    canCancel: bool(p.canCancel),
    policy: strOrNull(p.policy),
    paid: taka(p.paidPaisa),
    refund: taka(p.refundPaisa),
    refundPercent: num(p.refundPercent),
    hoursBeforeCheckIn: num(p.hoursBeforeCheckIn),
    unpaidBalanceCancelled: taka(p.unpaidBalanceCancelledPaisa),
    total: taka(p.totalPaisa),
  };
}

export async function cancelBooking(id: string, reason: string, onBehalfOf: CancelFor): Promise<void> {
  await apiRequest(`/v1/admin/bookings/${encodeURIComponent(id)}/cancel`, { method: "POST", body: { reason, onBehalfOf } });
}

export interface ChangeSide {
  checkIn: IsoDate;
  checkOut: IsoDate;
  guests: number;
  subtotal: number;
  serviceFee: number;
  total: number;
  hostPayout: number;
}

export interface ChangePreview {
  before: ChangeSide;
  after: ChangeSide;
  guestDelta: number;
  hostDelta: number;
  /** none | guest_pays (a paid booking gets dearer: the guest pays the difference first) | refund */
  settlement: string;
  openChangeCode: string | null;
}

const side = (value: unknown): ChangeSide => {
  const s = obj(value);
  return { checkIn: str(s.checkIn) as IsoDate, checkOut: str(s.checkOut) as IsoDate, guests: num(s.guests), subtotal: taka(s.subtotalPaisa), serviceFee: taka(s.guestServiceFeePaisa), total: taka(s.totalPaisa), hostPayout: taka(s.hostPayoutPaisa) };
};

export interface ChangeInput {
  checkIn?: string;
  checkOut?: string;
  guests?: number;
}

export async function changePreview(id: string, input: ChangeInput): Promise<ChangePreview> {
  const query: Record<string, string | number> = {};
  if (input.checkIn) query.checkIn = input.checkIn;
  if (input.checkOut) query.checkOut = input.checkOut;
  if (input.guests) query.guests = input.guests;
  const p = obj(await apiRequest(`/v1/admin/bookings/${encodeURIComponent(id)}/changes/preview`, { query }));
  return { before: side(p.before), after: side(p.after), guestDelta: taka(p.guestDeltaPaisa), hostDelta: taka(p.hostDeltaPaisa), settlement: str(p.settlement, "none"), openChangeCode: strOrNull(p.openChangeCode) };
}

export async function changeBooking(id: string, input: ChangeInput, reason: string): Promise<void> {
  await apiRequest(`/v1/admin/bookings/${encodeURIComponent(id)}/changes`, { method: "POST", body: { ...input, reason } });
}

// ───────────────────────── the console contract ─────────────────────────

/** Booking for a guest and the sample screens' payment buttons are not on the API yet. */
const notYet = async (): Promise<never> => {
  throw new ApiError("conflict", "", 409, {}, "BOOKING_ACTION_NOT_AVAILABLE");
};

/** The `reservations` part of the console contract, on the Stayverz API. */
export const stayverzReservations: ReservationsService = {
  async list(query) {
    const { items, total, page, pageSize } = await liveBookingsPage(query);
    return { items, total, page, pageSize };
  },
  async get(id) {
    const b = await liveBookingDetail(id);
    if (!b) return null;
    return {
      id: b.id, code: b.code, listingId: b.listing.id, listingTitle: b.listing.title, hostId: b.host?.id ?? "", hostName: b.host?.displayName ?? "",
      guestId: b.guest?.id ?? "", guestName: b.guest?.displayName ?? "", checkIn: b.checkIn, checkOut: b.checkOut, nights: b.nights, guests: b.guests,
      status: STATUS_FROM_API[b.status] ?? "pending", paymentStatus: PAYMENT_FROM_API[b.payment] ?? "pending",
      subtotal: b.money.subtotal, discount: b.money.hostDiscount + b.money.platformDiscount, serviceFee: b.money.serviceFee, total: b.money.total,
      commission: b.earning?.commission ?? 0, hostPayout: b.earning?.net ?? b.money.subtotal, couponCode: b.couponCode, createdAt: b.createdAt,
      liveStatus: b.status, livePayment: b.payment,
    };
  },
  setStatus: notYet,
  quote: notYet,
  createForGuest: notYet,
  setPayment: notYet,
};

// ───────────────────────── web Sprint 12: staff book for a guest ─────────────────────────

/** API problem codes → the console's booking problems (shown in the wizard's dates step). */
const PROBLEMS: Record<string, BookingProblem> = {
  guest_inactive: "guest_inactive",
  guest_is_host: "not_guest",
  listing_unavailable: "not_bookable",
  not_bookable: "not_bookable",
  pets_not_allowed: "pets_not_allowed",
  guests: "too_many_guests",
  stay_not_allowed: "dates",
  unavailable: "unavailable",
  use_time_slot: "use_time_slot",
  one_day_only: "one_day_only",
  extras: "not_bookable",
  coupon: "coupon",
};

/** What the API needs from the wizard's request: adults + children = guests. */
function stayBody(request: GuestBookingRequest) {
  return {
    guestId: request.guestId,
    listingId: request.listingId,
    checkIn: request.checkIn,
    checkOut: request.checkOut,
    guests: request.adults + request.children,
    adults: request.adults,
    children: request.children,
  };
}

/** Checks and prices booking these dates for the guest, without booking (money in taka, as the console shows it). */
export async function staffBookingPreview(request: GuestBookingRequest): Promise<BookingQuote> {
  const body = obj(await apiRequest("/v1/admin/bookings/preview", { method: "POST", body: stayBody(request) }));
  const problems = list(body.problems).map((p) => obj(p));
  const q = body.quote ? obj(body.quote) : null;
  const nights = q ? list(q.nights).map((n) => ({ date: str(obj(n).date) as IsoDate, price: taka(obj(n).pricePaisa) })) : [];
  const subtotal = q ? num(q.subtotalPaisa) : 0;
  const fee = q ? num(q.guestServiceFeePaisa) : 0;
  // dates the calendar says are taken (the API lists them with the "unavailable" problem)
  const conflicts = problems.filter((p) => str(p.code) === "unavailable").flatMap((p) => list(p.messages).map((m) => str(m))).filter((m) => /^\d{4}-\d{2}-\d{2}$/.test(m)) as IsoDate[];
  return {
    nights: q ? num(q.nightCount) : 0,
    nightly: nights,
    nightsTotal: q ? taka(q.nightsTotalPaisa) : 0,
    cleaningFee: q ? taka(q.cleaningFeePaisa) : 0,
    extraGuestFee: q ? taka(q.extraGuestFeePaisa) + taka(q.extraFeesPaisa) : 0,
    discount: q ? taka(q.hostDiscountPaisa) + taka(q.platformDiscountPaisa) : 0,
    serviceFee: taka(fee),
    serviceFeeRate: subtotal ? fee / subtotal : 0,
    total: q ? taka(q.totalPaisa) : 0,
    commission: q ? taka(q.commissionPaisa) : 0,
    hostPayout: q ? taka(q.hostPayoutPaisa) : 0,
    conflicts,
    problems: [...new Set(problems.map((p) => PROBLEMS[str(p.code)] ?? "not_bookable"))],
    // what the guest or the listing lacks, in the API's words (shown under the problems)
    details: problems.filter((p) => str(p.code) !== "unavailable").flatMap((p) => list(p.messages).map((m) => str(m))),
    instant: bool(body.instant),
    instantBookMissing: list(body.instantBookMissing).map((m) => str(m)),
    holdMinutes: body.holdMinutes === null || body.holdMinutes === undefined ? null : num(body.holdMinutes),
  };
}

/** Books for the guest; returns the new booking's id, code, status and what is still to pay (paisa). */
export async function staffBookingCreate(request: GuestBookingRequest, reason: string): Promise<{ id: string; code: string; status: string; amountDuePaisa: number }> {
  const body = obj(
    await apiRequest("/v1/admin/bookings", {
      method: "POST",
      body: { ...stayBody(request), reason, ...(request.specialRequests ? { message: request.specialRequests } : {}) },
    }),
  );
  return { id: str(body.id), code: str(body.code), status: str(body.status), amountDuePaisa: num(obj(body.price).amountDuePaisa) };
}

/** Records a payment taken outside the app (cash at the office, a bank transfer staff checked). */
export async function recordStaffPayment(id: string, reference: string, amountPaisa: number): Promise<void> {
  await apiRequest(`/v1/admin/bookings/${encodeURIComponent(id)}/record-payment`, { method: "POST", body: { reference, amountPaisa } });
}
