# CMS authentication and RBAC

Authentication is unchanged from Package 1 (`ADMIN_AUTH_AND_RBAC.md`): staff bearer tokens, the 2FA gate (`two_factor_required`), Super Admin implicitly holding every permission, and refused attempts logged as `access.denied`. `/public/*` content routes need no token and never return drafts.

## New permissions (12)

| Permission | Group | Action | Grants |
|---|---|---|---|
| `blog.view` | content | view | Article list, detail, preview, revision history |
| `blog.create` | content | create | Create articles |
| `blog.unpublish` | content | edit | Take published/scheduled articles offline |
| `blog.restore` | content | edit | Restore an article revision into the working copy |
| `pages.view` | website | view | Page list, detail, preview, revisions, slug check |
| `pages.create` | website | create | Create custom pages |
| `pages.edit` | website | edit | Save page drafts |
| `pages.publish` | website | approve | Publish page languages |
| `pages.unpublish` | website | edit | Take page languages offline |
| `pages.restore` | website | edit | Restore a page revision into the draft |
| `pages.delete` | website | delete | Archive and unarchive custom pages (never legal or system pages) |
| `media.manage` | website | edit | Upload, edit, replace and delete content media; list the library |

Existing Package 1 permissions keep their meaning, with one narrowing: `blog.manage` now means **edit articles** (save the working copy, taxonomy). Viewing needs `blog.view`, creating needs `blog.create`.

| Existing | Package 2 meaning |
|---|---|
| `blog.manage` | Edit articles (working copy), categories, authors, tags |
| `blog.publish` | Publish and schedule (copy working copy → public copy) |
| `blog.delete` | Archive articles (soft) and the Package 1 delete |

### Migration of saved roles

Staff who hold `blog.manage` today get `blog.view`, `blog.create`, `blog.restore` and `media.manage` added; holders of `blog.publish` get `blog.unpublish`. Do this once in a migration so nobody loses access. (The frontend mock does the same via `SPLIT_PERMISSIONS` in `config/admin-permissions.ts`.)

### Role templates

The **Content Manager** template gains all 12 permissions. Other templates are unchanged. Templates only pre-fill; the saved permission list is the source of truth (Package 1).

## Enforcement rules

- Check the permission on **every** request, including reads. A console button being hidden is not a control.
- Per-status permission on `PUT /admin/blog/posts/{id}/status`: `published`/`scheduled` → `blog.publish`, `unpublished` → `blog.unpublish`, `archived` → `blog.delete`.
- Legal pages (`kind` in terms, privacy, refund; `protected = true`):
  - archive and delete are refused for everyone, including Super Admin (422 `protected_page`);
  - publishing requires a reason of at least 5 characters;
  - every publish/unpublish/restore is audited with the reason.
- System pages (about, contact and the legal pages) cannot be archived (422 `system_page`) and their slug cannot change (422 `system_slug`).
- Drafts and revisions are readable only with `*.view` permissions. There are no public preview tokens.
- Media: list and get require `media.manage`. Media file URLs are public once uploaded (they are used in published content); the original upload is private.

## Audit events

All go to the Package 1 `admin_audit_log` with actor, target type (`post`, `page`, `media`), target id and label, reason, and changed fields.

| Event | When |
|---|---|
| `page.created` | Custom page created |
| `page.draft_saved` | Manual draft save (autosaves are not audited; they are revisions) |
| `page.published`, `page.unpublished` | Per call, with the languages in `changes` |
| `page.archived`, `page.unarchived` | Custom pages only |
| `page.revision_restored` | With the source revision number |
| `post.created`, `post.updated` | As in Package 1 (manual saves only) |
| `post.published`, `post.unpublished`, `post.archived`, `post.scheduled` | Status changes |
| `post.revision_restored` | With the source revision number |
| `media.uploaded`, `media.updated`, `media.replaced`, `media.deleted` | Media changes |
| `access.denied` | Refused attempt (Package 1) |
