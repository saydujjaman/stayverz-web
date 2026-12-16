import "server-only";

/*
 * File: services/stayverz/add-new.ts — the "Add to Stayverz" forms on the Stayverz API (web Sprint 16).
 *
 * Why: staff add people and properties from the dashboard's "Add new". This adapter makes the API calls for the
 * four forms that have their own dialog, and the look-ups they need (host search, a host's listings, staff roles).
 * The server actions (features/admin/add-new-actions.ts) check permissions first; the API checks them again.
 *
 * API calls:
 *   GET  /v1/admin/users?role=host&q=…          hosts for "Choose host" (and the co-host form)   [users.read]
 *   GET  /v1/admin/listings?hostId=…            a host's listings (co-host form)                 [listings.review]
 *   GET  /v1/admin/roles                        roles for "Invite staff"                         [roles.read]
 *   POST /v1/admin/users                        Add user                                          [users.write]
 *   POST /v1/admin/cohosts                      Add co-host                                       [users.write]
 *   POST /v1/admin/staff/invite                 Invite staff (existing account, work email)       [roles.write]
 *   POST /v1/admin/listings/for-host            Add property (a draft for the host)               [listings.review]
 */
import { apiRequest } from "@/lib/api/client";
import { bool, list, num, obj, str, strOrNull } from "./parse";

export type AccountType = "guest" | "host" | "service_provider";

export interface HostOption {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  listingsCount: number;
  /** identity verified: only verified hosts can publish (others: draft only) */
  verified: boolean;
}

/** Hosts matching a name, phone or email (most listings first). */
export async function searchHosts(q: string): Promise<{ items: HostOption[]; total: number }> {
  const text = q.trim();
  const body = obj(
    await apiRequest("/v1/admin/users", {
      query: { role: "host", status: "active", pageSize: 8, sort: "listingsCount", dir: "desc", ...(text.length >= 2 ? { q: text.slice(0, 100) } : {}) },
    }),
  );
  return {
    total: num(body.total),
    items: list(body.items).map((row) => {
      const u = obj(row);
      return {
        id: str(u.id),
        name: str(u.displayName),
        phone: strOrNull(u.phone),
        email: strOrNull(u.email),
        listingsCount: num(u.listingsCount),
        verified: u.identityVerified === true || str(u.verification) === "verified",
      };
    }),
  };
}

/** A host's listings (not hotel room types), for the co-host form. */
export async function hostListings(hostId: string): Promise<{ id: string; title: string; kind: string; status: string }[]> {
  const body = obj(await apiRequest("/v1/admin/listings", { query: { hostId, pageSize: 100 } }));
  return list(body.items).map((row) => {
    const l = obj(row);
    return { id: str(l.id), title: str(l.title), kind: str(l.kind), status: str(l.status) };
  });
}

/** Staff roles, for "Invite staff". */
export async function staffRoles(): Promise<{ code: string; name: string }[]> {
  const body = obj(await apiRequest("/v1/admin/roles"));
  return list(body.items).map((row) => ({ code: str(obj(row).code), name: str(obj(row).name) }));
}

export async function addUser(input: { displayName: string; phone?: string; email?: string; accountType: AccountType; sendInvite: boolean }): Promise<{ id: string }> {
  const body = obj(await apiRequest("/v1/admin/users", { method: "POST", body: { ...input, reason: "Added from Add to Stayverz" } }));
  return { id: str(body.id) };
}

export interface CohostPermissions {
  canManageCalendar: boolean;
  canMessage: boolean;
  canManageBookings: boolean;
  canEditListing: boolean;
  canViewEarnings: boolean;
}

export async function addCohost(input: { hostId: string; identifier: string; listingIds: string[]; permissions: CohostPermissions }): Promise<{ cohostName: string }> {
  const body = obj(await apiRequest("/v1/admin/cohosts", { method: "POST", body: input }));
  return { cohostName: str(body.cohostName) };
}

export async function inviteStaff(input: { email: string; roleCode: string }): Promise<{ displayName: string }> {
  const body = obj(await apiRequest("/v1/admin/staff/invite", { method: "POST", body: input }));
  return { displayName: str(body.displayName) };
}

export async function addProperty(input: { hostId: string; kind: "home" | "service" | "experience"; title?: string; city?: string; area?: string; description?: string }): Promise<{ id: string; hostVerified: boolean }> {
  const body = obj(await apiRequest("/v1/admin/listings/for-host", { method: "POST", body: input }));
  return { id: str(body.id), hostVerified: bool(body.hostVerified) };
}
