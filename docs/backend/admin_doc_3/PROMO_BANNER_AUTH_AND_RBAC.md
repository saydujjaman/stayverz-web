# Promo banners — auth and RBAC (Package 3)

Same model as Package 1 (`ADMIN_AUTH_AND_RBAC.md`): staff bearer token, verified 2FA, permission strings checked by the backend on every request. The console hides controls a staff member cannot use, but that is not a security boundary.

## New permissions

| Permission | Kind | Grants | Default for Admins |
|---|---|---|---|
| `promos.view` | view | Banner list and editor (read-only), placements (read-only), analytics. | yes |
| `promos.manage` | edit | Create, edit and duplicate banners. | yes |
| `promos.publish` | approve | Publish, unpublish, archive, bulk actions. | yes |
| `promos.placements` | sensitive | Create and change placement definitions. | **Super Admin only** (in `SUPER_ADMIN_ONLY`; cannot be granted to Admins). |

Uploading or picking banner images also needs Package 2 `media.manage`. Without it the editor shows the existing images and explains why upload is unavailable.

Super Admins hold every permission.

## Migration of existing Admin accounts

`PERMISSIONS_VERSION` moves to 5. Admins who held `coupons.manage` before (marketing staff) receive `promos.view`, `promos.manage` and `promos.publish` automatically (the `SPLIT` map in `config/admin-permissions.ts`). The backend should apply the same one-off grant when it migrates stored permission sets.

## Role templates

| Template | Promo permissions |
|---|---|
| Content Manager | `promos.view`, `promos.manage`, `promos.publish` (plus blog, pages, media, coupons) |
| Marketing Manager (new, `tpl_marketing_manager`) | `promos.view`, `promos.manage`, `promos.publish`, `media.manage`, coupons, referrals, reports |

## Endpoint enforcement

| Endpoint | Permission |
|---|---|
| `GET /admin/promos/banners`, `/banners/{id}`, `/campaigns`, `/placements`, `/analytics` | `promos.view` |
| `POST /admin/promos/banners`, `PUT /banners/{id}`, `POST /banners/{id}/duplicate` | `promos.manage` |
| `POST /banners/{id}/publish`, `/unpublish`, `/archive`, `POST /banners/bulk` | `promos.publish` |
| `POST /admin/promos/placements`, `PUT /placements/{id}` | `promos.placements` (Super Admin) |
| `GET /public/promos/placements/{key}`, `POST /public/promos/events` | none (public) |

## Reasons

- Archive: reason required (≥5 characters).
- Placement create/update: reason required (sensitive, layout-affecting).
- Everything else: reason optional, stored in the audit entry when given.

## Public endpoints

No token and no cookies. They must never return staff-only fields (internal name, priority, updatedBy, drafts) and must rate-limit `/public/promos/events` per IP.
