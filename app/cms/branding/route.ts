import type { NextRequest } from "next/server";
import { brandingApi } from "@/lib/api/branding";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import { contextFor, requirePermission } from "@/lib/auth/admin";
import { getSessionUser } from "@/lib/auth/session";
import { BRAND_ASSET_RULES } from "@/lib/branding/rules";
import { isBrandSlot } from "@/lib/branding/validate";
import { getRequestI18n } from "@/lib/i18n/server";

function failure(status: number, code: string, message: string): Response {
  return Response.json({ success: false, data: null, message, errors: [] }, { status, headers: { "X-Error-Code": code, "Cache-Control": "no-store" } });
}

/**
 * Receives a logo or icon upload and forwards it: in API mode to
 * POST /admin/branding/assets (the backend validates, sanitises SVG, stores
 * and serves the file), in mock mode to the development store. Staff with
 * branding.upload only, same-origin only. Nothing is published by an upload.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const [user, { t }] = await Promise.all([getSessionUser(), getRequestI18n()]);
  if (!user || (user.role !== "admin" && user.role !== "super_admin")) return failure(401, "unauthorized", t("errors.unauthorized"));
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.origin) return failure(403, "forbidden", t("errors.forbidden"));
  if (Number(request.headers.get("content-length") ?? "0") > 1024 * 1024 + 64 * 1024) return failure(413, "validation", t("branding.upload.tooLarge"));

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return failure(422, "validation", t("branding.upload.badType"));
  }
  const slot = form.get("slot");
  const file = form.get("file");
  if (!isBrandSlot(slot)) return failure(422, "validation", t("admin.validation.badRequest"));
  if (!(file instanceof File) || file.size === 0) return failure(422, "validation", t("branding.upload.badType"));
  if (file.size > BRAND_ASSET_RULES[slot].maxBytes) return failure(413, "validation", t("branding.upload.tooLarge"));

  try {
    const staff = await requirePermission("branding.upload");
    const asset = await brandingApi().upload(slot, file, contextFor(staff, "Brand file uploaded"));
    return Response.json({ success: true, data: asset, message: "", errors: [] }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const problem = isApiError(error) ? error.fieldErrors.file : undefined;
    if (problem === "file_too_large") return failure(413, "validation", t("branding.upload.tooLarge"));
    if (problem === "file_type") return failure(422, "validation", t("branding.upload.badType"));
    if (problem === "svg_unsafe") return failure(422, "validation", t("branding.upload.svgUnsafe"));
    if (problem === "file_dimensions") return failure(422, "validation", t("branding.upload.badSize"));
    if (isApiError(error)) return failure(error.status || 502, error.code, userMessageFor(error, t));
    return failure(502, "server", t("errors.server"));
  }
}
