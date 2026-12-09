import "server-only";

/*
 * File: services/stayverz/listings.ts — the admin console's Listings area on the Stayverz API (web Sprint 3).
 *
 * Why: the listing review queue, a listing's page, moderation (approve, send back, reject, suspend, reinstate),
 * hiding/showing a listing and the host's calendar move from sample data to the real API. This adapter fills the
 * console's `listings` contract (services/admin-contract.ts) so the existing screens keep working.
 *
 * API endpoints used:
 *   GET  /v1/admin/listings                         list: status, host, search, sort, page (with figures)
 *   GET  /v1/admin/listings/:id                     one listing in full
 *   POST /v1/admin/listings/:id/approve             in review → live
 *   POST /v1/admin/listings/:id/request-changes     in review → draft with what to change (host sees it)
 *   POST /v1/admin/listings/:id/reject              in review → rejected (host sees the reason)
 *   POST /v1/admin/listings/:id/suspend             live/hidden/in review → suspended
 *   POST /v1/admin/listings/:id/unsuspend           suspended → hidden (or draft if never approved)
 *   POST /v1/admin/listings/:id/unlist | relist     hide from search / show again
 *   GET  /v1/admin/listings/:id/calendar            booked and blocked nights
 *   PUT  /v1/admin/listings/:id/calendar            block or open nights for the host
 *
 * Mapping to the console's words:
 *   status      draft → draft, in_review → pending, published/unlisted → approved, rejected, suspended
 *   visibility  published → listed, everything else → unlisted
 *   money       paisa → taka
 * Not live yet: creating or editing a listing for a host (the screens hide those while listings are live).
 */
import { apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { AdminService } from "@/services/admin-contract";
import type { AdminListing, BulkError, BulkResult, ListingAvailability, ListingModeration, ListQuery, MutationContext, Page } from "@/types/admin";
import type { IsoDate } from "@/lib/dates/iso-date";
import { list, num, obj, str, strOrNull, taka, type Json } from "./parse";

type ListingsService = AdminService["listings"];

const STATUS_FROM_API: Record<string, ListingModeration> = {
  draft: "draft",
  in_review: "pending",
  published: "approved",
  unlisted: "approved",
  rejected: "rejected",
  suspended: "suspended",
};
const STATUS_TO_API: Partial<Record<string, string>> = { draft: "draft", pending: "in_review", approved: "published", rejected: "rejected", suspended: "suspended", unlisted: "unlisted" };
const SORTS: Record<string, string> = { title: "title", hostName: "hostName", nightlyPrice: "price", updatedAt: "updatedAt", createdAt: "createdAt" };

/** Shared fields of the list item and the full view → AdminListing. */
function toListing(row: unknown): AdminListing {
  const l = obj(row);
  // the list sends flat fields; the full view groups them (capacity, prices, rules, address)
  const capacity = l.capacity ? obj(l.capacity) : l;
  const prices = l.prices ? obj(l.prices) : l;
  const rules = l.rules ? obj(l.rules) : l;
  const address = l.address ? obj(l.address) : l;
  const host = obj(l.host);
  const category = obj(l.category);
  const status = str(l.status);
  const photos: AdminListing["photos"] = l.photos
    ? list(l.photos).map((p) => ({ url: str(obj(p).url), caption: str(obj(p).caption) }))
    : list(l.photoUrls).map((url) => ({ url: str(url), caption: "" }));
  const staffChange = l.lastStaffChange ? obj(l.lastStaffChange) : null;
  const by = staffChange?.by ? obj(staffChange.by) : null;
  return {
    id: str(l.id),
    title: str(l.title) || "—",
    hostId: str(host.id),
    hostName: str(host.displayName),
    // migrated listings often have only a district or a street line
    city: str(address.city) || str(address.district),
    area: str(address.area) || str(address.line ?? address.addressLine),
    category: str(category.nameEn) || str(category.code),
    status: STATUS_FROM_API[status] ?? "draft",
    visibility: status === "published" ? "listed" : "unlisted",
    nightlyPrice: taka(prices.basePricePaisa),
    weekendPrice: taka(prices.weekendPricePaisa ?? prices.basePricePaisa),
    cleaningFee: taka(prices.cleaningFeePaisa),
    guests: num(capacity.maxGuests),
    bedrooms: num(capacity.bedrooms),
    beds: num(capacity.beds),
    baths: num(capacity.bathrooms),
    minNights: num(rules.minNights, 1),
    instantBook: rules.instantBook === true,
    amenities: list(l.amenities).filter((a): a is string => typeof a === "string"),
    photos,
    description: str(l.description),
    rating: typeof l.rating === "number" ? l.rating : null,
    reviewsCount: num(l.reviewsCount),
    createdAt: str(l.createdAt),
    updatedAt: str(l.updatedAt),
    lastEditedBy: by ? { id: str(by.id), name: str(by.name), role: "admin" } : null,
    bookedCount: num(l.bookedCount),
    reservationCount: num(l.reservationCount),
  };
}

/** The API's own status and the note shown to the host, kept next to the console's listing. */
export interface LiveListingExtras {
  apiStatus: string;
  reviewNote: string | null;
  missing: string[];
}

function extrasOf(l: Json): LiveListingExtras {
  return { apiStatus: str(l.status), reviewNote: strOrNull(l.reviewNote), missing: list(l.missing).filter((m): m is string => typeof m === "string") };
}

const listingsList: ListingsService["list"] = async (query: ListQuery) => {
  const [sortKey, sortDir] = (query.sort ?? "").split(":");
  const q = query.q?.trim();
  const body = obj(
    await apiRequest("/v1/admin/listings", {
      query: {
        page: query.page,
        pageSize: Math.min(Math.max(query.pageSize, 1), 100),
        status: query.status ? STATUS_TO_API[query.status] : undefined,
        hostId: query.hostId && /^[0-9a-f-]{36}$/i.test(query.hostId) ? query.hostId : undefined,
        q: q && q.length >= 2 ? q.slice(0, 80) : undefined,
        sort: sortKey ? SORTS[sortKey] : undefined,
        dir: query.dir ?? (sortDir === "asc" || sortDir === "desc" ? sortDir : undefined),
      },
    }),
  );
  return { items: list(body.items).map(toListing), total: num(body.total), page: num(body.page, query.page), pageSize: num(body.pageSize, query.pageSize) } satisfies Page<AdminListing>;
};

/** GET /v1/admin/listings/:id as raw JSON (null when there is no such listing). */
async function fetchListing(id: string): Promise<Json | null> {
  try {
    return obj(await apiRequest(`/v1/admin/listings/${encodeURIComponent(id)}`));
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

const listingsGet: ListingsService["get"] = async (id) => {
  const body = await fetchListing(id);
  return body ? toListing(body) : null;
};

/** The console's listing plus the API's own status, note to the host and what is missing (for the listing page). */
export async function liveListingDetail(id: string): Promise<(AdminListing & LiveListingExtras) | null> {
  const body = await fetchListing(id);
  return body ? { ...toListing(body), ...extrasOf(body) } : null;
}

// ---------------------------------------------------------------- moderation

const reasonOf = (ctx: MutationContext, fallback: string) => (ctx.reason && ctx.reason.trim().length >= 5 ? ctx.reason.trim().slice(0, 500) : fallback);

async function post(id: string, action: string, reason?: string) {
  await apiRequest(`/v1/admin/listings/${encodeURIComponent(id)}/${action}`, { method: "POST", ...(reason ? { body: { reason } } : {}) });
}

async function reread(id: string): Promise<AdminListing> {
  const listing = await listingsGet(id);
  if (!listing) throw new ApiError("not_found", "", 404);
  return listing;
}

/**
 * The console's moderation choices on the API: approved = approve (waiting for review) or reinstate (suspended);
 * rejected = reject; suspended = suspend. Anything else is refused.
 */
const listingsSetStatus: ListingsService["setStatus"] = async (id, status, ctx) => {
  const current = await fetchListing(id);
  if (!current) throw new ApiError("not_found", "", 404);
  const now = str(current.status);
  if (status === "approved" && now === "in_review") await post(id, "approve");
  else if (status === "approved" && now === "suspended") await post(id, "unsuspend", reasonOf(ctx, "Reinstated after review"));
  else if (status === "rejected") await post(id, "reject", reasonOf(ctx, "The listing does not meet the listing rules"));
  else if (status === "suspended") await post(id, "suspend", reasonOf(ctx, "Suspended after a review"));
  else throw new ApiError("conflict", "", 409, {}, "LISTING_STATUS_NOT_AVAILABLE");
  return reread(id);
};

const listingsRequestChanges: ListingsService["requestChanges"] = async (id, ctx) => {
  await post(id, "request-changes", reasonOf(ctx, "Please review your listing and send it again"));
  return reread(id);
};

const listingsSetVisibility: ListingsService["setVisibility"] = async (id, visibility, ctx) => {
  await post(id, visibility === "listed" ? "relist" : "unlist", reasonOf(ctx, visibility === "listed" ? "Shown again by staff" : "Hidden by staff"));
  return reread(id);
};

/** Each listing on its own; one failure never stops the rest. */
const listingsBulkStatus: ListingsService["bulkStatus"] = async (ids, status, ctx) => {
  const results: BulkResult[] = [];
  for (const id of ids) {
    try {
      const listing = await listingsSetStatus(id, status, ctx);
      results.push({ id, label: listing.title, ok: true, error: null });
    } catch (error) {
      const e = error instanceof ApiError ? error : null;
      const why: BulkError = e?.status === 404 ? "not_found" : e?.apiCode === "LISTING_INCOMPLETE" ? "no_photos" : "wrong_status";
      results.push({ id, label: id, ok: false, error: why });
    }
  }
  return results;
};

// ---------------------------------------------------------------- calendar

/** Blocked = closed by the host/staff or by an imported calendar; booked = bookings and payment holds. */
function toAvailability(body: unknown, id: string): ListingAvailability {
  const c = obj(body);
  const days = (v: unknown) => list(v).filter((d): d is string => typeof d === "string") as IsoDate[];
  return { listingId: str(c.listingId) || id, blocked: [...new Set([...days(c.hostBlocked), ...days(c.imported)])].sort() as IsoDate[], booked: days(c.booked) };
}

const listingsAvailability: ListingsService["availability"] = async (id, from, to) =>
  toAvailability(await apiRequest(`/v1/admin/listings/${encodeURIComponent(id)}/calendar`, { query: { from, to } }), id);

const listingsSetAvailability: ListingsService["setAvailability"] = async (id, dates, blocked, ctx) =>
  toAvailability(
    await apiRequest(`/v1/admin/listings/${encodeURIComponent(id)}/calendar`, {
      method: "PUT",
      body: { dates, blocked, reason: reasonOf(ctx, blocked ? "Blocked for the host" : "Opened for the host").slice(0, 300) },
    }),
    id,
  );

/** Creating or editing a listing for a host is not on the API yet. */
const notYet = async (): Promise<never> => {
  throw new ApiError("conflict", "", 409, {}, "LISTING_EDIT_NOT_AVAILABLE");
};

/** The live `listings` part of the admin service. */
export const stayverzListings: ListingsService = {
  list: listingsList,
  get: listingsGet,
  create: notYet,
  update: notYet,
  setStatus: listingsSetStatus,
  bulkStatus: listingsBulkStatus,
  requestChanges: listingsRequestChanges,
  setVisibility: listingsSetVisibility,
  availability: listingsAvailability,
  setAvailability: listingsSetAvailability,
};
