import "server-only";

/*
 * File: services/stayverz/settings.ts — the admin console's Settings area on the Stayverz API (web Sprint 7).
 *
 * Why: every platform rule that can change without a release (commission and fees, holds, limits, payout rules,
 * security switches …) is an API setting with a default, the scopes it may be set at (platform, category, host,
 * listing) and validation. The live Settings screens read them here and change them through the API, which checks
 * the value and records every change.
 *
 * API endpoints used:
 *   GET    /v1/admin/settings            every setting: group, value in effect, default, who changed it, overrides
 *   GET    /v1/admin/settings/:key       one setting with its last 50 changes
 *   PUT    /v1/admin/settings/:key       { scopeType, scopeId?, value }
 *   DELETE /v1/admin/settings/:key       ?scopeType&scopeId — back to the wider value (or the default)
 * Values keep the API's units (paisa, basis points); the screens convert them for people.
 */
import { apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { bool, list, obj, str, strOrNull } from "./parse";

export type SettingScope = "global" | "category" | "host" | "listing";
export type SettingType = "boolean" | "integer" | "number" | "money_paisa" | "percent_bp" | "string" | "enum" | "weekdays" | "json";

type Ref = { id: string; displayName: string | null } | null;
const ref = (value: unknown): Ref => (obj(value).id ? { id: str(obj(value).id), displayName: strOrNull(obj(value).displayName) } : null);

export interface PlatformSetting {
  key: string;
  group: string;
  valueType: SettingType;
  description: string;
  defaultValue: unknown;
  /** the platform-wide value in effect (staff value or default) */
  effective: unknown;
  /** the value staff set for the whole platform; null = the default is in effect */
  global: { value: unknown; updatedAt: string; updatedBy: Ref } | null;
  allowedScopes: SettingScope[];
  constraints: { min?: number; max?: number; maxLength?: number; options?: string[] };
  isPublic: boolean;
  hostEditable: boolean;
  superAdminOnly: boolean;
  canEdit: boolean;
  overrides: { scopeType: SettingScope; scopeId: string; scopeName: string | null; value: unknown; updatedAt: string; updatedBy: Ref }[];
}

export interface SettingChange {
  action: "set" | "clear";
  scopeType: SettingScope;
  scopeId: string | null;
  scopeName: string | null;
  before: unknown;
  after: unknown;
  by: Ref;
  at: string;
}

function toSetting(row: unknown): PlatformSetting {
  const s = obj(row);
  const c = obj(s.constraints);
  const global = s.global ? obj(s.global) : null;
  return {
    key: str(s.key),
    group: str(s.group, "general"),
    valueType: str(s.valueType) as SettingType,
    description: str(s.description),
    defaultValue: s.defaultValue,
    effective: s.effectiveGlobal,
    global: global ? { value: global.value, updatedAt: str(global.updatedAt), updatedBy: ref(global.updatedBy) } : null,
    allowedScopes: list(s.allowedScopes).map((x) => str(x) as SettingScope),
    constraints: {
      ...(typeof c.min === "number" ? { min: c.min } : {}),
      ...(typeof c.max === "number" ? { max: c.max } : {}),
      ...(typeof c.maxLength === "number" ? { maxLength: c.maxLength } : {}),
      ...(Array.isArray(c.options) ? { options: c.options.map((o) => str(o)) } : {}),
    },
    isPublic: bool(s.isPublic),
    hostEditable: bool(s.hostEditable),
    superAdminOnly: bool(s.superAdminOnly),
    canEdit: bool(s.canEdit),
    overrides: list(s.overrides).map((item) => {
      const o = obj(item);
      return { scopeType: str(o.scopeType) as SettingScope, scopeId: str(o.scopeId), scopeName: strOrNull(o.scopeName), value: o.value, updatedAt: str(o.updatedAt), updatedBy: ref(o.updatedBy) };
    }),
  };
}

export async function platformSettings(): Promise<PlatformSetting[]> {
  return list(obj(await apiRequest("/v1/admin/settings")).items).map(toSetting);
}

export async function platformSetting(key: string): Promise<(PlatformSetting & { history: SettingChange[] }) | null> {
  try {
    const raw = obj(await apiRequest(`/v1/admin/settings/${encodeURIComponent(key)}`));
    return {
      ...toSetting(raw),
      history: list(raw.history).map((item) => {
        const h = obj(item);
        return {
          action: str(h.action) === "clear" ? "clear" : "set", scopeType: str(h.scopeType) as SettingScope, scopeId: strOrNull(h.scopeId), scopeName: strOrNull(h.scopeName),
          before: h.before, after: h.after, by: ref(h.by), at: str(h.at),
        };
      }),
    };
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

export async function saveSetting(key: string, scopeType: SettingScope, scopeId: string | null, value: unknown): Promise<void> {
  await apiRequest(`/v1/admin/settings/${encodeURIComponent(key)}`, { method: "PUT", body: { scopeType, ...(scopeId ? { scopeId } : {}), value } });
}

export async function clearSetting(key: string, scopeType: SettingScope, scopeId: string | null): Promise<void> {
  await apiRequest(`/v1/admin/settings/${encodeURIComponent(key)}`, { method: "DELETE", query: { scopeType, ...(scopeId ? { scopeId } : {}) } });
}
