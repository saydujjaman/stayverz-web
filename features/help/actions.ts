"use server";

/*
 * File: features/help/actions.ts — page help and tours for the help panel (server actions).
 *
 * Why: the help panel and tour runner are browser components; the access token stays on the server, so they
 * ask through these actions. Nothing is returned unless the help area is live (config/live-areas.ts).
 *
 * API endpoints used (the signed-in person's token is sent, so staff-only admin help is allowed):
 *   GET  /v1/help/pages/:key          the published help of a page, in the reader's language
 *   GET  /v1/help/tours?page=:key     the portal's get-started tour and the page's own tours (+ autoStart)
 *   GET  /v1/help/tours?portal=admin  the same without a page key
 *   POST /v1/me/tours/:id/progress    { status, step, version, restart? } — how far the person got
 */
import { isLiveArea } from "@/lib/api/admin";
import { apiRequest } from "@/lib/api/client";
import { list, num, obj, str } from "@/services/stayverz/parse";
import type { PageHelpView, TourPlacement, TourProgressStatus, TourView } from "./types";

const PAGE_KEY = /^(guest|host|admin|public)(\.[a-z0-9_-]+){1,6}$/; // same rule as the API (page-help.rules.ts)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLACEMENTS: TourPlacement[] = ["top", "bottom", "left", "right", "center"];

/** Help for one page; null when help is not live, the key is unknown, or the API cannot be reached. */
export async function loadPageHelp(pageKey: string): Promise<PageHelpView | null> {
  if (!isLiveArea("help") || !PAGE_KEY.test(pageKey)) return null;
  try {
    const body = obj(await apiRequest(`/v1/help/pages/${encodeURIComponent(pageKey)}`));
    const help = body.help ? obj(body.help) : null;
    return {
      pageName: str(obj(body.page).name),
      enabled: body.enabled === true,
      help: help
        ? { title: str(help.title), html: str(help.html), fallback: help.fallback === true, language: str(help.language), updatedAt: str(help.updatedAt) }
        : null,
    };
  } catch {
    return null;
  }
}

/** Tours to offer on a page (or the admin get-started tour when pageKey is null). Empty when unavailable. */
export async function loadTours(pageKey: string | null): Promise<TourView[]> {
  if (!isLiveArea("help")) return [];
  const query = pageKey && PAGE_KEY.test(pageKey) ? { page: pageKey } : { portal: "admin" };
  try {
    const body = obj(await apiRequest("/v1/help/tours", { query }));
    if (body.enabled !== true) return [];
    return list(body.items).map((row) => {
      const tour = obj(row);
      return {
        id: str(tour.id),
        code: str(tour.code),
        kind: str(tour.kind),
        name: str(tour.name),
        version: num(tour.version, 1),
        autoStart: tour.autoStart === true,
        steps: list(tour.steps).map((stepRow) => {
          const step = obj(stepRow);
          const placement = str(step.placement) as TourPlacement;
          return {
            target: str(step.target),
            placement: PLACEMENTS.includes(placement) ? placement : "center",
            title: str(step.title),
            html: str(step.html),
            image: typeof step.image === "string" ? step.image : null,
          };
        }),
      };
    });
  } catch {
    return [];
  }
}

/** Records tour progress; failures are ignored (progress is a convenience, not a record). */
export async function saveTourProgress(tourId: string, status: TourProgressStatus, step: number, version: number, restart = false): Promise<void> {
  if (!isLiveArea("help") || !UUID.test(tourId)) return;
  if (!["started", "completed", "dismissed"].includes(status)) return;
  try {
    await apiRequest(`/v1/me/tours/${tourId}/progress`, {
      method: "POST",
      body: { status, step: Math.max(0, Math.min(49, Math.trunc(step))), version: Math.max(1, Math.trunc(version)), ...(restart ? { restart: true } : {}) },
    });
  } catch {
    // nothing to show: the tour still works without saved progress
  }
}
