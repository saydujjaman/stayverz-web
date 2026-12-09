# Branding — versioning and publishing (Package 4)

## Model

One configuration with two copies:

- **Draft:** what editors change. Saving never touches the public site.
- **Published:** what every consumer reads (`GET /public/branding`).

`version` increments on every write (draft save, discard, publish, rollback) and guards against lost updates: every write sends `baseVersion` and gets 409 `stale_version` if someone else wrote first. Uploads do not change `version`; an uploaded file is unused until a draft that references it is saved and published.

`unpublishedChanges` lists what differs between draft and published (`identity.primaryColor`, `assets.logo`, …) so the console can show what a publish will change.

## Lifecycle

```
upload file ─► save draft (assets.slot = id) ─► preview ─► publish (reason) ─► version N live
                                     ▲                                         │
                                     └──────── discard draft ◄─────────────────┘
version N live ─► rollback to version K (reason) ─► version N+1 = copy of K, draft follows
```

## Publish checks

| Check | Error |
|---|---|
| Display name not empty | 422 `display_name` |
| Contrast ≥ 4.5:1 for: white on primary, primary on white, white on accent, #171717 on secondary | 422 `contrast` |
| Draft differs from published | 422 `no_changes` |
| Reason 5–500 characters | 422 `reason_required` |
| `baseVersion` current | 409 `stale_version` |

The console runs the same contrast checks live (`lib/branding/rules.ts` → `brandContrast`) and disables Publish while one fails. Theme hover and tint shades are derived from the published colours (`brandThemeTokens`); the theme resolver (`lib/theme/resolve.ts`) additionally refuses any token set that breaks its contrast pairs, so the site can never become unreadable.

## Versions and rollback

- Every publish appends a full snapshot to `branding_revisions` (number, changes, reason, who, when). Snapshots are never edited or deleted.
- Rollback publishes the chosen snapshot again as a **new** version (`kind: rollback`, `restoredFrom: K`), so history stays linear and auditable. The draft is replaced by it.
- Files referenced by any snapshot are retained, so a rollback always works.
- "Restore Stayverz defaults in the draft" in the console fills the draft with the default identity and empty slots; it still has to be published.

## Propagation

After publish or rollback the backend must:

1. Revalidate the frontend cache tag `branding` (proposed hook: Package 2 `CMS_OPEN_QUESTIONS.md` Q1). The console's own actions already call `updateTag("branding")`, so changes made from the console are visible on the next request.
2. Include the brand colour tokens in the platform config theme (or let the frontend derive them, as it does today: BRANDING_FRONTEND_INTEGRATION.md).
3. Use the new email settings (`PublicBranding.email`) for emails sent from then on.

Browsers cache favicons aggressively; a changed favicon has a new URL, but some browsers still show the old one until restart. This is expected.

## Audit

`branding.published` and `branding.rolled_back` are sensitive audit events with the changed field paths and the reason. Draft saves, discards and uploads are recorded as normal events.
