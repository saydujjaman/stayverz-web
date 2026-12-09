/**
 * Generates the machine-readable and per-endpoint parts of the Admin backend
 * handoff in docs/backend/admin/ from catalog.mjs, filters.mjs and the
 * TypeScript DTOs:
 *   ADMIN_OPENAPI.yaml, ADMIN_POSTMAN_COLLECTION.json, ADMIN_API_CATALOG.md,
 *   ADMIN_API_SPECIFICATION.md, ADMIN_FILTERING_AND_PAGINATION.md
 * Run: npm run docs:admin-api
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ENDPOINTS, EXTRA_QUERY, MODULES, QUERY, VALIDATION } from "./catalog.mjs";
import { FILTER_SETS } from "./filters.mjs";
import { readSchemas } from "./schemas.mjs";

const root = join(import.meta.dirname, "..", "..");
const out = join(root, "docs", "backend", "admin");
mkdirSync(out, { recursive: true });

const schemas = readSchemas(root);
const BASE = "/api/v1";
const ERROR_CODES = {
  400: ["validation_failed", "The request is malformed or a field is invalid (fieldErrors lists each field)."],
  401: ["unauthenticated", "No token, or the token expired or was revoked."],
  403: ["forbidden", "Missing permission, 2FA not verified (`two_factor_required`), or a separation-of-duties rule."],
  404: ["not_found", "The resource does not exist or the caller may not know it exists."],
  409: ["conflict", "State or booking conflict: wrong status, already acted, dates taken, version changed."],
  410: ["gone", "The export file expired."],
  422: ["business_rule", "Well-formed but refused by a business rule (code names the rule)."],
  423: ["account_locked", "Too many failed sign-ins."],
  429: ["rate_limited", "Too many requests; see Retry-After."],
  500: ["internal_error", "Unexpected server error; includes requestId."],
};

// ------------------------------------------------------------ schema helpers

function schemaFor(value) {
  if (value === undefined) return undefined;
  if (typeof value !== "string") return value;
  const page = value.match(/^Page<(\w+)>$/);
  if (page) return { $ref: `#/components/schemas/Page_${page[1]}` };
  const arr = value.match(/^(\w+)\[\]$/);
  if (arr) return { type: "array", items: { $ref: `#/components/schemas/${arr[1]}` } };
  return { $ref: `#/components/schemas/${value}` };
}
const pageTypes = new Set(ENDPOINTS.map((e) => (typeof e.resp === "string" ? e.resp.match(/^Page<(\w+)>$/)?.[1] : null)).filter(Boolean));

function referenced(value, found = new Set()) {
  if (Array.isArray(value)) value.forEach((item) => referenced(item, found));
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (key === "$ref" && typeof item === "string") found.add(item.split("/").pop());
      else referenced(item, found);
    }
  }
  return found;
}

function check() {
  const problems = [];
  const ids = new Set();
  for (const e of ENDPOINTS) {
    if (ids.has(e.id)) problems.push(`duplicate id ${e.id}`);
    ids.add(e.id);
    for (const value of [e.body, e.resp]) {
      for (const name of referenced(schemaFor(value))) if (!name.startsWith("Page_") && !schemas[name]) problems.push(`${e.id}: unknown schema ${name}`);
    }
    for (const name of e.q ?? []) if (!QUERY[name] && !EXTRA_QUERY[name]) problems.push(`${e.id}: unknown query ${name}`);
    if (!e.perm) problems.push(`${e.id}: no permission`);
  }
  for (const name of pageTypes) if (!schemas[name]) problems.push(`page of unknown ${name}`);
  if (problems.length) throw new Error(problems.join("\n"));
}
check();

// ------------------------------------------------------------ examples

function exampleOf(schema, name = "", depth = 0) {
  if (!schema || depth > 6) return null;
  if (schema.$ref) {
    const target = schema.$ref.split("/").pop();
    if (target.startsWith("Page_")) {
      const item = target.slice(5);
      return { items: [exampleOf(schemas[item], item, depth + 1)], total: 1, page: 1, pageSize: 20 };
    }
    return exampleOf(schemas[target], target, depth + 1);
  }
  if (schema.allOf) return Object.assign({}, ...schema.allOf.map((part) => exampleOf(part, name, depth + 1)));
  if (schema.anyOf) return exampleOf(schema.anyOf.find((option) => option.type !== "null") ?? schema.anyOf[0], name, depth + 1);
  if (schema.const !== undefined) return schema.const;
  if (schema.enum) return schema.enum.find((value) => value !== null) ?? null;
  const type = Array.isArray(schema.type) ? schema.type.find((t) => t !== "null") : schema.type;
  if (type === "object" || schema.properties) {
    const result = {};
    for (const [key, prop] of Object.entries(schema.properties ?? {})) {
      if (depth > 4 && !(schema.required ?? []).includes(key)) continue;
      result[key] = exampleOf(prop, key, depth + 1);
    }
    return result;
  }
  if (type === "array") return depth > 4 ? [] : [exampleOf(schema.items, name, depth + 1)].filter((item) => item !== null);
  if (type === "boolean") return false;
  if (type === "integer" || type === "number") {
    if (/amount|price|total|fee|balance|earnings|spent|gross|net|commission|payout|limit/i.test(name)) return 12500;
    if (/rate/i.test(name)) return 12;
    return schema.minimum ?? 1;
  }
  if (type === "string") {
    if (schema.format === "date") return "2026-12-20";
    if (schema.format === "date-time" || /At$|^at$|since/.test(name)) return "2026-12-07T10:30:00+06:00";
    if (schema.format === "email" || /email/i.test(name)) return "rahim@example.com";
    if (schema.pattern?.includes("{4}-[0-9]{2}$")) return "2026-12";
    if (/^id$|Id$/.test(name)) return "id_1042";
    if (/url/i.test(name)) return "https://files.styverze.com/signed/abc?expires=1765080000";
    if (/phone/i.test(name)) return "+8801712345678";
    if (/code$/i.test(name)) return "STV-2412";
    if (/name/i.test(name)) return "Rahim Uddin";
    if (name === "reason") return "Verified with the host by phone";
    return "text";
  }
  return null;
}

// ------------------------------------------------------------ OpenAPI

const pathParams = (path) => [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
const permText = (perm) =>
  ({ public: "Public (no token)", session: "Any signed-in user", staff: "Any staff (admin or super_admin)", super_admin: "Super Admin only" })[perm] ?? `Permission \`${perm}\``;
const isMutation = (e) => e.m !== "GET";
/** Admin mutations carry `reason`; auth, two-factor, realtime and read receipts do not. */
const takesReason = (e) => isMutation(e) && e.p.startsWith("/admin/") && !e.p.startsWith("/admin/me/") && e.id !== "markConversationRead";

function requestBody(e) {
  if (!isMutation(e)) return undefined;
  const body = schemaFor(e.body) ?? { type: "object", properties: {} };
  if (!takesReason(e)) {
    if (!e.body) return undefined;
    return { required: true, content: { "application/json": { schema: body, example: exampleOf(body) ?? {} } } };
  }
  const reason = { type: "string", maxLength: 500, description: e.reason === "required" ? "Required, at least 5 characters (sensitive action)." : "Optional; stored in the audit entry." };
  const withReason = { allOf: [body, { type: "object", properties: { reason }, ...(e.reason === "required" ? { required: ["reason"] } : {}) }] };
  return { required: true, content: { "application/json": { schema: withReason, example: { ...(exampleOf(body) ?? {}), reason: e.reason === "required" ? "Verified with the host by phone" : "" } } } };
}

function operation(e) {
  const params = [
    ...pathParams(e.p).map((name) => ({ name, in: "path", required: true, schema: { type: "string" }, description: name === "id" ? "Resource id (opaque, stable)." : `${name} (opaque id or key).` })),
    ...(e.q ?? []).map((name) => {
      const spec = QUERY[name] ?? EXTRA_QUERY[name];
      return { name, in: "query", required: ["from", "to"].includes(name) && e.id === "getListingAvailability", schema: spec.schema, description: spec.desc };
    }),
    { $ref: "#/components/parameters/AcceptLanguage" },
    { $ref: "#/components/parameters/RequestId" },
  ];
  if (e.idem) params.push({ $ref: "#/components/parameters/IdempotencyKey" });
  const responses = {
    200: { description: "Success", content: { "application/json": { schema: { allOf: [{ $ref: "#/components/schemas/SuccessEnvelope" }, { type: "object", properties: { data: schemaFor(e.resp) } }] } } } },
  };
  const statuses = new Set([400, ...(e.perm === "public" ? [] : [401]), ...(["public", "session"].includes(e.perm) ? [] : [403]), 429, 500, ...(e.errors ?? [])]);
  for (const status of [...statuses].sort()) responses[status] = { $ref: `#/components/responses/E${status}` };
  const description = [
    `**Permission:** ${permText(e.perm)}.`,
    e.reason ? `**Reason:** ${e.reason}.` : null,
    e.idem ? "**Idempotency-Key:** required." : null,
    e.audit ? `**Audit:** \`${e.audit}\`.` : null,
    ...(e.rules ?? []).map((rule) => `- ${rule}`),
  ]
    .filter(Boolean)
    .join("\n");
  return {
    operationId: e.id,
    summary: e.sum,
    description,
    tags: [MODULES.find(([key]) => key === e.mod)[1]],
    security: e.perm === "public" ? [] : [{ bearerAuth: [] }],
    "x-permission": e.perm,
    ...(e.audit ? { "x-audit-event": e.audit } : {}),
    "x-entities": e.ent ?? [],
    parameters: params,
    ...(requestBody(e) ? { requestBody: requestBody(e) } : {}),
    responses,
  };
}

function errorResponse(status) {
  const [code, description] = ERROR_CODES[status];
  const example = {
    success: false,
    data: null,
    code,
    message: description,
    errors: status === 400 ? [{ field: "status", message: "Must be one of: active, blocked, suspended" }] : [],
    requestId: "req_01HZX3",
  };
  return { description, content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorEnvelope" }, example } } };
}

const components = {
  securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", description: "Session token issued by /auth/login, sent by the Next.js server only." } },
  parameters: {
    AcceptLanguage: { name: "Accept-Language", in: "header", required: false, schema: { type: "string", default: "en" }, description: "Language of `message` texts (en, bn, or an enabled signed-in language)." },
    RequestId: { name: "X-Request-Id", in: "header", required: false, schema: { type: "string" }, description: "Correlation id; echoed in responses and logs." },
    IdempotencyKey: { name: "Idempotency-Key", in: "header", required: true, schema: { type: "string", minLength: 16, maxLength: 80 }, description: "Unique per intended operation. Same key + same body within 24 h returns the first result; same key + different body is 409 `idempotency_mismatch`." },
  },
  responses: Object.fromEntries(Object.keys(ERROR_CODES).map((status) => [`E${status}`, errorResponse(Number(status))])),
  schemas: {
    SuccessEnvelope: { type: "object", required: ["success", "data", "message"], properties: { success: { const: true }, data: {}, message: { type: "string" } } },
    ErrorEnvelope: {
      type: "object",
      required: ["success", "data", "message", "errors"],
      properties: {
        success: { const: false },
        data: { type: "null" },
        code: { type: "string", description: "Stable machine code (see ADMIN_API_SPECIFICATION.md → Errors)." },
        message: { type: "string", description: "Human text in the request language; shown to staff." },
        errors: { type: "array", items: { type: "object", required: ["field", "message"], properties: { field: { type: "string", description: "Dot path, e.g. amenityGroups.0.label" }, message: { type: "string" } } } },
        requestId: { type: "string" },
      },
    },
    ...Object.fromEntries([...pageTypes].map((name) => [`Page_${name}`, { type: "object", required: ["items", "total", "page", "pageSize"], properties: { items: { type: "array", items: { $ref: `#/components/schemas/${name}` } }, total: { type: "integer", minimum: 0 }, page: { type: "integer", minimum: 1 }, pageSize: { type: "integer", enum: [10, 20, 50] } } }])),
    ...schemas,
  },
};

const paths = {};
for (const e of ENDPOINTS) {
  const key = `${BASE}${e.p}`;
  paths[key] ??= {};
  paths[key][e.m.toLowerCase()] = operation(e);
}

const openapi = {
  openapi: "3.1.0",
  info: {
    title: "Stayverz Admin and Super Admin API",
    version: "1.0.0-proposed",
    description: "PROPOSED contract for the Node.js backend, matching the Admin console frontend (services/http/admin.ts, services/http/admin-ops.ts). Nothing here is implemented on the backend yet. Generated by scripts/admin-api-docs; read ADMIN_API_SPECIFICATION.md for conventions.",
  },
  servers: [{ url: "https://api.styverze.com", description: "Production (example origin; set NEXT_PUBLIC_API_BASE_URL)" }, { url: "http://localhost:4000", description: "Local backend (example)" }],
  tags: MODULES.map(([, name, description]) => ({ name, description })),
  paths,
  components,
};

// Minimal YAML writer: every string is a JSON (double-quoted) scalar, which YAML accepts as is.
function yaml(value, indent = 0) {
  const pad = " ".repeat(indent);
  const key = (k) => (/^[A-Za-z_$][A-Za-z0-9_$.-]*$/.test(k) ? k : JSON.stringify(k));
  const scalar = (v) => (v === null ? "null" : typeof v === "string" ? JSON.stringify(v) : String(v));
  if (Array.isArray(value)) {
    if (!value.length) return "[]";
    return value
      .map((item) => {
        if (item !== null && typeof item === "object" && (Array.isArray(item) ? item.length : Object.keys(item).length)) {
          const inner = yaml(item, indent + 2);
          return `${pad}- ${inner.trimStart()}`;
        }
        return `${pad}- ${item !== null && typeof item === "object" ? (Array.isArray(item) ? "[]" : "{}") : scalar(item)}`;
      })
      .join("\n");
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    if (!entries.length) return "{}";
    return entries
      .map(([k, v]) => {
        if (v !== null && typeof v === "object" && (Array.isArray(v) ? v.length : Object.keys(v).length)) return `${pad}${key(k)}:\n${yaml(v, indent + 2)}`;
        return `${pad}${key(k)}: ${v !== null && typeof v === "object" ? (Array.isArray(v) ? "[]" : "{}") : scalar(v)}`;
      })
      .join("\n");
  }
  return scalar(value);
}

writeFileSync(join(out, "ADMIN_OPENAPI.yaml"), `# Generated by scripts/admin-api-docs/generate.mjs. Do not edit by hand.\n${yaml(openapi)}\n`);

// ------------------------------------------------------------ Postman

const postmanUrl = (e) => {
  const path = e.p.replace(/\{(\w+)\}/g, ":$1");
  const segments = `api/v1${path}`.split("/").filter(Boolean);
  const query = (e.q ?? []).map((name) => ({ key: name, value: name === "page" ? "1" : name === "pageSize" ? "20" : "", disabled: !["page", "pageSize"].includes(name) }));
  return {
    raw: `{{baseUrl}}/api/v1${path}${query.length ? `?${query.filter((q) => !q.disabled).map((q) => `${q.key}=${q.value}`).join("&")}` : ""}`,
    host: ["{{baseUrl}}"],
    path: segments,
    ...(query.length ? { query } : {}),
    ...(pathParams(e.p).length ? { variable: pathParams(e.p).map((name) => ({ key: name, value: `{{${name}}}` })) } : {}),
  };
};

const postman = {
  info: {
    name: "Stayverz Admin API (proposed)",
    _postman_id: "6a0d3c7e-2f1b-4c55-9d0e-6f7a8b9c0d1e",
    description: "Generated from docs/backend/admin. Set `baseUrl`, then run Auth → Sign in: its test script stores `token`. Staff must pass 2FA verify before other admin calls.",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  auth: { type: "bearer", bearer: [{ key: "token", value: "{{token}}", type: "string" }] },
  variable: [
    { key: "baseUrl", value: "http://localhost:4000" },
    { key: "token", value: "" },
    ...[...new Set(ENDPOINTS.flatMap((e) => pathParams(e.p)))].map((key) => ({ key, value: "" })),
  ],
  item: MODULES.map(([key, name]) => ({
    name,
    item: ENDPOINTS.filter((e) => e.mod === key).map((e) => {
      const headers = [{ key: "Accept", value: "application/json" }, { key: "Accept-Language", value: "en" }];
      if (requestBody(e)) headers.push({ key: "Content-Type", value: "application/json" });
      if (e.idem) headers.push({ key: "Idempotency-Key", value: "{{$guid}}" });
      const item = {
        name: e.sum,
        request: {
          method: e.m,
          header: headers,
          ...(e.perm === "public" ? { auth: { type: "noauth" } } : {}),
          url: postmanUrl(e),
          description: `${permText(e.perm)}. ${(e.rules ?? []).join(" ")}`.trim(),
          ...(requestBody(e) ? { body: { mode: "raw", raw: JSON.stringify(requestBody(e).content["application/json"].example, null, 2), options: { raw: { language: "json" } } } } : {}),
        },
      };
      if (e.id === "login") {
        item.event = [{ listen: "test", script: { type: "text/javascript", exec: ["const body = pm.response.json();", "if (body && body.success && body.data && body.data.token) pm.collectionVariables.set('token', body.data.token);"] } }];
      }
      return item;
    }),
  })),
};
writeFileSync(join(out, "ADMIN_POSTMAN_COLLECTION.json"), `${JSON.stringify(postman, null, 2)}\n`);

// ------------------------------------------------------------ Markdown

const esc = (text) => String(text).replaceAll("|", "\\|");
const typeLabel = (value) => (value === undefined ? "—" : typeof value === "string" ? `\`${value}\`` : "inline object");
const header = (title, intro) => `<!-- Generated by scripts/admin-api-docs/generate.mjs (npm run docs:admin-api). Edit the catalogue, not this file. -->\n\n# ${title}\n\n${intro}\n`;

// Catalogue
let catalog = header(
  "Admin API catalogue",
  `Every endpoint the Admin and Super Admin console calls, by module: **${ENDPOINTS.length} endpoints**. All paths start with \`${BASE}\`. Status: PROPOSED (no backend exists yet). Details: [ADMIN_API_SPECIFICATION.md](ADMIN_API_SPECIFICATION.md). Machine-readable: [ADMIN_OPENAPI.yaml](ADMIN_OPENAPI.yaml).`,
);
for (const [key, name, description] of MODULES) {
  const rows = ENDPOINTS.filter((e) => e.mod === key);
  catalog += `\n## ${name}\n\n${description} (${rows.length} endpoints)\n\n| Method | Path | Permission | Purpose | Request | Response |\n| --- | --- | --- | --- | --- | --- |\n`;
  for (const e of rows) catalog += `| ${e.m} | \`${e.p}\` | ${esc(e.perm)} | ${esc(e.sum)} | ${takesReason(e) ? esc(typeLabel(e.body ?? "{ reason }")) : isMutation(e) ? (e.body ? esc(typeLabel(e.body)) : "—") : (e.q ?? []).length ? "query" : "—"} | ${esc(typeLabel(e.resp))} |\n`;
}
writeFileSync(join(out, "ADMIN_API_CATALOG.md"), catalog);

// Specification
const conventions = `
## Conventions (apply to every endpoint)

**Base path and format.** \`${BASE}\`, JSON in and out (UTF-8). The Next.js server is the only caller; the browser never calls the API.

**Authentication.** \`Authorization: Bearer <token>\` on every endpoint except \`POST /auth/login\`. Staff endpoints (\`/admin/*\`) also need a session that passed two-step verification when 2FA is required; otherwise 403 \`two_factor_required\`. See [ADMIN_AUTH_AND_RBAC.md](ADMIN_AUTH_AND_RBAC.md).

**Authorisation.** The backend checks the permission named on each endpoint from its own records for the token's user, on every request. Role or permission values in a request are never trusted.

**Headers.** \`Authorization\`, \`Accept: application/json\`, \`Accept-Language\` (en, bn, or an enabled signed-in language), \`Content-Type: application/json\` on bodies, optional \`X-Request-Id\` (echoed back), \`Idempotency-Key\` where marked, optional \`If-Match\` (version) on whole-document updates (listing config, settings).

**Success envelope.**

\`\`\`json
{ "success": true, "data": { }, "message": "Request successful" }
\`\`\`

**Error envelope.** \`code\` is new in this package (the frontend maps errors by HTTP status today and shows \`message\`; it ignores unknown fields, so adding \`code\` is safe).

\`\`\`json
{ "success": false, "data": null, "code": "validation_failed", "message": "Check the highlighted fields.", "errors": [{ "field": "amount", "message": "Must be at least 500" }], "requestId": "req_01HZX3" }
\`\`\`

| Status | code | When | Frontend behaviour |
| --- | --- | --- | --- |
${Object.entries(ERROR_CODES).map(([status, [code, text]]) => `| ${status} | \`${code}\` | ${esc(text)} | ${({ 400: "Shows field errors next to fields", 401: "Refreshes once, then signs out", 403: "Shows the access message", 404: "Shows not found", 409: "Shows the message, refreshes the record", 422: "Shows the message and field errors", 429: "Shows try-again message", 500: "Shows a generic error with the request id in logs" })[status] ?? "Shows the message"} |`).join("\n")}

Business-rule codes used in this contract (422/409/403 \`code\` values): \`two_factor_required\`, \`separation_of_duties\`, \`step_role\`, \`not_pending\`, \`already_acted\`, \`wrong_status\`, \`no_photos\`, \`short_description\`, \`price_out_of_range\`, \`no_documents\`, \`payout_held\`, \`subject_has_open_request\`, \`booking:unavailable\`, \`booking:<problem>\`, \`intervention_off\`, \`messaging_suspended\`, \`code_taken\`, \`slug_taken\`, \`email_taken\`, \`already_referred\`, \`self_referral\`, \`unknown_code\`, \`insufficient_balance\`, \`super_admin_only\`, \`default_language\`, \`version_conflict\`, \`idempotency_mismatch\`, \`export_too_large\`, \`format_not_supported\`, \`too_many_exports\`, \`not_ready\`, \`expired\`, \`invalid_credentials\`, \`account_locked\`, \`invalid_code\`, \`two_factor_locked\`.

**Mutations.** Every \`POST\`, \`PUT\`, \`PATCH\`, \`DELETE\` body carries \`reason\` (string, ≤ 500). "Reason: required" means at least 5 characters, else 400 with \`errors[].field = "reason"\`. The actor is taken from the token, never from the body. Every mutation writes one audit entry (actor, action, target, field diffs, reason, sensitive flag, \`onBehalfOf\` when staff act on a host's resource, IP, user agent, outcome).

**Pagination.** Lists take \`page\` (1-based) and \`pageSize\` (10, 20 or 50; default 20) and return \`Page<T>\` = \`{ items, total, page, pageSize }\`. A page beyond the end returns empty \`items\` with the real \`total\`. Unknown sort fields or bad values: 400. Details: [ADMIN_FILTERING_AND_PAGINATION.md](ADMIN_FILTERING_AND_PAGINATION.md).

**Dates and times.** Business dates are \`YYYY-MM-DD\` in Asia/Dhaka (check-in, ranges, calendar nights). Timestamps are ISO 8601 with offset (\`2026-12-07T10:30:00+06:00\`). \`from\`/\`to\` are inclusive.

**Money.** BDT, as JSON numbers in taka with at most 2 decimals (the frontend formats them). The backend stores minor units (paisa) as integers and rounds half-up at 2 decimals when serialising. Definitions (no new formulas are introduced here; the values come from the booking price engine and the ledger):
- **Gross booking value (GBV):** what guests paid for bookings (nights + cleaning + extra guest fees − discounts + guest service fee), before refunds.
- **Guest service fee:** the fee charged to the guest (\`serviceFeeRate\`).
- **Host commission:** the share kept from the host's earnings (\`hostCommissionRate\`).
- **Fees:** guest service fee plus any other platform fee lines; gateway fees are recorded separately (OPEN QUESTION: who bears gateway fees).
- **Refunds:** money returned to guests (ledger \`refund\`).
- **Net platform revenue:** commission + guest service fee − refunded platform portions − claim payouts from the damage fund (OPEN QUESTION: confirm treatment of claim payouts and gateway fees).
- **Host earnings / payout:** booking subtotal − host commission; payouts are what was sent.

**Enums.** Lower-case snake_case strings, exactly as in the schemas. Unknown values: 400.

**Identifiers.** Opaque strings, stable forever, never reused (the mock uses prefixes like \`usr_\`, \`lst_\`; the backend may use UUIDs or ULIDs). Human codes (booking \`code\`, ticket \`number\`) are separate and unique.

**Idempotency.** Endpoints marked "Idempotency-Key: required" (bookings, payments, payouts, approvals, refunds, wallet credits, exports) store the key with the response for 24 h.

**Rate limits.** 429 with \`Retry-After\`. Proposed: 600 requests/min per staff user; 10/min for sign-in per IP; 3 running export jobs per user.

**Concurrency.** Booking, availability and money operations run in database transactions with row locks (see [ADMIN_DATABASE_DESIGN.md](ADMIN_DATABASE_DESIGN.md)). Responses return the record after the change; the frontend refreshes from it and never reports success before the response.
`;

let spec = header(
  "Admin API specification",
  `Detailed contract for each of the **${ENDPOINTS.length} endpoints** in [ADMIN_API_CATALOG.md](ADMIN_API_CATALOG.md). Status: **PROPOSED** — it describes what the frontend calls today (\`services/http/admin.ts\`, \`services/http/admin-ops.ts\`, \`lib/api\`), not an existing backend. Schemas are generated from the TypeScript types in \`types/admin.ts\`, \`types/admin-ops.ts\` and \`types/admin-exports.ts\`; the full field lists are in [ADMIN_OPENAPI.yaml](ADMIN_OPENAPI.yaml) under \`components.schemas\`.`,
);
spec += conventions;

function fieldTable(schema) {
  const rulesFor = VALIDATION[schema?.$ref?.split("/").pop()] ?? {};
  const resolved = schema?.$ref ? schemas[schema.$ref.split("/").pop()] : schema;
  if (!resolved) return "";
  const parts = resolved.allOf ? resolved.allOf.map((part) => (part.$ref ? schemas[part.$ref.split("/").pop()] : part)) : [resolved];
  const rows = [];
  for (const part of parts) {
    for (const [name, prop] of Object.entries(part?.properties ?? {})) {
      const type = prop.$ref ? prop.$ref.split("/").pop() : prop.enum ? prop.enum.filter((v) => v !== null).join(" \\| ") : Array.isArray(prop.type) ? prop.type.join(" \\| ") : prop.type === "array" ? `${prop.items?.$ref ? prop.items.$ref.split("/").pop() : prop.items?.type ?? "any"}[]` : prop.anyOf ? prop.anyOf.map((o) => (o.$ref ? o.$ref.split("/").pop() : o.type)).join(" \\| ") : prop.type ?? "object";
      const limits = ["minLength", "maxLength", "minimum", "maximum", "minItems", "maxItems", "format"].filter((k) => prop[k] !== undefined).map((k) => `${k} ${prop[k]}`).join(", ");
      rows.push(`| \`${name}\` | ${esc(type)} | ${(part.required ?? []).includes(name) ? "yes" : "no"} | ${esc([rulesFor[name], prop.description, limits].filter(Boolean).join("; ") || "—")} |`);
    }
  }
  return rows.length ? `| Field | Type | Required | Rules |\n| --- | --- | --- | --- |\n${rows.join("\n")}\n` : "";
}

let number = 0;
for (const [key, name] of MODULES) {
  spec += `\n---\n\n## ${name}\n`;
  for (const e of ENDPOINTS.filter((item) => item.mod === key)) {
    number += 1;
    const op = operation(e);
    const bodySchema = isMutation(e) ? schemaFor(e.body) : undefined;
    const respSchema = schemaFor(e.resp);
    const query = e.q ?? [];
    const statuses = Object.keys(op.responses).filter((status) => status !== "200");
    const reqExample = requestBody(e) ? requestBody(e).content["application/json"].example : null;
    const qs = query.filter((q) => ["page", "pageSize"].includes(q)).length ? "?page=1&pageSize=20" : "";
    spec += `
### ${number}. ${e.sum}

| | |
| --- | --- |
| Operation | \`${e.id}\` |
| Method and URL | \`${e.m} ${BASE}${e.p}\` |
| Authentication | ${e.perm === "public" ? "None" : "Bearer token (staff endpoints also need a 2FA-verified session)"} |
| Role and permission | ${esc(permText(e.perm))}${e.perm.includes("|") ? " (depends on the resource or section, see rules)" : ""} |
| Path parameters | ${pathParams(e.p).map((p) => `\`${p}\``).join(", ") || "—"} |
| Query parameters | ${query.length ? query.map((q) => `\`${q}\``).join(", ") : "—"} |
| Headers | Authorization, Accept-Language${isMutation(e) ? ", Content-Type" : ""}${e.idem ? ", **Idempotency-Key (required)**" : ""} |
| Request body | ${takesReason(e) ? `${esc(typeLabel(e.body ?? "{ reason }"))} + \`reason\` (${e.reason ?? "optional"})` : e.body && isMutation(e) ? esc(typeLabel(e.body)) : "—"} |
| Response \`data\` | ${esc(typeLabel(e.resp))} |
| Pagination | ${query.includes("page") ? "Yes: `page`, `pageSize` (10/20/50) → `Page<T>`" : "No"} |
| Filtering and sorting | ${e.filterSet ? `[${FILTER_SETS[e.filterSet].title.split(" (")[0]}](ADMIN_FILTERING_AND_PAGINATION.md#${e.filterSet.toLowerCase()})` : query.length ? "Parameters above" : "—"} |
| Errors | ${statuses.map((s) => `${s} \`${ERROR_CODES[s][0]}\``).join(", ")} |
| Audit | ${e.audit ? `\`${esc(e.audit)}\`` : "Not audited (read)"}${e.audit?.includes("sensitive") ? "; marked sensitive" : ""} |
| Entities | ${(e.ent ?? []).map((x) => `\`${x}\``).join(", ") || "—"} |
`;
    if (query.length) {
      spec += `\n**Query parameters**\n\n| Name | Type | Rules |\n| --- | --- | --- |\n${query.map((q) => { const s = QUERY[q] ?? EXTRA_QUERY[q]; return `| \`${q}\` | ${s.schema.enum ? s.schema.enum.join(" \\| ") : s.schema.format ?? s.schema.type} | ${esc(s.desc)} |`; }).join("\n")}\n`;
    }
    if (bodySchema) {
      const table = fieldTable(bodySchema);
      if (table) spec += `\n**Request fields**${takesReason(e) ? " (plus \`reason\`)" : ""}\n\n${table}`;
    }
    spec += `\n**Business rules and validation**\n\n${[...(e.rules ?? []), "Validation failures return 400 with `errors[]` per field; the frontend validates the same fields first but the backend is the authority."].map((r) => `- ${r}`).join("\n")}\n`;
    spec += `\n**After the request.** ${isMutation(e) ? "On success the response carries the updated record; the console revalidates the page and shows a success toast. On failure nothing changes and the console shows `message` (and field errors)." : "On success the page renders the data; on failure the console shows an error state (API mode never falls back to sample data)."}\n`;
    spec += `\n**Example request**\n\n\`\`\`http\n${e.m} ${BASE}${e.p.replace(/\{(\w+)\}/g, (_, p) => (p === "id" ? "id_1042" : p === "section" ? "booking" : p === "report" ? "transactions" : p === "name" ? "users" : p === "code" ? "bn" : p === "direction" ? "guest_guest" : `${p}_1`))}${qs}\nAuthorization: Bearer <token>\nAccept-Language: en${e.idem ? "\nIdempotency-Key: 6f1c9b2e-8f3a-4d17-a0c4-2b9e7d5c1a33" : ""}${reqExample ? `\nContent-Type: application/json\n\n${JSON.stringify(reqExample, null, 2)}` : ""}\n\`\`\`\n`;
    const example = exampleOf(respSchema);
    spec += `\n**Example response** (200)\n\n\`\`\`json\n${JSON.stringify({ success: true, data: example, message: "Request successful" }, null, 2)}\n\`\`\`\n`;
  }
}
writeFileSync(join(out, "ADMIN_API_SPECIFICATION.md"), spec);

// Filtering
let filtering = header(
  "Filtering, search, sorting and pagination",
  "One filter schema per Admin table, taken from the console code (URL parameters read by `lib/admin/format.ts` `readListQuery`, the list pages, and the mock services that implement the same filtering). The backend must implement filtering, search, sorting and pagination; the console never filters in the browser.",
);
filtering += `
## Shared rules

- **Query names.** \`q\`, \`status\`, \`role\`, \`type\`, \`hostId\`, \`guestId\`, \`listingId\`, \`from\`, \`to\`, \`sort\`, \`dir\`, \`page\`, \`pageSize\`. The console URL uses the same names except \`host\`, \`guest\`, \`listing\` and \`size\` (for \`hostId\`, \`guestId\`, \`listingId\`, \`pageSize\`); the server maps them, so filters survive reloads and shared links.
- **Search.** \`q\`, trimmed, at most 120 characters, case-insensitive substring match over the fields listed per table (exact match for ids). The console debounces typing by 350 ms. Recommended backend: trigram or full-text index on those fields.
- **Multiple values.** Filters marked "multi" take comma-separated values (\`status=pending,approved\`) meaning OR within the filter; different filters combine with AND.
- **Date ranges.** \`from\`/\`to\` are inclusive \`YYYY-MM-DD\` in Asia/Dhaka; each list says which date it filters. \`to\` before \`from\`: 400.
- **Sorting.** \`sort\` must be one of the listed fields, \`dir\` = asc | desc. Anything else: 400 \`validation_failed\`. Ties break by id so pages are stable.
- **Pagination.** \`page\` ≥ 1, \`pageSize\` ∈ {10, 20, 50}, default 20. Response \`{ items, total, page, pageSize }\`. Offset pagination is acceptable for these sizes; very large tables (audit, ledger) may use keyset internally but keep this response shape.
- **Reset.** Clearing filters removes the parameters; the backend applies defaults (no filter, default sort).
- **Validation.** Unknown enum values, malformed dates, ids that are not ids: 400 with \`errors[].field\`. Unknown parameters are ignored.
- **Exports respect filters.** Exports receive the same filter object (\`ExportFilters\`) and must return exactly the rows the list shows (all pages). See [ADMIN_EXPORT_SYSTEM.md](ADMIN_EXPORT_SYSTEM.md).
- **Permissions.** A list never returns rows or fields the caller may not see (e.g. message previews without \`chat.private\`).
`;
for (const [key, set] of Object.entries(FILTER_SETS)) {
  filtering += `\n<a id="${key.toLowerCase()}"></a>\n\n## ${set.title}\n\nEndpoint: \`${set.endpoint}\`\n\n- **Search (\`q\`):** ${set.search.join(", ")}\n- **Sort fields:** ${set.sort.map((s) => `\`${s}\``).join(", ")} · default ${set.defaultSort}\n\n| Parameter | Kind | Values / meaning | Multi |\n| --- | --- | --- | --- |\n${set.filters.map(([param, kind, values, multi]) => `| \`${param}\` | ${kind} | ${esc(values)} | ${multi ? "yes" : "no"} |`).join("\n")}\n| \`page\`, \`pageSize\` | paging | 1-based; 10, 20, 50 | no |\n${set.open ? `\n${set.open}\n` : ""}`;
}
writeFileSync(join(out, "ADMIN_FILTERING_AND_PAGINATION.md"), filtering);

process.stdout.write(`admin api docs: ${ENDPOINTS.length} endpoints, ${Object.keys(schemas).length} schemas, ${Object.keys(FILTER_SETS).length} filter sets\n`);
