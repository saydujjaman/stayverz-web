import type { AdminPermission } from "@/config/admin-permissions";
import type { IsoDate } from "@/lib/dates/iso-date";
import { ADMIN_REPORTS } from "./admin-ops";

/*
 * Report and document exports (docs/backend/admin/ADMIN_EXPORT_SYSTEM.md).
 * PDF, Excel and DOCX files, and CSV for audit and statements, are generated
 * by the backend as asynchronous export jobs. Small CSVs of the finance lists
 * and reports keep their direct endpoints. The browser never builds a report
 * from thousands of rows.
 */

export const EXPORT_FORMATS = ["pdf", "xlsx", "csv", "docx"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

/** What can be exported: the report ids, the three finance lists (with their list filters), the audit log and a host statement. */
export const EXPORT_RESOURCES = [...ADMIN_REPORTS, "finance_transactions", "finance_payouts", "finance_refunds", "audit", "host_statement"] as const;
export type ExportResource = (typeof EXPORT_RESOURCES)[number];

export const EXPORT_JOB_STATUSES = ["queued", "processing", "ready", "failed", "expired"] as const;
export type ExportJobStatus = (typeof EXPORT_JOB_STATUSES)[number];

/** The filters shown on screen when the export was asked for. Same names as the list query. */
export interface ExportFilters {
  q?: string;
  status?: string;
  role?: string;
  type?: string;
  hostId?: string;
  guestId?: string;
  listingId?: string;
  from?: IsoDate;
  to?: IsoDate;
  sort?: string;
  dir?: "asc" | "desc";
}

export interface ExportRequest {
  resource: ExportResource;
  format: ExportFormat;
  filters: ExportFilters;
}

export interface ExportJob {
  id: string;
  resource: ExportResource;
  format: ExportFormat;
  status: ExportJobStatus;
  filters: ExportFilters;
  /** Rows written, once known. */
  rowCount: number | null;
  fileName: string | null;
  sizeBytes: number | null;
  /** Set when status is "failed". */
  error: { code: string; message: string } | null;
  createdAt: string;
  completedAt: string | null;
  /** After this the file is deleted and the download is refused (410). */
  expiresAt: string | null;
}

/** A short-lived signed URL for a ready export. Single user, never cached. */
export interface ExportDownload {
  url: string;
  expiresAt: string;
}

interface ExportRule {
  permission: AdminPermission;
  formats: readonly ExportFormat[];
  /** CSV comes from the direct (synchronous) endpoint instead of an export job. */
  directCsv: boolean;
}

const FINANCE: ExportRule = { permission: "finance.export", formats: ["pdf", "xlsx", "csv"], directCsv: true };
const REPORT: ExportRule = { permission: "reports.export", formats: ["pdf", "xlsx", "csv"], directCsv: true };

/** Permission and formats per resource. The backend enforces the same rules. */
export const EXPORT_RULES: Record<ExportResource, ExportRule> = {
  users: REPORT,
  listings: REPORT,
  reservations: REPORT,
  revenue: REPORT,
  payouts: REPORT,
  refunds: REPORT,
  finance_transactions: FINANCE,
  finance_payouts: FINANCE,
  finance_refunds: FINANCE,
  coupons: REPORT,
  referrals: REPORT,
  claims: REPORT,
  support: REPORT,
  approvals: REPORT,
  admin_activity: REPORT,
  audit: { permission: "reports.export", formats: ["pdf", "xlsx", "csv"], directCsv: false },
  host_statement: { permission: "reports.export", formats: ["pdf", "docx", "xlsx"], directCsv: false },
};

/** The finance list a `finance_*` resource exports. */
export const FINANCE_LIST_OF = { finance_transactions: "transactions", finance_payouts: "payouts", finance_refunds: "refunds" } as const;
