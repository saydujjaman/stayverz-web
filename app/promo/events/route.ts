import type { NextRequest } from "next/server";
import { publicPromoService } from "@/services";
import type { PromoEvent } from "@/types/promo";

const MAX_BYTES = 16 * 1024;
const MAX_EVENTS = 20;
const ID = /^[\w.:-]{1,80}$/;
const KEY = /^[a-z][a-z0-9_]{2,47}$/;
const SESSION = /^[\w-]{8,64}$/;

function parse(raw: unknown, at: string): PromoEvent | null {
  if (typeof raw !== "object" || raw === null) return null;
  const event = raw as Record<string, unknown>;
  if (event.type !== "impression" && event.type !== "click") return null;
  if (typeof event.bannerId !== "string" || !ID.test(event.bannerId)) return null;
  if (typeof event.placement !== "string" || !KEY.test(event.placement)) return null;
  if (typeof event.sessionId !== "string" || !SESSION.test(event.sessionId)) return null;
  return { type: event.type, bannerId: event.bannerId, placement: event.placement, sessionId: event.sessionId, device: event.device === "mobile" ? "mobile" : "desktop", locale: event.locale === "bn" ? "bn" : "en", at };
}

const empty = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Receives banner impressions and clicks from the public site (sendBeacon) and
 * forwards them to POST /public/promos/events. Same-origin only, small batches,
 * no cookies or personal data. The time is set here, not by the browser.
 * Always answers 204 for a well-formed request so tracking never surfaces errors.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return empty(403);
  if (Number(request.headers.get("content-length") ?? "0") > MAX_BYTES) return empty(413);
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BYTES) return empty(413);
    body = JSON.parse(text);
  } catch {
    return empty(400);
  }
  const list = typeof body === "object" && body !== null && Array.isArray((body as { events?: unknown }).events) ? (body as { events: unknown[] }).events : null;
  if (!list) return empty(400);
  const at = new Date().toISOString();
  const events = list.slice(0, MAX_EVENTS).map((item) => parse(item, at)).filter((item): item is PromoEvent => item !== null);
  if (events.length) {
    try {
      await publicPromoService().track(events);
    } catch {
      return empty(204);
    }
  }
  return empty(204);
}
