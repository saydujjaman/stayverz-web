# Branding — auth and RBAC (Package 4)

Same model as Package 1: staff bearer token, verified 2FA, permissions checked by the backend on every request. The console hides what a staff member cannot do, but that is not a security boundary.

## Permissions

| Permission | Kind | Grants | Admin default |
|---|---|---|---|
| `branding.view` | view | See the Branding page, previews and history. | yes (also granted to Admins who had `settings.view`) |
| `branding.edit` | edit | Change and save the draft, discard it, restore defaults in the draft. | **no — Super Admin by default** |
| `branding.upload` | edit | Upload logo and icon files (also needs `branding.edit` in the console). | **no — Super Admin by default** |
| `branding.publish` | sensitive | Publish the draft. Reason required. | **no — Super Admin by default** |
| `branding.rollback` | sensitive | Restore an earlier version. Reason required. | **no — Super Admin by default** |

"Super Admin by default" (`SUPER_ADMIN_BY_DEFAULT` in `config/admin-permissions.ts`): these are left out of the default Admin permission set, but a Super Admin **may** grant them to a specific Admin (for example a brand manager). This differs from `SUPER_ADMIN_ONLY` permissions, which can never be granted to Admins.

`PERMISSIONS_VERSION` 5 migrates stored accounts: holders of `settings.view` get `branding.view`.

## Endpoint enforcement

| Endpoint | Permission |
|---|---|
| `GET /admin/branding`, `GET /admin/branding/revisions`, `GET /admin/branding/revisions/{id}` | `branding.view` |
| `PUT /admin/branding/draft`, `POST /admin/branding/draft/discard` | `branding.edit` |
| `POST /admin/branding/assets` | `branding.upload` |
| `POST /admin/branding/publish` | `branding.publish` |
| `POST /admin/branding/revisions/{id}/rollback` | `branding.rollback` |
| `GET /public/branding` | none (public) |

## Major-change confirmation

Publish and rollback change the logo, colours and icons for every visitor, host and email, so the console asks for confirmation and a written reason (≥5 characters). The backend must refuse these calls without a reason (422 `reason_required`) and record them as sensitive audit events.

## The older Theme setting

Before Package 4, Settings → Theme (Super Admin, `settings.critical`) edited primary and accent colours (`GET/PUT /admin/settings/theme`, Package 1). The console now points that panel to Branding & Identity. Published branding colours take precedence over the old theme values in the frontend (BRANDING_FRONTEND_INTEGRATION.md). The backend should retire `PUT /admin/settings/theme` or make it write into the branding draft (open question Q2).
