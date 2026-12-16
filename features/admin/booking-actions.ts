"use server";

/*
 * File: features/admin/booking-actions.ts — staff book a stay for a guest ("Book for guest", /admin/reservations/new).
 *
 * Why: a guest calls Stayverz or walks in and asks staff to book for them. The wizard
 * (features/admin/components/guest-booking-wizard.tsx) picks a place and a guest, checks dates and price, takes
 * the payment status and a reason, and books. Every action needs reservations.create.
 *
 * With Reservations live (config/live-areas.ts, web Sprint 12) the actions use the Stayverz API:
 *   searchBookableListingsAction   GET  /v1/admin/listings?status=published&q=…   (live Listings service)
 *   searchGuestsAction             GET  /v1/admin/users?q=…                       (live Users service; hosts can be guests too)
 *   quoteGuestBookingAction        POST /v1/admin/bookings/preview                (checks and price, nothing booked)
 *   createGuestBookingAction       POST /v1/admin/bookings { …, reason }          (same rules as when the guest books)
 *                                  POST /v1/admin/bookings/:id/record-payment     (when staff took the payment: "paid")
 * With sample data they use the sample admin service as before.
 */
import type { AdminPermission } from "@/config/admin-permissions";
import { adminApi, adminListingsApi, adminUsersApi, isLiveArea } from "@/lib/api/admin";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { isIsoDate, type IsoDate } from "@/lib/dates/iso-date";
import { getRequestI18n } from "@/lib/i18n/server";
import { liveBookingsPage, recordStaffPayment, staffBookingCreate, staffBookingPreview } from "@/services/stayverz/bookings";
import type { AdminReservation, AuditActor, BookingProblem, BookingQuote, GuestBookingInput, GuestBookingRequest, StaffPaymentMethod, StaffPaymentStatus } from "@/types/admin";

/* Staff booking on a guest's behalf (Book for guest). Every call needs reservations.create. */

const ID = /^[a-z0-9_.:-]{1,80}$/i;
const PERMISSION: AdminPermission = "reservations.create";

export interface BookableListing {
  id: string;
  title: string;
  location: string;
  hostName: string;
  nightlyPrice: number;
  cover: string | null;
  maxGuests: number;
  minNights: number;
}

export interface GuestOption {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: string;
  bookings: number;
}

async function failed<T>(error: unknown): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  if (isApiError(error) && error.message.startsWith("booking:")) {
    const problem = error.message.slice("booking:".length);
    const known: BookingProblem[] = ["dates", "min_nights", "too_long", "too_many_guests", "unavailable", "not_bookable", "not_guest", "guest_inactive"];
    const message = known.some((item) => item === problem) ? t(`admin.booking.problem.${problem as BookingProblem}`) : t("admin.booking.paymentMove");
    return { ok: false, message };
  }
  return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
}

async function bad<T>(): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t("admin.validation.badRequest") };
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const count = (value: unknown, min: number, max: number) => (typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : null);

function readRequest(input: unknown): GuestBookingRequest | null {
  if (typeof input !== "object" || input === null) return null;
  const source = input as Record<string, unknown>;
  const listingId = text(source.listingId, 80);
  const guestId = text(source.guestId, 80);
  const checkIn = text(source.checkIn, 10);
  const checkOut = text(source.checkOut, 10);
  const adults = count(source.adults, 1, 50);
  const children = count(source.children, 0, 50);
  if (!ID.test(listingId) || !ID.test(guestId) || !isIsoDate(checkIn) || !isIsoDate(checkOut) || adults === null || children === null) return null;
  return { listingId, guestId, checkIn: checkIn as IsoDate, checkOut: checkOut as IsoDate, adults, children, specialRequests: text(source.specialRequests, 1000) };
}

export async function searchBookableListingsAction(q: string): Promise<ActionResult<BookableListing[]>> {
  try {
    await requirePermission(PERMISSION);
    // live: the Stayverz API's listings (published = approved and listed); sample: the sample listings
    const listings = isLiveArea("reservations") ? adminListingsApi() : adminApi().listings;
    const page = await listings.list({ q: text(q, 80) || undefined, status: "approved", page: 1, pageSize: 50, sort: "title", dir: "asc" });
    const items = page.items
      .filter((listing) => listing.visibility === "listed")
      .slice(0, 8)
      .map((listing) => ({ id: listing.id, title: listing.title, location: `${listing.area}, ${listing.city}`, hostName: listing.hostName, nightlyPrice: listing.nightlyPrice, cover: listing.photos[0]?.url ?? null, maxGuests: listing.guests, minNights: listing.minNights }));
    return { ok: true, data: items };
  } catch (error) {
    return failed(error);
  }
}

export async function searchGuestsAction(q: string): Promise<ActionResult<GuestOption[]>> {
  try {
    await requirePermission(PERMISSION);
    const value = text(q, 80);
    // live: anyone can stay somewhere (a host too), so the search is not limited to guests
    const live = isLiveArea("reservations");
    const users = live ? adminUsersApi() : adminApi().users;
    const page = await users.list({ q: value || undefined, role: live ? undefined : "guest", page: 1, pageSize: 8, sort: "name", dir: "asc" });
    // Exact account ID match too (the list search covers name, email and phone).
    const byId = ID.test(value) && !page.items.some((user) => user.id === value) ? await users.get(value).catch(() => null) : null;
    const found = [...(byId && (live || byId.role === "guest") ? [byId] : []), ...page.items];
    return { ok: true, data: found.map((user) => ({ id: user.id, name: user.name, email: user.email, phone: user.phone, status: user.status, bookings: user.bookingsCount })) };
  } catch (error) {
    return failed(error);
  }
}

export async function quoteGuestBookingAction(input: unknown): Promise<ActionResult<BookingQuote>> {
  const request = readRequest(input);
  if (!request) return bad();
  try {
    await requirePermission(PERMISSION);
    return { ok: true, data: isLiveArea("reservations") ? await staffBookingPreview(request) : await adminApi().reservations.quote(request) };
  } catch (error) {
    return failed(error);
  }
}

export async function createGuestBookingAction(input: unknown, reason: string): Promise<ActionResult<AdminReservation>> {
  const request = readRequest(input);
  const source = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  const methods: StaffPaymentMethod[] = ["cash", "admin_recorded"];
  const statuses: StaffPaymentStatus[] = ["pending", "paid", "failed"];
  const paymentMethod = methods.find((item) => item === source.paymentMethod);
  const paymentStatus = statuses.find((item) => item === source.paymentStatus);
  if (!request || !paymentMethod || !paymentStatus) return bad();
  if (text(reason, 500).length < 5) {
    const { t } = await getRequestI18n();
    return { ok: false, message: t("admin.validation.reasonRequired") };
  }
  try {
    const staff = await requirePermission(PERMISSION);
    if (isLiveArea("reservations")) return { ok: true, data: await createLive(request, paymentMethod, paymentStatus, text(reason, 300), { id: staff.id, name: staff.name, role: staff.role }) };
    const booking: GuestBookingInput = { ...request, paymentMethod, paymentStatus };
    return { ok: true, data: await adminApi().reservations.createForGuest(booking, contextFor(staff, reason)) };
  } catch (error) {
    return failed(error);
  }
}

/**
 * Live booking for a guest: book on the API, then — when staff took the payment ("paid") and the booking waits for
 * it — record that payment with a reference staff can find later (CASH-… or STAFF-… plus the booking code). A
 * request to the host cannot be paid yet; it stays as it is. Returns the booking as the reservations list shows it.
 */
async function createLive(request: GuestBookingRequest, method: StaffPaymentMethod, status: StaffPaymentStatus, reason: string, actor: AuditActor): Promise<AdminReservation> {
  const booked = await staffBookingCreate(request, reason);
  if (status === "paid" && booked.status === "pending_payment" && booked.amountDuePaisa > 0) {
    await recordStaffPayment(booked.id, `${method === "cash" ? "CASH" : "STAFF"}-${booked.code}`, booked.amountDuePaisa);
  }
  const page = await liveBookingsPage({ q: booked.code, page: 1, pageSize: 1 });
  const row = page.items.find((item) => item.id === booked.id);
  if (!row) throw new Error(`booking ${booked.code} was created but could not be read back`);
  return { ...row, createdBy: actor };
}

export async function setReservationPaymentAction(id: string, status: "paid" | "failed" | "refunded", reason: string): Promise<ActionResult<null>> {
  if (!ID.test(id) || !["paid", "failed", "refunded"].includes(status)) return bad();
  if (text(reason, 500).length < 5) {
    const { t } = await getRequestI18n();
    return { ok: false, message: t("admin.validation.reasonRequired") };
  }
  try {
    const staff = await requirePermission("finance.manage");
    await adminApi().reservations.setPayment(id, status, contextFor(staff, reason));
    return { ok: true, data: null };
  } catch (error) {
    return failed(error);
  }
}
