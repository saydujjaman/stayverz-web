import "server-only";

/*
 * File: services/stayverz/nav.ts — sidebar counts and system status for the redesigned admin chrome (web Sprint 17).
 *
 * Why: the new sidebar shows how much waits next to some items (Verification, Listings, Messages, StayCare,
 * Approvals) and the top bar shows "All systems normal" (or what is wrong). Both come from one API call, made at
 * most once per page request (React cache) even though two parts of the page use it. If the call fails, the
 * chrome still renders: no counts, and the status says it could not be checked.
 *
 * API call: GET /v1/admin/dashboard/nav   [dashboard.view]
 */
import { cache } from "react";
import { apiRequest } from "@/lib/api/client";
import { bool, list, num, obj, str } from "./parse";

export type NavCountKey = "verifications" | "listingReviews" | "messages" | "stayCare" | "approvals";

export interface NavStatus {
  /** null for a count the person may not see */
  counts: Record<NavCountKey, number | null>;
  /** unknown: the API could not be asked (offline, no permission) */
  status: "normal" | "degraded" | "down" | "unknown";
  checks: { name: string; ok: boolean; detail: string }[];
}

const EMPTY: NavStatus = {
  counts: { verifications: null, listingReviews: null, messages: null, stayCare: null, approvals: null },
  status: "unknown",
  checks: [],
};

/** The counts and status; never throws (the admin chrome must always render). */
export const navStatus = cache(async (): Promise<NavStatus> => {
  try {
    const body = obj(await apiRequest("/v1/admin/dashboard/nav"));
    const c = obj(body.counts);
    const count = (v: unknown) => (v === null || v === undefined ? null : num(v));
    const system = obj(body.system);
    const s = str(system.status);
    return {
      counts: {
        verifications: count(c.verifications),
        listingReviews: count(c.listingReviews),
        messages: count(c.messages),
        stayCare: count(c.stayCare),
        approvals: count(c.approvals),
      },
      status: s === "normal" || s === "degraded" || s === "down" ? s : "unknown",
      checks: list(system.checks).map((row) => ({ name: str(obj(row).name), ok: bool(obj(row).ok), detail: str(obj(row).detail) })),
    };
  } catch {
    return EMPTY;
  }
});
