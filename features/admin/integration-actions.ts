"use server";

/*
 * File: features/admin/integration-actions.ts — server actions for API integration (web Sprint 19, Figma A1–A10).
 *
 * Why: the API integration pages connect, test and look after the companies Stayverz talks to. Each action checks
 * the console permission (integrations.manage, super admins only), checks the input, and calls the Stayverz API
 * (services/stayverz/integrations.ts); the API checks again and writes the audit log. The pages read the API on
 * every request, so the forms call router.refresh() after a change to show it. Key values pass through
 * here once, on their way to the API, and are never sent back to the browser.
 *
 * Actions → API:
 *   catalogueAction                 GET    /v1/admin/integrations/catalogue
 *   integrationAction               GET    /v1/admin/integrations/:code        (the connect wizard reloads it)
 *   saveKeysAction                  PUT    /v1/admin/integrations/:code/keys
 *   testIntegrationAction           POST   /v1/admin/integrations/:code/test
 *   integrationSettingsAction       PUT    /v1/admin/integrations/:code/settings
 *   pauseIntegrationAction          POST   /v1/admin/integrations/:code/pause | resume
 *   rotateKeysAction                POST   /v1/admin/integrations/:code/rotate
 *   disconnectIntegrationAction     DELETE /v1/admin/integrations/:code
 *   addCustomIntegrationAction      POST   /v1/admin/integrations/custom
 *   integrationLogAction            GET    /v1/admin/integrations/:code/logs/:id
 */
import { isApiError, userMessageFor } from "@/lib/api/errors";
import type { ActionResult } from "@/lib/api/types";
import { requirePermission } from "@/lib/auth/admin";
import { getRequestI18n } from "@/lib/i18n/server";
import {
  addCustomIntegration,
  disconnectIntegration,
  integrationCatalogue,
  integrationDetail,
  integrationLog,
  integrationSettings,
  pauseIntegration,
  rotateIntegrationKeys,
  saveIntegrationKeys,
  testIntegration,
  type AuthMethod,
  type CatalogueItem,
  type IntegrationCategory,
  type IntegrationDetail,
  type IntegrationEnv,
  type TestResult,
} from "@/services/stayverz/integrations";

/** Runs `work` for super admins (integrations.manage); errors become the message shown in the form. */
async function guarded<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    await requirePermission("integrations.manage");
    return { ok: true, data: await work() };
  } catch (error) {
    const { t } = await getRequestI18n();
    return { ok: false, message: userMessageFor(error, t), fieldErrors: isApiError(error) ? error.fieldErrors : undefined };
  }
}

/** A field error with a message from the integrations texts. */
async function bad<T>(field: string, key: "admin.integrations.err.code" | "admin.integrations.err.url" | "admin.integrations.err.name" | "admin.integrations.err.path" | "admin.integrations.err.limit" | "admin.integrations.err.keys"): Promise<ActionResult<T>> {
  const { t } = await getRequestI18n();
  return { ok: false, message: t(key), fieldErrors: { [field]: t(key) } };
}

const CODE = /^[a-z][a-z0-9_]{1,29}$/;
const ID = /^[0-9a-f-]{36}$/i;
const env = (v: string): IntegrationEnv => (v === "live" ? "live" : "test");

/** Only text values, trimmed, at most 4,000 characters; an empty one removes that key. */
function cleanValues(values: Record<string, string>): Record<string, string | null> | null {
  const out: Record<string, string | null> = {};
  for (const [k, v] of Object.entries(values)) {
    if (!/^[a-z_]{2,40}$/.test(k) || typeof v !== "string" || v.length > 4000) return null;
    out[k] = v.trim() === "" ? null : v.trim();
  }
  return out;
}

export async function catalogueAction(): Promise<ActionResult<CatalogueItem[]>> {
  return guarded(() => integrationCatalogue());
}

export async function integrationAction(code: string): Promise<ActionResult<IntegrationDetail>> {
  if (!CODE.test(code)) return bad("code", "admin.integrations.err.code");
  return guarded(() => integrationDetail(code));
}

/** Saves the keys typed in the form. Empty secret boxes are left out, so a saved secret is kept. */
export async function saveKeysAction(code: string, environment: string, values: Record<string, string>): Promise<ActionResult<IntegrationDetail>> {
  if (!CODE.test(code)) return bad("code", "admin.integrations.err.code");
  const clean = cleanValues(Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim() !== "")));
  if (!clean) return bad("values", "admin.integrations.err.keys");
  const result = await guarded(() => saveIntegrationKeys(code, env(environment), clean));
  return result;
}

export async function testIntegrationAction(code: string, environment?: string): Promise<ActionResult<TestResult>> {
  if (!CODE.test(code)) return bad("code", "admin.integrations.err.code");
  const result = await guarded(() => testIntegration(code, environment ? env(environment) : undefined));
  return result;
}

/** Uses, checkout, daily limit (taka in the form, paisa to the API), environment, and "go live". */
export async function integrationSettingsAction(code: string, input: { uses: string[]; showAtCheckout: boolean; dailyLimitTaka: string; environment: string; activate: boolean }): Promise<ActionResult<IntegrationDetail>> {
  if (!CODE.test(code)) return bad("code", "admin.integrations.err.code");
  const limitText = input.dailyLimitTaka.replace(/[,\s৳]/g, "");
  const limit = limitText === "" ? null : Number(limitText);
  if (limit !== null && (!Number.isFinite(limit) || limit < 1 || limit > 1_000_000_000)) return bad("dailyLimitPaisa", "admin.integrations.err.limit");
  const result = await guarded(() =>
    integrationSettings(code, {
      uses: input.uses.filter((u) => /^[a-z_]{2,40}$/.test(u)).slice(0, 10),
      showAtCheckout: input.showAtCheckout,
      dailyLimitPaisa: limit === null ? null : Math.round(limit * 100),
      environment: env(input.environment),
      activate: input.activate,
    }),
  );
  return result;
}

export async function pauseIntegrationAction(code: string, paused: boolean): Promise<ActionResult<IntegrationDetail>> {
  if (!CODE.test(code)) return bad("code", "admin.integrations.err.code");
  const result = await guarded(() => pauseIntegration(code, paused));
  return result;
}

export async function rotateKeysAction(code: string, values: Record<string, string>): Promise<ActionResult<IntegrationDetail>> {
  if (!CODE.test(code)) return bad("code", "admin.integrations.err.code");
  const clean = cleanValues(Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim() !== "")));
  if (!clean || !Object.keys(clean).length) return bad("values", "admin.integrations.err.keys");
  const result = await guarded(() => rotateIntegrationKeys(code, clean as Record<string, string>));
  return result;
}

export async function disconnectIntegrationAction(code: string, confirmName: string): Promise<ActionResult<null>> {
  if (!CODE.test(code)) return bad("code", "admin.integrations.err.code");
  if (!confirmName.trim() || confirmName.length > 80) return bad("confirmName", "admin.integrations.err.name");
  const result = await guarded(async () => {
    await disconnectIntegration(code, confirmName.trim());
    return null;
  });
  return result;
}

export async function addCustomIntegrationAction(input: { name: string; category: string; categoryLabel: string; baseUrl: string; authMethod: string; headerName: string; tokenUrl: string; values: Record<string, string>; testMethod: string; testPath: string }): Promise<ActionResult<{ saved: boolean; code: string | null; test: TestResult | null }>> {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 60) return bad("name", "admin.integrations.err.name");
  if (!/^https?:\/\/[^\s]+$/.test(input.baseUrl.trim())) return bad("baseUrl", "admin.integrations.err.url");
  const method: AuthMethod = input.authMethod === "oauth2" || input.authMethod === "basic" ? input.authMethod : "api_key";
  if (method === "oauth2" && !/^https?:\/\/[^\s]+$/.test(input.tokenUrl.trim())) return bad("tokenUrl", "admin.integrations.err.url");
  const path = input.testPath.trim() || "/";
  if (!/^\/[^\s]{0,199}$/.test(path)) return bad("testPath", "admin.integrations.err.path");
  const values = cleanValues(input.values);
  if (!values) return bad("values", "admin.integrations.err.keys");
  const categories: IntegrationCategory[] = ["payments", "sms_email", "ai", "maps", "identity", "sign_in", "other"];
  const result = await guarded(() =>
    addCustomIntegration({
      name,
      category: categories.includes(input.category as IntegrationCategory) ? (input.category as IntegrationCategory) : "other",
      categoryLabel: input.categoryLabel.trim().slice(0, 40) || undefined,
      baseUrl: input.baseUrl.trim(),
      auth: { method, headerName: method === "api_key" ? input.headerName.trim() || undefined : undefined, tokenUrl: method === "oauth2" ? input.tokenUrl.trim() : undefined },
      values: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v ?? ""])),
      testRequest: { method: input.testMethod === "POST" || input.testMethod === "HEAD" ? input.testMethod : "GET", path },
    }),
  );
  return result;
}

export async function integrationLogAction(code: string, id: string) {
  if (!CODE.test(code) || !ID.test(id)) return bad<Awaited<ReturnType<typeof integrationLog>>>("id", "admin.integrations.err.code");
  return guarded(() => integrationLog(code, id));
}
