import type { NextRequest } from "next/server";
import { cmsApi } from "@/lib/api/cms";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { getSessionUser } from "@/lib/auth/session";
import { getRequestI18n } from "@/lib/i18n/server";
import { MEDIA_RULES } from "@/services/cms-contract";

function failure(status: number, code: string, message: string): Response {
  return Response.json({ success: false, data: null, message, errors: [] }, { status, headers: { "X-Error-Code": code, "Cache-Control": "no-store" } });
}

const ID = /^[a-z0-9_.:-]{1,80}$/i;

function dimension(value: FormDataEntryValue | null): number {
  const number = typeof value === "string" ? Number(value) : 0;
  return Number.isInteger(number) && number > 0 && number < 100000 ? number : 0;
}

/**
 * Receives an editor upload and forwards it: in API mode to the Node.js API
 * (POST /admin/cms/media, which validates, processes and stores the file), in
 * mock mode to the development store. A route handler rather than a server
 * action, so the browser can report upload progress. Staff with media.manage
 * only, same-origin only.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const [user, { t }] = await Promise.all([getSessionUser(), getRequestI18n()]);
  if (!user || (user.role !== "admin" && user.role !== "super_admin")) return failure(401, "unauthorized", t("errors.unauthorized"));
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.origin) return failure(403, "forbidden", t("errors.forbidden"));
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MEDIA_RULES.maxBytes + 64 * 1024) return failure(413, "validation", t("cms.media.tooLarge"));

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return failure(422, "validation", t("cms.media.failed"));
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return failure(422, "validation", t("cms.media.badType"));
  if (file.size > MEDIA_RULES.maxBytes) return failure(413, "validation", t("cms.media.tooLarge"));
  const replaceId = form.get("replaceId");
  if (replaceId !== null && (typeof replaceId !== "string" || !ID.test(replaceId))) return failure(422, "validation", t("admin.validation.badRequest"));
  const text = (name: string, max: number) => {
    const value = form.get(name);
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  };
  const meta = { alt: text("alt", 250), caption: text("caption", 300), width: dimension(form.get("width")), height: dimension(form.get("height")) };

  try {
    const staff = await requirePermission("media.manage");
    const ctx = contextFor(staff, replaceId ? "Media replaced" : "Media uploaded");
    const media = replaceId ? await cmsApi().media.replace(replaceId, file, meta, ctx) : await cmsApi().media.upload(file, meta, ctx);
    return Response.json({ success: true, data: media, message: "", errors: [] }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (isApiError(error) && error.fieldErrors.file === "file_too_large") return failure(413, "validation", t("cms.media.tooLarge"));
    if (isApiError(error) && error.fieldErrors.file === "file_type") return failure(422, "validation", t("cms.media.badType"));
    if (isApiError(error) && error.fieldErrors.file === "file_dimensions") return failure(422, "validation", t("cms.media.badSize"));
    if (isApiError(error)) return failure(error.status || 502, error.code, userMessageFor(error, t));
    return failure(502, "server", t("errors.server"));
  }
}
