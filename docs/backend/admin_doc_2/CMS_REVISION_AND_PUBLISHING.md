# CMS revisions and publishing

## Draft and live copies

Every article and page has two copies:

- **Working copy (draft)**: what editors change. Saved by manual save and autosave. Never public.
- **Public copy**: what visitors see. Changes **only** on an explicit publish (or a scheduled publish for articles).

Opening the editor never writes anything. Saving a draft never changes public content. Publishing copies the draft to the public copy and records a revision, so the previously published version stays retrievable.

Pages hold one public copy **per language**; editors choose which languages to publish. Articles are one language each (translations are linked articles, as in Package 1).

## States

| State | Articles | Pages | Public? |
|---|---|---|---|
| `draft` | never published | no language ever published | no |
| `scheduled` | publish at `publishAt` (backend timer) | — | from `publishAt` |
| `published` | public copy live | at least one language live | yes |
| `unpublished` | taken offline, draft kept | all languages offline | no |
| `archived` | soft-deleted, revisions kept | custom pages only, soft-deleted | no |

Allowed transitions:

```
draft ──publish──▶ published ──unpublish──▶ unpublished ──publish──▶ published
  │                    │                          │
  └──schedule──▶ scheduled ──(timer)──▶ published  │
any (except legal/system pages) ──archive──▶ archived ──unarchive──▶ unpublished
```

`hasUnpublishedChanges` (articles) / `unpublishedChanges[]` (pages, per language) tell editors that the draft differs from what is live.

## Versions and concurrency

- Each entity has an integer `version`, incremented on every working-copy change (save, autosave, restore).
- Every save sends `baseVersion`. If it differs from the stored version, respond **409 `stale_version`** with `fieldErrors.version = <current>`. The console then stops autosaving, keeps the user's text on screen and asks them to reload; it never overwrites a colleague's newer draft.
- Publish/unpublish do not need `baseVersion`: they act on the stored draft. The console always flushes pending edits first and only publishes after the save succeeded.

## Autosave (frontend behaviour the API must support)

- Debounced 2.5 s after the last change; one request in flight at a time; edits made during a save queue exactly one follow-up save.
- Autosave requests carry `autosave: true`: write a revision (merged with the previous autosave by the same editor within 2 minutes) but **no audit entry**.
- The browser warns before leaving with unsaved changes or a save in flight.
- Save status shown: unsaved, saving, saved at hh:mm, failed (retry), conflict (reload).

## Revisions

Recorded kinds: `created`, `draft_saved`, `autosaved`, `published`, `unpublished`, `restored`, `archived`. Each has editor, date, language, changed fields and an optional note (the reason). The console lists them with a preview (rendered from the snapshot) and **Restore**.

Restore copies the snapshot into the working copy (new `version`, `restored` revision noting the source number). It never publishes; the editor reviews and publishes explicitly. Restore requires `blog.restore` / `pages.restore`.

## Legal pages

Terms and Conditions, Privacy Policy and Cancellation/Refund Policy (`protected: true`):

- cannot be archived or deleted by anyone (422 `protected_page`);
- every revision is kept permanently (retention exempt);
- publishing needs a written reason (≥5 characters) stored in the audit log and the revision note;
- the editor and the publisher are recorded (`updated_by`, `published_by`).

About Us and Contact Us are system pages too: not archivable, fixed slug, but no reason required to publish.

## Audit

Publish, unpublish, archive, unarchive, restore and manual saves are audited (CMS_AUTH_AND_RBAC.md § Audit events). Publishing and unpublishing events include the languages and the reason.
