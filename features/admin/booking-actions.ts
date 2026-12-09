"use server";

import type { AdminPermission } from "@/config/admin-permissions";
import { adminApi } from "@/lib/api/admin";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { isIsoDate, type IsoDate } from "@/lib/dates/iso-date";
import { getRequestI18n } from "@/lib/i18n/server";
import type { AdminReservation, BookingProblem, BookingQuote, GuestBookingInput, GuestBookingRequest, StaffPaymentMethod, StaffPaymentStatus } from "@/types/admin";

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
    const page = await adminApi().listings.list({ q: text(q, 80) || undefined, status: "approved", page: 1, pageSize: 50, sort: "title", dir: "asc" });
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
    const page = await adminApi().users.list({ q: value || undefined, role: "guest", page: 1, pageSize: 8, sort: "name", dir: "asc" });
    // Exact account ID match too (the list search covers name, email and phone).
    const byId = ID.test(value) && !page.items.some((user) => user.id === value) ? await adminApi().users.get(value) : null;
    const users = [...(byId && byId.role === "guest" ? [byId] : []), ...page.items];
    return { ok: true, data: users.map((user) => ({ id: user.id, name: user.name, email: user.email, phone: user.phone, status: user.status, bookings: user.bookingsCount })) };
  } catch (error) {
    return failed(error);
  }
}

export async function quoteGuestBookingAction(input: unknown): Promise<ActionResult<BookingQuote>> {
  const request = readRequest(input);
  if (!request) return bad();
  try {
    await requirePermission(PERMISSION);
    return { ok: true, data: await adminApi().reservations.quote(request) };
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
    const booking: GuestBookingInput = { ...request, paymentMethod, paymentStatus };
    return { ok: true, data: await adminApi().reservations.createForGuest(booking, contextFor(staff, reason)) };
  } catch (error) {
    return failed(error);
  }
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
