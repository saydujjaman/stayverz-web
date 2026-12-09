/**
 * Documentation Package 3 (Promo banners and placements) endpoint catalogue:
 * the one source for docs/backend/admin_doc_3/PROMO_BANNER_API_CATALOG.md,
 * PROMO_BANNER_API_SPECIFICATION.md, PROMO_BANNER_OPENAPI.yaml and
 * PROMO_BANNER_POSTMAN_COLLECTION.json.
 *
 * Every entry matches a call in services/http/promo.ts (paths from
 * lib/api/endpoints.ts → `promo`). Field meanings as in
 * scripts/cms-api-docs/catalog.mjs.
 */

export const MODULES = [
  ["banners", "Promo banners", "Marketing creatives: create, edit, duplicate, publish, unpublish, archive, bulk actions and campaign codes."],
  ["placements", "Placements", "Named slots on the public site that show banners. Definitions are managed by Super Admins only."],
  ["analytics", "Analytics", "Impressions, clicks and CTR by banner, placement, campaign and day."],
  ["public", "Public delivery and tracking", "Live banners for one placement (no authentication, cacheable) and the impression/click beacon."],
];

const day = { type: "string", format: "date", pattern: "^\\d{4}-\\d{2}-\\d{2}$" };

export const QUERY = {
  q: { schema: { type: "string", maxLength: 120 }, desc: "Free-text search over internal name, title and campaign." },
  status: { schema: { type: "string", maxLength: 120 }, desc: "Comma-separated derived statuses (draft, scheduled, published, expired, archived). Without it, archived rows are left out." },
  type: { schema: { type: "string", enum: ["en", "bn"] }, desc: "Banner language." },
  role: { schema: { type: "string", maxLength: 500 }, desc: "Comma-separated placement keys; a banner matches when it is assigned to any of them." },
  campaign: { schema: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", maxLength: 60 }, desc: "Campaign code." },
  sort: { schema: { type: "string", enum: ["updatedAt", "internalName", "priority", "startsAt"] }, desc: "Sort field. Default updatedAt." },
  dir: { schema: { type: "string", enum: ["asc", "desc"] }, desc: "Sort direction. Default desc." },
  page: { schema: { type: "integer", minimum: 1, default: 1 }, desc: "1-based page number." },
  pageSize: { schema: { type: "integer", minimum: 1, maximum: 100, default: 20 }, desc: "Rows per page (max 100)." },
  from: { schema: day, desc: "First day, inclusive (Asia/Dhaka calendar day). Required." },
  to: { schema: day, desc: "Last day, inclusive. Required; at most 366 days after `from`." },
  placement: { schema: { type: "string", pattern: "^[a-z][a-z0-9_]{2,47}$" }, desc: "Only this placement key." },
  bannerId: { schema: { type: "string", maxLength: 80 }, desc: "Only this banner." },
  locale: { schema: { type: "string", enum: ["en", "bn"] }, desc: "Banner language. Also accepted as Accept-Language; the query wins." },
  location: { schema: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", maxLength: 80 }, desc: "District slug of the page (destination targeting). Banners with no location always match." },
  audience: { schema: { type: "string", enum: ["signed_out", "guests", "hosts"] }, desc: "Visitor type. The cached public site always sends `signed_out`; see PROMO_BANNER_OPEN_QUESTIONS.md." },
};

const list = ["q", "status", "type", "role", "campaign", "sort", "dir", "page", "pageSize"];
const obj = (properties, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const reasonOnly = obj({ reason: { type: "string", maxLength: 500 } }, []);
const reasonRequired = obj({ reason: { type: "string", minLength: 5, maxLength: 500 } });

const actor = { id: "adm_02", name: "Stayverz Marketing", role: "admin" };
const image = (file, width = 1600, height = 1067) => ({ mediaId: "med_9b21", url: `https://cdn.styverze.com/media/med_9b21/${file}?v=1`, width, height });
const input = {
  internalName: "Winter beach escapes – destination pages", title: "Winter by the sea", subtitle: "Beach stays in Cox's Bazar from ৳2,500 a night.",
  desktopImage: image("winter-desktop.webp", 2400, 600), mobileImage: image("winter-mobile.webp", 750, 420), alt: "Balcony lounge facing the sea",
  ctaLabel: "See beach stays", ctaUrl: "/stays/coxs-bazar", locale: "en", startsAt: "2026-11-28T00:00:00.000Z", endsAt: "2027-01-17T23:59:00.000Z",
  priority: 80, displayOrder: 0, placements: ["destination_pages", "homepage_hero"], audience: "everyone", location: "", campaign: "winter-2026",
};
const banner = { ...input, id: "pb_winter", state: "published", status: "published", version: 4, createdAt: "2026-11-18T08:00:00.000Z", updatedAt: "2026-12-06T09:12:00.000Z", updatedBy: actor, publishedAt: "2026-11-28T00:00:00.000Z", publishedBy: actor };
const placementInput = { key: "destination_pages", name: "Category and destination pages", description: "Under the page introduction.", location: "/stays/… and /categories/…", devices: ["desktop", "mobile"], desktopWidth: 1200, desktopHeight: 300, mobileWidth: 750, mobileHeight: 420, maxActive: 1, mode: "priority", rotationSeconds: 6, active: true };
const placement = { ...placementInput, id: "plc_destination", liveCount: 2, updatedAt: "2026-11-01T08:00:00.000Z", updatedBy: { id: "sa_01", name: "Stayverz Super Admin", role: "super_admin" } };
const row = (key, label, impressions, clicks) => ({ key, label, impressions, clicks, ctr: Math.round((clicks / impressions) * 10000) / 10000 });
const analytics = {
  from: "2026-11-09", to: "2026-12-08", totals: { impressions: 44458, clicks: 742, ctr: 0.0167 },
  byBanner: [row("pb_winter", "Winter beach escapes – destination pages", 36300, 604), row("pb_city", "City breaks – listing details", 3978, 69)],
  byPlacement: [row("homepage_hero", "Homepage hero", 26400, 440), row("destination_pages", "Category and destination pages", 14080, 233)],
  byCampaign: [row("winter-2026", "winter-2026", 40480, 673), row("city-breaks", "city-breaks", 3978, 69)],
  daily: [{ date: "2026-12-07", impressions: 4380, clicks: 71 }, { date: "2026-12-08", impressions: 4212, clicks: 69 }],
};
const publicBanner = { id: "pb_winter", title: input.title, subtitle: input.subtitle, desktopImage: input.desktopImage, mobileImage: input.mobileImage, alt: input.alt, ctaLabel: input.ctaLabel, ctaUrl: input.ctaUrl, campaign: input.campaign };
const slot = { placement: { key: "destination_pages", devices: ["desktop", "mobile"], desktopWidth: 1200, desktopHeight: 300, mobileWidth: 750, mobileHeight: 420, mode: "priority", rotationSeconds: 6 }, banners: [publicBanner] };
const pageOf = (item) => ({ items: [item], total: 1, page: 1, pageSize: 20 });
const bannerRules = [
  "`internalName` required, ≤120. `title` ≤120, `subtitle` ≤200, `alt` ≤200, `ctaLabel` ≤40, `ctaUrl` ≤500.",
  "`ctaUrl`: a site path starting with a single `/` or an `https://` URL; `javascript:`, `data:` and `http:` are refused (422 `url`). A label without a link is refused.",
  "`desktopImage` / `mobileImage`: `{ mediaId, url, width, height }` referencing `content_media` (Package 2 media library). Never base64 or `data:` URLs (422 `image`). The backend reads width/height from the media row, not from the client.",
  "`alt` is required when there is an image and no `title` (the image then carries the message).",
  "`startsAt` / `endsAt`: ISO date-times or null; `endsAt` must be after `startsAt` (422 `dateOrder`).",
  "`priority` integer 0–100 (default 50); `displayOrder` integer 0–9999 (default 0). Order in a placement: priority desc, displayOrder asc, id asc.",
  "`placements`: up to 20 existing placement keys (unknown keys are dropped). `audience`: everyone | guests | hosts | signed_out | new_guests.",
  "`location`: optional district slug; `campaign`: optional lowercase slug ≤60.",
];

export const ENDPOINTS = [
  // ---------------------------------------------------------------- banners
  { mod: "banners", id: "listPromoBanners", m: "GET", p: "/admin/promos/banners", perm: "promos.view", sum: "Banners with derived status, newest change first.", q: list, resp: "Page<PromoBanner>", ent: ["promo_banners", "promo_banner_placements"],
    rules: ["`status` is derived on read: draft and archived as stored; a published banner is `scheduled` before `startsAt`, `expired` after `endsAt`, else `published`.", "Archived rows appear only when `status` includes `archived`."], ex: { resp: pageOf(banner) } },
  { mod: "banners", id: "getPromoBanner", m: "GET", p: "/admin/promos/banners/{id}", perm: "promos.view", sum: "One banner.", resp: "PromoBanner", errors: [404], ent: ["promo_banners", "promo_banner_placements"], ex: { resp: banner } },
  { mod: "banners", id: "createPromoBanner", m: "POST", p: "/admin/promos/banners", perm: "promos.manage", sum: "Create a banner. Always a draft.", body: { allOf: [ref("PromoBannerInput"), reasonOnly] }, resp: "PromoBanner", reason: "optional", idem: true, errors: [422], audit: "promo.created", ent: ["promo_banners", "promo_banner_placements"],
    rules: bannerRules, ex: { body: { ...input, reason: "" }, resp: { ...banner, state: "draft", status: "draft", version: 1, publishedAt: null, publishedBy: null } } },
  { mod: "banners", id: "updatePromoBanner", m: "PUT", p: "/admin/promos/banners/{id}", perm: "promos.manage", sum: "Save a banner. A live banner changes on the public site at once (after cache revalidation).", body: { allOf: [ref("PromoBannerInput"), obj({ baseVersion: { type: "integer", minimum: 0 }, reason: { type: "string", maxLength: 500 } }, ["baseVersion"])] }, resp: "PromoBanner", reason: "optional", errors: [404, 409, 422], audit: "promo.updated", ent: ["promo_banners", "promo_banner_placements"],
    rules: [...bannerRules, "Optimistic concurrency: `baseVersion` must equal the stored version, else 409 `stale_version`. Success increments `version`.", "Archived banners refuse edits (409 `archived`).", "Saving a live banner that would fail publish rules (no image or no placement) is refused (422 `image_required` / `placement_required`).", "Audit `changes` lists changed fields; revalidate public tags `public-promos` and `public-promos-{key}` for old and new placements."],
    ex: { body: { ...input, baseVersion: 4, reason: "" }, resp: { ...banner, version: 5 } } },
  { mod: "banners", id: "duplicatePromoBanner", m: "POST", p: "/admin/promos/banners/{id}/duplicate", perm: "promos.manage", sum: "Copy a banner as a new draft named “… (copy)”.", body: reasonOnly, resp: "PromoBanner", reason: "optional", idem: true, errors: [404], audit: "promo.duplicated", ent: ["promo_banners", "promo_banner_placements"],
    rules: ["The copy keeps content, images, placements and targeting; dates are cleared; analytics start at zero."], ex: { body: { reason: "" }, resp: { ...banner, id: "pb_01JG", internalName: `${input.internalName} (copy)`, state: "draft", status: "draft", version: 1, startsAt: null, endsAt: null, publishedAt: null, publishedBy: null } } },
  { mod: "banners", id: "publishPromoBanner", m: "POST", p: "/admin/promos/banners/{id}/publish", perm: "promos.publish", sum: "Make a banner live (or scheduled when `startsAt` is in the future).", body: reasonOnly, resp: "PromoBanner", reason: "optional", idem: true, errors: [404, 409, 422], audit: "promo.published", ent: ["promo_banners"],
    rules: ["Needs a desktop image (422 `image_required`) and at least one placement (422 `placement_required`).", "Archived banners must be restored first (409 `archived`).", "`maxActive` is not a publish blocker: the public slot shows the top `maxActive` live banners; the console warns when more are live.", "Revalidate public tags for every assigned placement."], ex: { body: { reason: "" }, resp: banner } },
  { mod: "banners", id: "unpublishPromoBanner", m: "POST", p: "/admin/promos/banners/{id}/unpublish", perm: "promos.publish", sum: "Take a banner offline (back to draft). Also restores an archived banner to draft.", body: reasonOnly, resp: "PromoBanner", reason: "optional", errors: [404], audit: "promo.unpublished", ent: ["promo_banners"], ex: { body: { reason: "Offer paused" }, resp: { ...banner, state: "draft", status: "draft", version: 5 } } },
  { mod: "banners", id: "archivePromoBanner", m: "POST", p: "/admin/promos/banners/{id}/archive", perm: "promos.publish", sum: "Archive a banner: offline and hidden from the list. Analytics are kept.", body: reasonRequired, resp: "PromoBanner", reason: "required", errors: [404, 422], audit: "promo.archived", ent: ["promo_banners"], ex: { body: { reason: "Campaign finished" }, resp: { ...banner, state: "archived", status: "archived", version: 5 } } },
  { mod: "banners", id: "bulkPromoBanners", m: "POST", p: "/admin/promos/banners/bulk", perm: "promos.publish", sum: "Publish, unpublish or archive up to 100 banners. Each row succeeds or fails on its own.", body: obj({ ids: { type: "array", items: { type: "string", maxLength: 80 }, minItems: 1, maxItems: 100, uniqueItems: true }, action: { type: "string", enum: ["publish", "unpublish", "archive"] }, reason: { type: "string", maxLength: 500 } }, ["ids", "action"]), resp: "BulkResult[]", reason: "required for archive", idem: true, errors: [422], audit: "promo.published / promo.unpublished / promo.archived (one per row)", ent: ["promo_banners"],
    rules: ["Row errors: `not_found`, `already` (already in that state), `no_image`, `no_placement`, `wrong_status` (archived: restore first)."], ex: { body: { ids: ["pb_winter", "pb_draft"], action: "publish", reason: "" }, resp: [{ id: "pb_winter", ok: true }, { id: "pb_draft", ok: false, error: "no_image" }] } },
  { mod: "banners", id: "listPromoCampaigns", m: "GET", p: "/admin/promos/campaigns", perm: "promos.view", sum: "Distinct campaign codes in use (filters).", resp: { type: "array", items: { type: "string" } }, ent: ["promo_banners"], ex: { resp: ["city-breaks", "eid-2027", "winter-2026"] } },

  // ---------------------------------------------------------------- placements
  { mod: "placements", id: "listPromoPlacements", m: "GET", p: "/admin/promos/placements", perm: "promos.view", sum: "Every placement with its current live-banner count.", resp: "PromoPlacement[]", ent: ["promo_placements", "promo_banner_placements"], ex: { resp: [placement] } },
  { mod: "placements", id: "createPromoPlacement", m: "POST", p: "/admin/promos/placements", perm: "promos.placements", sum: "Define a new placement (Super Admin).", body: { allOf: [ref("PromoPlacementInput"), reasonRequired] }, resp: "PromoPlacement", reason: "required", idem: true, errors: [409, 422], audit: "placement.created (sensitive)", ent: ["promo_placements"],
    rules: ["`key`: `^[a-z][a-z0-9_]{2,47}$`, unique (409 `key_taken`), referenced by the frontend; treat as immutable once banners are live.", "`devices`: at least one of desktop, mobile. Sizes: desktop 100–4000 × 50–3000, mobile 100–2000 × 50–2000 px.", "`maxActive` 1–10; `mode` priority | rotation; `rotationSeconds` 3–60."], ex: { body: { ...placementInput, key: "search_map", name: "Search map overlay", reason: "New slot for the map view" }, resp: { ...placement, id: "plc_01JH", key: "search_map", name: "Search map overlay", liveCount: 0 } } },
  { mod: "placements", id: "updatePromoPlacement", m: "PUT", p: "/admin/promos/placements/{id}", perm: "promos.placements", sum: "Change a placement definition (Super Admin).", body: { allOf: [ref("PromoPlacementInput"), reasonRequired] }, resp: "PromoPlacement", reason: "required", errors: [404, 409, 422], audit: "placement.updated (sensitive)", ent: ["promo_placements"],
    rules: ["Changing `key` or deactivating while live banners use it: 422 `key_in_use`.", "Revalidate `public-promos-{key}`."], ex: { body: { ...placementInput, maxActive: 2, reason: "Allow two destination banners" }, resp: { ...placement, maxActive: 2 } } },

  // ---------------------------------------------------------------- analytics
  { mod: "analytics", id: "getPromoAnalytics", m: "GET", p: "/admin/promos/analytics", perm: "promos.view", sum: "Totals, breakdowns and a daily series for a date range.", q: ["from", "to", "placement", "campaign", "bannerId"], resp: "PromoAnalytics", errors: [422], ent: ["promo_daily_stats", "promo_banners", "promo_placements"],
    rules: ["`ctr` = clicks / impressions (0 when no impressions), rounded to 4 decimals.", "`daily` has one row per day in the range, zero-filled.", "Reads the pre-aggregated `promo_daily_stats`; raw events are never scanned for this endpoint.", "Range longer than 366 days or `from` after `to`: 422 `range`."], ex: { resp: analytics } },

  // ---------------------------------------------------------------- public
  { mod: "public", id: "getPublicPromoSlot", m: "GET", p: "/public/promos/placements/{key}", perm: "public", sum: "Live banners for one placement, ordered and capped at `maxActive`.", q: ["locale", "location", "audience"], resp: "PublicPromoSlot", errors: [404], ent: ["promo_placements", "promo_banners", "promo_banner_placements"],
    rules: ["404 when the placement is unknown or inactive. An active placement with no live banners returns `banners: []`.", "Live = state published, `startsAt` null or past, `endsAt` null or future, has a desktop image, same locale, audience `everyone` or the requested one, `location` empty or equal.", "No staff fields (internal name, updatedBy, priority). No cookies are read.", "Cache-Control: public, s-maxage=60, stale-while-revalidate=300."], ex: { resp: slot } },
  { mod: "public", id: "trackPromoEvents", m: "POST", p: "/public/promos/events", perm: "public", sum: "Record impressions and clicks (batched beacon from the public site).", body: obj({ events: { type: "array", maxItems: 20, items: ref("PromoEvent") } }), resp: obj({ accepted: { type: "integer" } }), errors: [400, 429], ent: ["promo_events", "promo_daily_stats"],
    rules: ["At most 20 events per request, 16 KB body. Unknown banners are ignored.", "De-duplicate on (type, sessionId, bannerId, placement, 30-minute bucket); duplicates are accepted but not counted.", "`at` is set by the Next.js relay (app/promo/events), not by the browser; the backend may override it with its own clock.", "Rate-limit per IP (e.g. 120 events/min). `sessionId` is a random per-tab id; no cookies, user ids or IPs are stored with the event."],
    ex: { body: { events: [{ type: "impression", bannerId: "pb_winter", placement: "destination_pages", sessionId: "5f0c2a7e-9d1b-4b4e-8a51-2f3e0c9b7d11", device: "mobile", locale: "en", at: "2026-12-08T09:30:00.000Z" }] }, resp: { accepted: 1 } } },
];
