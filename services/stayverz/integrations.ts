import "server-only";

/*
 * File: services/stayverz/integrations.ts — the API integration area on the Stayverz API (web Sprint 19, API Sprint 63).
 *
 * Why: the console's API integration pages (Figma A1–A10) list, connect, test and look after the companies
 * Stayverz talks to. This adapter turns the API's answers into the shapes the pages use; secrets never come back
 * from the API (only their last 4 characters), so nothing here can show one.
 *
 * API calls (all need integrations.manage — super admins only):
 *   GET    /v1/admin/integrations                 list + figures            → listIntegrations()
 *   GET    /v1/admin/integrations/catalogue       ready presets             → integrationCatalogue()
 *   POST   /v1/admin/integrations/custom          add a custom API          → addCustomIntegration()
 *   GET    /v1/admin/integrations/:code           one integration           → integrationDetail()
 *   PUT    /v1/admin/integrations/:code/keys      save keys                 → saveIntegrationKeys()
 *   POST   /v1/admin/integrations/:code/test      run the checks            → testIntegration()
 *   PUT    /v1/admin/integrations/:code/settings  uses, checkout, go live   → integrationSettings()
 *   POST   /v1/admin/integrations/:code/pause     pause                     → pauseIntegration()
 *   POST   /v1/admin/integrations/:code/resume    resume                    → pauseIntegration(code, false)
 *   POST   /v1/admin/integrations/:code/rotate    new keys                  → rotateIntegrationKeys()
 *   DELETE /v1/admin/integrations/:code           disconnect                → disconnectIntegration()
 *   GET    /v1/admin/integrations/:code/logs      calls (paged)             → integrationLogs()
 *   GET    /v1/admin/integrations/:code/logs/:id  one call                  → integrationLog()
 */
import { apiRequest } from "@/lib/api/client";
import { bool, list, num, obj, str, strOrNull, type Json } from "./parse";

export type IntegrationCategory = "payments" | "sms_email" | "ai" | "maps" | "identity" | "sign_in" | "other";
export type IntegrationHealth = "healthy" | "failing" | "key_expires_soon" | "not_connected" | "setup" | "paused";
export type IntegrationEnv = "test" | "live";
export type AuthMethod = "api_key" | "oauth2" | "basic";

const CATEGORIES: IntegrationCategory[] = ["payments", "sms_email", "ai", "maps", "identity", "sign_in", "other"];
const HEALTHS: IntegrationHealth[] = ["healthy", "failing", "key_expires_soon", "not_connected", "setup", "paused"];
const category = (v: unknown): IntegrationCategory => (CATEGORIES.includes(v as IntegrationCategory) ? (v as IntegrationCategory) : "other");
const health = (v: unknown): IntegrationHealth => (HEALTHS.includes(v as IntegrationHealth) ? (v as IntegrationHealth) : "not_connected");
const env = (v: unknown): IntegrationEnv => (v === "live" ? "live" : "test");
const numOrNull = (v: unknown) => (v === null || v === undefined ? null : num(v));

export interface IntegrationRow {
  code: string;
  name: string;
  category: IntegrationCategory;
  vendor: string | null;
  custom: boolean;
  environment: IntegrationEnv;
  status: "setup" | "active" | "paused";
  uses: string[];
  health: IntegrationHealth;
  keyDueInDays: number | null;
  lastCallAt: string | null;
  callsToday: number;
  inUse: boolean;
}

export interface IntegrationList {
  generatedAt: string;
  summary: { total: number; connected: number; live: number; needsAttention: number; failing: number; keyExpiring: number; notConnected: number; paused: number; callsToday: number; successRateToday: number | null };
  items: IntegrationRow[];
}

export interface PresetField {
  key: string;
  label: string;
  secret: boolean;
  optional: boolean;
}

export interface CatalogueItem {
  code: string;
  name: string;
  category: IntegrationCategory;
  vendor: string;
  inUse: boolean;
  checkout: boolean;
  uses: string[];
  connected: boolean;
  fields: PresetField[];
  baseUrl: { test: string; live: string };
}

export interface CheckResult {
  name: "keys" | "reach" | "sign_in" | "callback";
  status: "passed" | "failed" | "skipped" | "info";
  detail: string;
  fix: string | null;
}

export interface TestResult {
  at: string;
  environment: IntegrationEnv;
  ok: boolean;
  checks: CheckResult[];
}

export interface MaskedKey extends PresetField {
  set: boolean;
  /** non-secret keys only */
  value: string | null;
  /** secrets: the last 4 characters, e.g. ••••7f3a */
  hint: string | null;
}

export interface IntegrationCall {
  id: string;
  at: string;
  direction: "in" | "out";
  method: string;
  path: string;
  status: number | null;
  ok: boolean;
  durationMs: number | null;
  requestId: string | null;
  bookingId: string | null;
  error: string | null;
}

export interface IntegrationDetail {
  code: string;
  name: string;
  category: IntegrationCategory;
  vendor: string | null;
  custom: boolean;
  inUse: boolean;
  checkout: boolean;
  connected: boolean;
  environment: IntegrationEnv;
  status: "setup" | "active" | "paused";
  health: IntegrationHealth;
  keyDueInDays: number | null;
  uses: string[];
  availableUses: string[];
  showAtCheckout: boolean;
  dailyLimitPaisa: number | null;
  baseUrl: { test: string; live: string };
  auth: { method: AuthMethod; headerName?: string; tokenUrl?: string } | null;
  testRequest: { method: string; path: string } | null;
  callbackUrl: string | null;
  keys: { test: MaskedKey[]; live: MaskedKey[] };
  keysRotatedAt: string | null;
  previousKeysUntil: string | null;
  liveSince: string | null;
  connectedAt: string | null;
  lastTest: TestResult | null;
  figures: { callsToday: number; successRateToday: number | null; averageReplyMs: number | null; lastError: { at: string; status: number | null; error: string | null } | null };
  recentCalls: IntegrationCall[];
  usage: { day: string; calls: number; failed: number }[];
}

const uses = (v: unknown) => list(v).map((u) => str(u)).filter(Boolean);
const field = (v: unknown): PresetField => {
  const f = obj(v);
  return { key: str(f.key), label: str(f.label), secret: bool(f.secret), optional: bool(f.optional) };
};
const check = (v: unknown): CheckResult => {
  const c = obj(v);
  const status = str(c.status);
  return { name: str(c.name) as CheckResult["name"], status: status === "passed" || status === "failed" || status === "skipped" ? status : "info", detail: str(c.detail), fix: strOrNull(c.fix) };
};
const testResult = (v: unknown): TestResult | null => {
  if (!v || typeof v !== "object") return null;
  const t = obj(v);
  return { at: str(t.at), environment: env(t.environment), ok: bool(t.ok), checks: list(t.checks).map(check) };
};
const call = (v: unknown): IntegrationCall => {
  const c = obj(v);
  return { id: str(c.id), at: str(c.at), direction: c.direction === "in" ? "in" : "out", method: str(c.method), path: str(c.path), status: numOrNull(c.status), ok: bool(c.ok), durationMs: numOrNull(c.durationMs), requestId: strOrNull(c.requestId), bookingId: strOrNull(c.bookingId), error: strOrNull(c.error) };
};
const masked = (v: unknown): MaskedKey => {
  const k = obj(v);
  return { ...field(v), set: bool(k.set), value: strOrNull(k.value), hint: strOrNull(k.hint) };
};

export async function listIntegrations(): Promise<IntegrationList> {
  const b = obj(await apiRequest("/v1/admin/integrations"));
  const s = obj(b.summary);
  return {
    generatedAt: str(b.generatedAt),
    summary: { total: num(s.total), connected: num(s.connected), live: num(s.live), needsAttention: num(s.needsAttention), failing: num(s.failing), keyExpiring: num(s.keyExpiring), notConnected: num(s.notConnected), paused: num(s.paused), callsToday: num(s.callsToday), successRateToday: numOrNull(s.successRateToday) },
    items: list(b.items).map((row) => {
      const r = obj(row);
      const st = str(r.status);
      return { code: str(r.code), name: str(r.name), category: category(r.category), vendor: strOrNull(r.vendor), custom: bool(r.custom), environment: env(r.environment), status: st === "active" || st === "paused" ? st : "setup", uses: uses(r.uses), health: health(r.health), keyDueInDays: numOrNull(r.keyDueInDays), lastCallAt: strOrNull(r.lastCallAt), callsToday: num(r.callsToday), inUse: bool(r.inUse) };
    }),
  };
}

export async function integrationCatalogue(): Promise<CatalogueItem[]> {
  const b = obj(await apiRequest("/v1/admin/integrations/catalogue"));
  return list(b.items).map((row) => {
    const r = obj(row);
    const u = obj(r.baseUrl);
    return { code: str(r.code), name: str(r.name), category: category(r.category), vendor: str(r.vendor), inUse: bool(r.inUse), checkout: bool(r.checkout), uses: uses(r.uses), connected: bool(r.connected), fields: list(r.fields).map(field), baseUrl: { test: str(u.test), live: str(u.live) } };
  });
}

function toDetail(v: unknown): IntegrationDetail {
  const d = obj(v);
  const k = obj(d.keys);
  const f = obj(d.figures);
  const le = d.figures && obj(f).lastError ? obj(f.lastError) : null;
  const st = str(d.status);
  const auth = d.auth && typeof d.auth === "object" ? (obj(d.auth) as Json) : null;
  const tr = d.testRequest && typeof d.testRequest === "object" ? obj(d.testRequest) : null;
  const bu = obj(d.baseUrl);
  return {
    code: str(d.code),
    name: str(d.name),
    category: category(d.category),
    vendor: strOrNull(d.vendor),
    custom: bool(d.custom),
    inUse: bool(d.inUse),
    checkout: bool(d.checkout),
    connected: bool(d.connected),
    environment: env(d.environment),
    status: st === "active" || st === "paused" ? st : "setup",
    health: health(d.health),
    keyDueInDays: numOrNull(d.keyDueInDays),
    uses: uses(d.uses),
    availableUses: uses(d.availableUses),
    showAtCheckout: bool(d.showAtCheckout),
    dailyLimitPaisa: numOrNull(d.dailyLimitPaisa),
    baseUrl: { test: str(bu.test), live: str(bu.live) },
    auth: auth ? { method: (str(auth.method) || "api_key") as AuthMethod, headerName: strOrNull(auth.headerName) ?? undefined, tokenUrl: strOrNull(auth.tokenUrl) ?? undefined } : null,
    testRequest: tr ? { method: str(tr.method), path: str(tr.path) } : null,
    callbackUrl: strOrNull(d.callbackUrl),
    keys: { test: list(k.test).map(masked), live: list(k.live).map(masked) },
    keysRotatedAt: strOrNull(d.keysRotatedAt),
    previousKeysUntil: strOrNull(d.previousKeysUntil),
    liveSince: strOrNull(d.liveSince),
    connectedAt: strOrNull(d.connectedAt),
    lastTest: testResult(d.lastTest),
    figures: { callsToday: num(f.callsToday), successRateToday: numOrNull(f.successRateToday), averageReplyMs: numOrNull(f.averageReplyMs), lastError: le ? { at: str(le.at), status: numOrNull(le.status), error: strOrNull(le.error) } : null },
    recentCalls: list(d.recentCalls).map(call),
    usage: list(d.usage).map((u) => ({ day: str(obj(u).day), calls: num(obj(u).calls), failed: num(obj(u).failed) })),
  };
}

export async function integrationDetail(code: string): Promise<IntegrationDetail> {
  return toDetail(await apiRequest(`/v1/admin/integrations/${encodeURIComponent(code)}`));
}

export async function saveIntegrationKeys(code: string, environment: IntegrationEnv, values: Record<string, string | null>): Promise<IntegrationDetail> {
  return toDetail(await apiRequest(`/v1/admin/integrations/${encodeURIComponent(code)}/keys`, { method: "PUT", body: { environment, values } }));
}

export async function testIntegration(code: string, environment?: IntegrationEnv): Promise<TestResult> {
  const r = testResult(await apiRequest(`/v1/admin/integrations/${encodeURIComponent(code)}/test`, { method: "POST", body: environment ? { environment } : {} }));
  if (!r) throw new Error("The test gave no result");
  return r;
}

export async function integrationSettings(code: string, body: { uses?: string[]; showAtCheckout?: boolean; dailyLimitPaisa?: number | null; environment?: IntegrationEnv; activate?: boolean }): Promise<IntegrationDetail> {
  return toDetail(await apiRequest(`/v1/admin/integrations/${encodeURIComponent(code)}/settings`, { method: "PUT", body }));
}

export async function pauseIntegration(code: string, paused: boolean): Promise<IntegrationDetail> {
  return toDetail(await apiRequest(`/v1/admin/integrations/${encodeURIComponent(code)}/${paused ? "pause" : "resume"}`, { method: "POST", body: {} }));
}

export async function rotateIntegrationKeys(code: string, values: Record<string, string>): Promise<IntegrationDetail> {
  return toDetail(await apiRequest(`/v1/admin/integrations/${encodeURIComponent(code)}/rotate`, { method: "POST", body: { values } }));
}

export async function disconnectIntegration(code: string, confirmName: string): Promise<void> {
  await apiRequest(`/v1/admin/integrations/${encodeURIComponent(code)}`, { method: "DELETE", body: { confirmName } });
}

export async function addCustomIntegration(body: { name: string; category: IntegrationCategory; categoryLabel?: string; baseUrl: string; auth: { method: AuthMethod; headerName?: string; tokenUrl?: string }; values: Record<string, string>; testRequest: { method: "GET" | "POST" | "HEAD"; path: string } }): Promise<{ saved: boolean; code: string | null; test: TestResult | null }> {
  const r = obj(await apiRequest("/v1/admin/integrations/custom", { method: "POST", body }));
  return { saved: bool(r.saved), code: strOrNull(r.code), test: testResult(r.test) };
}

export async function integrationLogs(code: string, q: { page: number; pageSize: number; ok?: "true" | "false"; direction?: "in" | "out" }) {
  const b = obj(await apiRequest(`/v1/admin/integrations/${encodeURIComponent(code)}/logs`, { query: q }));
  return { items: list(b.items).map(call), total: num(b.total), page: num(b.page, q.page), pageSize: num(b.pageSize, q.pageSize) };
}

export async function integrationLog(code: string, id: string): Promise<IntegrationCall & { request: unknown; reply: unknown }> {
  const b = obj(await apiRequest(`/v1/admin/integrations/${encodeURIComponent(code)}/logs/${encodeURIComponent(id)}`));
  return { ...call(b), request: b.request ?? null, reply: b.reply ?? null };
}
