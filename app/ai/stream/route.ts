import type { NextRequest } from "next/server";
import { streamAI } from "@/lib/api/ai";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import { getRequestI18n } from "@/lib/i18n/server";
import { getSessionUser } from "@/lib/auth/session";
import { readAiStreamRequest } from "@/lib/ai/request";

function failure(status: number, code: string, message: string): Response {
  return Response.json({ success: false, data: null, message, errors: [] }, { status, headers: { "X-Error-Code": code } });
}

/**
 * Streams an AI answer to the browser as server-sent events. It only forwards:
 * the model runs behind the Node.js API (POST /ai/stream), which holds the
 * provider keys. The session cookie never leaves this server.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const [user, { t }] = await Promise.all([getSessionUser(), getRequestI18n()]);
  if (!user) return failure(401, "unauthorized", t("errors.unauthorized"));
  if (user.role !== "host") return failure(403, "forbidden", t("errors.forbidden"));

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return failure(422, "validation", t("ai.invalidRequest"));
  }
  const aiRequest = readAiStreamRequest(body);
  if (!aiRequest) return failure(422, "validation", t("ai.invalidRequest"));

  try {
    const stream = await streamAI(aiRequest, request.signal);
    return new Response(stream, {
      headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
    });
  } catch (error) {
    if (isApiError(error)) return failure(error.status || 502, error.code, userMessageFor(error, t));
    return failure(502, "server", t("errors.server"));
  }
}
