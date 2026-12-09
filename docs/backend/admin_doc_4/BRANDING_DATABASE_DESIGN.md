# Branding — database design (Package 4)

PostgreSQL naming as in Package 1. Branding is platform-wide: one config row.

## branding_config (single row)

| Column | Type | Notes |
|---|---|---|
| `id` | smallint PK | Always 1 (CHECK `id = 1`). |
| `draft` | jsonb NOT NULL | `{ identity, assets: { slot: asset_id \| null } }` |
| `published` | jsonb NOT NULL | Same shape; what the public sees. |
| `version` | int NOT NULL DEFAULT 1 | Incremented on every draft save, discard, publish and rollback. |
| `published_revision` | int NOT NULL DEFAULT 0 | 0 = Stayverz defaults, never published. |
| `updated_at`, `updated_by` | timestamptz, text FK staff | |
| `published_at`, `published_by` | timestamptz, text FK staff NULL | |

Seed: identity `{ displayName: "Stayverz", shortName: "Stayverz", primaryColor: "#cc4a17", secondaryColor: "#f6f7f8", accentColor: "#0e7c79" }` and every slot null, in both `draft` and `published`.

Asset references are stored as ids; the API expands them to `BrandAsset` objects. jsonb keeps the row small and makes whole-config snapshots trivial. Validate the shape in the application layer (BRANDING_API_SPECIFICATION.md).

## brand_assets

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | `brand_…` |
| `slot` | text NOT NULL | One of the 9 slots; an asset is only valid for its own slot. |
| `media_id` | text NOT NULL | Row in the shared media storage (Package 2 `content_media` or the storage service behind it). |
| `url` | text NOT NULL | CDN URL with a `?v=` cache-buster. |
| `mime_type` | text NOT NULL | `image/svg+xml`, `image/png`, `image/webp` |
| `width`, `height` | int NOT NULL | Measured by the server. For SVG: from width/height or the viewBox. |
| `size_bytes` | int NOT NULL | After sanitising/stripping. |
| `filename` | text NOT NULL | Original name, cleaned, for staff only. |
| `sha256` | text NOT NULL | Of the stored bytes; lets the backend de-duplicate repeated uploads. |
| `uploaded_at`, `uploaded_by` | timestamptz, text FK staff | |

Index `(slot, uploaded_at DESC)`.

**Retention:** brand assets are never deleted while any `branding_revisions` snapshot, the draft or the published config references them, so every version can be restored with its files. Unreferenced uploads older than 30 days may be purged.

## branding_revisions

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | `brev_…` |
| `number` | int UNIQUE NOT NULL | 1, 2, 3 … in publish order. |
| `kind` | text NOT NULL | `published` \| `rollback` |
| `restored_from` | int NULL | For rollbacks: the number restored. |
| `config` | jsonb NOT NULL | Full config snapshot (identity + asset ids). |
| `changes` | text[] NOT NULL | Field paths changed from the previous published config. |
| `note` | text NOT NULL | The publish/rollback reason. |
| `published_at`, `published_by` | timestamptz, text FK staff | |

Append-only: never updated or deleted. This is "the last valid config" kept for rollback.

## Audit

Package 1 `admin_audit_log`, target type `branding`, target id `branding`:

| Event | When | Sensitive |
|---|---|---|
| `branding.asset_uploaded` | File uploaded | no |
| `branding.draft_saved` | Draft saved with changes | no |
| `branding.draft_discarded` | Draft reset | no |
| `branding.published` | New version published (changes = field paths) | **yes** |
| `branding.rolled_back` | Earlier version restored | **yes** |
