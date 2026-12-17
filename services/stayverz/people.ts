import "server-only";

/*
 * File: services/stayverz/people.ts — the figures at the top of the redesigned Users and Listings pages
 * (web Sprint 18, API Sprint 62).
 *
 * Why: the new Users page opens with tiles (members, hosts, guests, ID checks waiting, suspended) and one tab per
 * kind of member; the new Listings page opens with tiles per status. Each page asks the API once for all of its
 * figures instead of counting with one list call per tile. Never throws: when the API cannot be asked (offline,
 * no permission) it returns null and the page leaves the tiles out. With sample data the pages do not call it.
 *
 * API calls:
 *   GET /v1/admin/users/overview      [users.read]       members, hosts, guests, providers, co-hosts, ID checks
 *                                                         waiting, verified, suspended, sign-ups (30 days vs 30 before)
 *   GET /v1/admin/listings/overview   [listings.review]  listings by status, reviews waiting 48h+, new this week
 */
import { cache } from "react";
import { apiRequest } from "@/lib/api/client";
import { num, obj, str } from "./parse";

export interface UsersOverview {
  members: number;
  hosts: number;
  guests: number;
  providers: number;
  cohosts: number;
  verificationPending: number;
  verified: number;
  suspended: number;
  newLast30Days: number;
  newPrevious30Days: number;
}

/** The API's listing statuses (draft, in_review, published, unlisted, rejected, suspended). */
export type ApiListingStatus = "draft" | "in_review" | "published" | "unlisted" | "rejected" | "suspended";

export interface ListingsOverview {
  total: number;
  byStatus: Record<ApiListingStatus, number>;
  reviewOver48h: number;
  newLast7Days: number;
  generatedAt: string;
}

/** Users page figures, or null when the API could not be asked. Call only when the Users area is live. */
export const usersOverview = cache(async (): Promise<UsersOverview | null> => {
  try {
    const b = obj(await apiRequest("/v1/admin/users/overview"));
    return {
      members: num(b.members),
      hosts: num(b.hosts),
      guests: num(b.guests),
      providers: num(b.providers),
      cohosts: num(b.cohosts),
      verificationPending: num(b.verificationPending),
      verified: num(b.verified),
      suspended: num(b.suspended),
      newLast30Days: num(b.newLast30Days),
      newPrevious30Days: num(b.newPrevious30Days),
    };
  } catch {
    return null;
  }
});

/** Listings page figures, or null when the API could not be asked. Call only when the Listings area is live. */
export const listingsOverview = cache(async (): Promise<ListingsOverview | null> => {
  try {
    const b = obj(await apiRequest("/v1/admin/listings/overview"));
    const s = obj(b.byStatus);
    return {
      total: num(b.total),
      byStatus: {
        draft: num(s.draft),
        in_review: num(s.in_review),
        published: num(s.published),
        unlisted: num(s.unlisted),
        rejected: num(s.rejected),
        suspended: num(s.suspended),
      },
      reviewOver48h: num(b.reviewOver48h),
      newLast7Days: num(b.newLast7Days),
      generatedAt: str(b.generatedAt),
    };
  } catch {
    return null;
  }
});
