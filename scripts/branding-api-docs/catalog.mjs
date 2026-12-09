/**
 * Documentation Package 4 (Branding and identity) endpoint catalogue: the one
 * source for docs/backend/admin_doc_4/BRANDING_API_CATALOG.md,
 * BRANDING_API_SPECIFICATION.md, BRANDING_OPENAPI.yaml and
 * BRANDING_POSTMAN_COLLECTION.json.
 *
 * Every entry matches a call in services/http/branding.ts (paths from
 * lib/api/endpoints.ts → `branding`). Field meanings as in
 * scripts/cms-api-docs/catalog.mjs.
 */

export const MODULES = [
  ["config", "Branding configuration", "The draft and published branding: identity (name and colours) and the file chosen for each logo and icon slot."],
  ["publishing", "Publishing and versions", "Publish the draft, list and preview published versions, roll back to an earlier one."],
  ["assets", "Brand files", "Upload logos and icons (SVG, PNG, WebP) with per-slot checks and SVG sanitising."],
  ["public", "Public branding", "The published branding with defaults filled in, for the website, metadata, PWA manifest and emails (no authentication, cacheable)."],
];

export const QUERY = {};

const obj = (properties, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const reasonRequired = obj({ reason: { type: "string", minLength: 5, maxLength: 500 } });
const reasonOnly = obj({ reason: { type: "string", maxLength: 500 } }, []);
const slots = ["logo", "logo_reversed", "logo_compact", "favicon", "pwa_icon", "app_icon", "splash_logo", "og_logo", "email_logo"];

const actor = { id: "sa_01", name: "Stayverz Super Admin", role: "super_admin" };
const identity = { displayName: "Stayverz", shortName: "Stayverz", primaryColor: "#cc4a17", secondaryColor: "#f6f7f8", accentColor: "#0e7c79" };
const logo = { id: "brand_2w", slot: "logo", url: "https://cdn.styverze.com/brand/brand_2w/logo.svg?v=1", mimeType: "image/svg+xml", width: 500, height: 112, sizeBytes: 4852, filename: "stayverz-logo.svg", uploadedAt: "2026-12-08T05:40:00.000Z", uploadedBy: actor };
const emptyAssets = Object.fromEntries(slots.map((slot) => [slot, null]));
const config = { identity, assets: { ...emptyAssets, logo } };
const state = { draft: { identity: { ...identity, primaryColor: "#1d4ed8" }, assets: config.assets }, published: config, version: 7, publishedRevision: 3, unpublishedChanges: ["identity.primaryColor"], updatedAt: "2026-12-08T06:00:00.000Z", updatedBy: actor, publishedAt: "2026-12-01T09:00:00.000Z", publishedBy: actor };
const summary = { id: "brev_3", number: 3, kind: "published", restoredFrom: null, changes: ["assets.logo"], note: "New logo for the winter campaign", publishedAt: "2026-12-01T09:00:00.000Z", publishedBy: actor, current: true };
const publicBranding = {
  revision: 3, displayName: "Stayverz", shortName: "Stayverz", colors: { primary: "#cc4a17", secondary: "#f6f7f8", accent: "#0e7c79" },
  logo: logo.url, logoReversed: "https://styverze.com/brand/stayverz-logo-reversed.svg", logoCompact: "https://styverze.com/brand/stayverz-mark.svg",
  favicon: { url: "https://styverze.com/brand/stayverz-mark.svg", mimeType: "image/svg+xml" }, pwaIcon: { url: "https://styverze.com/brand/stayverz-icon-512.png", size: 512 }, appIcon: { url: "https://styverze.com/brand/stayverz-app-icon-1024.png", size: 1024 },
  splashLogo: "https://styverze.com/brand/stayverz-logo.svg", ogImage: { url: "https://styverze.com/brand/stayverz-og.png", width: 1200, height: 630 },
  email: { logo: "https://styverze.com/brand/stayverz-email-logo.png", logoWidth: 250, logoHeight: 56, primaryColor: "#cc4a17", displayName: "Stayverz" }, updatedAt: "2026-12-01T09:00:00.000Z",
};
const draftBody = obj({ identity: ref("BrandIdentity"), assets: { type: "object", properties: Object.fromEntries(slots.map((slot) => [slot, { type: ["string", "null"], maxLength: 80 }])), required: slots, additionalProperties: false }, baseVersion: { type: "integer", minimum: 0 }, reason: { type: "string", maxLength: 500 } }, ["identity", "assets", "baseVersion"]);

export const ENDPOINTS = [
  // ---------------------------------------------------------------- config
  { mod: "config", id: "getBranding", m: "GET", p: "/admin/branding", perm: "branding.view", sum: "The draft and published branding, version numbers and what is not published yet.", resp: "BrandingState", ent: ["branding_config", "brand_assets"],
    rules: ["`unpublishedChanges` lists field paths that differ between draft and published, e.g. `identity.primaryColor`, `assets.logo`.", "`publishedRevision` 0 means the Stayverz defaults have never been replaced."], ex: { resp: state } },
  { mod: "config", id: "saveBrandingDraft", m: "PUT", p: "/admin/branding/draft", perm: "branding.edit", sum: "Save the draft. Never changes anything public.", body: draftBody, resp: "BrandingState", reason: "optional", errors: [409, 422], audit: "branding.draft_saved (only when something changed)", ent: ["branding_config", "brand_assets"],
    rules: ["`displayName` 1–40 characters, `shortName` 0–12; control characters and `<` `>` are stripped.", "Colours: `#rrggbb` (`#rgb` is normalised). Contrast is **not** enforced on draft saves, only on publish.", "`assets.{slot}`: id of an uploaded `brand_assets` row for **the same slot** (422 `asset`), or null for the Stayverz default.", "Optimistic concurrency: `baseVersion` must equal `version` (409 `stale_version`); success increments it."],
    ex: { body: { identity: { ...identity, primaryColor: "#1d4ed8" }, assets: { ...emptyAssets, logo: "brand_2w" }, baseVersion: 6, reason: "" }, resp: state } },
  { mod: "config", id: "discardBrandingDraft", m: "POST", p: "/admin/branding/draft/discard", perm: "branding.edit", sum: "Reset the draft to the published branding.", body: reasonOnly, resp: "BrandingState", reason: "optional", audit: "branding.draft_discarded", ent: ["branding_config"], ex: { body: { reason: "" }, resp: { ...state, draft: config, unpublishedChanges: [], version: 8 } } },

  // ---------------------------------------------------------------- publishing
  { mod: "publishing", id: "publishBranding", m: "POST", p: "/admin/branding/publish", perm: "branding.publish", sum: "Publish the draft as a new version.", body: { allOf: [obj({ baseVersion: { type: "integer", minimum: 0 } }), reasonRequired] }, resp: "BrandingState", reason: "required (major change)", idem: true, errors: [409, 422], audit: "branding.published (sensitive)", ent: ["branding_config", "branding_revisions"],
    rules: ["`baseVersion` as for draft saves (409 `stale_version`).", "Refused when any contrast check fails (422 `contrast`), the display name is empty (422 `display_name`), or nothing changed (422 `no_changes`).", "Contrast checks (WCAG AA 4.5:1): white on primary, primary on white, white on accent, #171717 on secondary.", "Writes a full snapshot to `branding_revisions`; the previous published config stays there (never deleted).", "After commit: revalidate the frontend tag `branding` (BRANDING_FRONTEND_INTEGRATION.md) and update the platform theme tokens."],
    ex: { body: { baseVersion: 7, reason: "Winter campaign colours approved by marketing" }, resp: { ...state, published: state.draft, publishedRevision: 4, unpublishedChanges: [], version: 8 } } },
  { mod: "publishing", id: "listBrandingRevisions", m: "GET", p: "/admin/branding/revisions", perm: "branding.view", sum: "Published versions, newest first (no snapshots).", resp: "BrandRevisionSummary[]", ent: ["branding_revisions"], ex: { resp: [summary] } },
  { mod: "publishing", id: "getBrandingRevision", m: "GET", p: "/admin/branding/revisions/{id}", perm: "branding.view", sum: "One published version with its full config (preview before restoring).", resp: "BrandRevision", errors: [404], ent: ["branding_revisions", "brand_assets"], ex: { resp: { ...summary, config } } },
  { mod: "publishing", id: "rollbackBranding", m: "POST", p: "/admin/branding/revisions/{id}/rollback", perm: "branding.rollback", sum: "Publish an earlier version again as a new version. The draft follows.", body: reasonRequired, resp: "BrandingState", reason: "required", idem: true, errors: [404, 422], audit: "branding.rolled_back (sensitive)", ent: ["branding_config", "branding_revisions"],
    rules: ["422 `already_current` when the version is already live.", "Contrast is not re-checked: every stored version passed it when it was published.", "Files referenced by old versions are never deleted (BRANDING_MEDIA_SECURITY.md § Retention), so a rollback always has its files.", "Revalidate as for publish."], ex: { body: { reason: "Campaign ended, back to the standard logo" }, resp: { ...state, publishedRevision: 5, unpublishedChanges: [], version: 9 } } },

  // ---------------------------------------------------------------- assets
  { mod: "assets", id: "uploadBrandAsset", m: "POST", p: "/admin/branding/assets", perm: "branding.upload", sum: "Upload a logo or icon for one slot. It is not used until a draft that references it is published.", multipart: true, resp: "BrandAsset", reason: "optional", idem: true, errors: [413, 415, 422], audit: "branding.asset_uploaded", ent: ["brand_assets", "content_media"],
    rules: ["Fields: `slot` (required), `file` (required), `reason`.", "Type by magic bytes and, for SVG, by parsing the XML; never by extension or Content-Type. Allowed types per slot: BRANDING_MEDIA_SECURITY.md (415 `file_type`).", "Size limits per slot, 128 KB to 1 MB (413 `file_too_large`).", "Dimensions per slot; square slots need width = height (±1 %) (422 `file_dimensions`). SVG needs width/height or a viewBox.", "SVG is sanitised with an allow-list; files containing scripts, event handlers, external references or entities are refused (422 `svg_unsafe`), not silently cleaned.", "Strip metadata from PNG/WebP. Store through the existing media service; serve from the CDN with `X-Content-Type-Options: nosniff` and, for SVG, `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`.", "Never accept base64 or data: URLs."],
    ex: { body: { slot: "logo", file: "(binary)", reason: "" }, resp: logo } },

  // ---------------------------------------------------------------- public
  { mod: "public", id: "getPublicBranding", m: "GET", p: "/public/branding", perm: "public", sum: "Published branding with Stayverz defaults for empty slots.", resp: "PublicBranding", ent: ["branding_config", "brand_assets"],
    rules: ["Only the published config, never the draft.", "Empty slots return the default file URLs (BRANDING_FRONTEND_INTEGRATION.md).", "Cache-Control: public, s-maxage=300, stale-while-revalidate=3600; ETag = revision number."], ex: { resp: publicBranding } },
];
