"use server";

import { adminApi, adminOpsApi } from "@/lib/api/admin";
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { readListQuery } from "@/lib/admin/format";
import { contextFor, requirePermission, requireStaff } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import { EXPORT_FORMATS, EXPORT_RESOURCES, EXPORT_RULES, FINANCE_LIST_OF, type ExportDownload, type ExportFilters, type ExportFormat, type ExportJob, type ExportResource } from "@/types/admin-exports";
import { ADMIN_REPORTS, type AdminReport } from "@/types/admin-ops";

/*
 * Exports: the permission is checked here and again by the backend. CSV of the
 * finance lists and reports comes back directly; every other file is an
 * export job the browser polls until the backend has generated it.
 */

export type ExportStart = { kind: "file"; csv: string } | { kind: "job"; job: ExportJob };

const JOB_ID = /^[a-z0-9_.:-]{1,80}$/i;

function oneOf<const T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === "string" && options.some((option) => option === value);
}

function isFinanceList(resource: ExportResource): resource is keyof typeof FINANCE_LIST_OF {
  return resource in FINANCE_LIST_OF;
}

function isReport(resource: ExportResource): resource is AdminReport {
  return oneOf(resource, ADMIN_REPORTS);
}

/** The list filters in the URL (same names and checks as the list pages), without paging. */
function filtersFrom(params: Record<string, string>): ExportFilters {
  const query = readListQuery(params);
  const filters: ExportFilters = {
    q: query.q,
    status: query.status,
    role: query.role,
    type: query.type,
    hostId: query.hostId,
    guestId: query.guestId,
    listingId: query.listingId,
    from: query.from,
    to: query.to,
    sort: query.sort,
    dir: query.dir,
  };
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined));
}

async function failure<T>(error: unknown): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
}

async function badRequest<T>(): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t("admin.validation.badRequest") };
}

export async function startExportAction(resource: ExportResource, format: ExportFormat, params: Record<string, string>): Promise<ActionResult<ExportStart>> {
  if (!oneOf(resource, EXPORT_RESOURCES) || !oneOf(format, EXPORT_FORMATS)) return badRequest();
  const rule = EXPORT_RULES[resource];
  if (!rule.formats.includes(format)) return badRequest();
  const filters = filtersFrom(params);
  if (resource === "host_statement" && !filters.hostId) return badRequest();
  try {
    const staff = await requirePermission(rule.permission);
    const ctx = contextFor(staff, `Export ${resource} (${format})`);
    if (format === "csv" && rule.directCsv) {
      if (isFinanceList(resource)) {
        return { ok: true, data: { kind: "file", csv: await adminApi().finance.exportCsv(FINANCE_LIST_OF[resource], { ...filters, page: 1, pageSize: 50 }) } };
      }
      if (isReport(resource)) {
        return { ok: true, data: { kind: "file", csv: await adminOpsApi().reports.exportCsv(resource, filters.from, filters.to, ctx) } };
      }
    }
    return { ok: true, data: { kind: "job", job: await adminOpsApi().exports.create({ resource, format, filters }, ctx) } };
  } catch (error) {
    return failure(error);
  }
}

/** Current state of a job. The backend only returns jobs the caller created (or 404). */
export async function exportStatusAction(id: string): Promise<ActionResult<ExportJob>> {
  if (!JOB_ID.test(id)) return badRequest();
  try {
    await requireStaff();
    const job = await adminOpsApi().exports.get(id);
    if (!job) {
      const { t } = await getRequestI18n();
      return { ok: false, message: t("errors.not_found") };
    }
    return { ok: true, data: job };
  } catch (error) {
    return failure(error);
  }
}

/** A fresh signed URL for a ready file. Asked for at click time so it never goes stale in the page. */
export async function exportDownloadAction(id: string): Promise<ActionResult<ExportDownload>> {
  if (!JOB_ID.test(id)) return badRequest();
  try {
    const staff = await requireStaff();
    return { ok: true, data: await adminOpsApi().exports.download(id, contextFor(staff, "Export download")) };
  } catch (error) {
    return failure(error);
  }
}
