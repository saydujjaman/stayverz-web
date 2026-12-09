# Admin and Super Admin capabilities (PROPOSED)

Status: **the console is implemented on mock data.** Admin and Super Admin share one console at `/admin` (`/super-admin/dashboard` redirects there); screens and actions are shown by permission (`config/admin-permissions.ts`). The endpoints it calls are specified in [ADMIN_API_CONTRACT.md](ADMIN_API_CONTRACT.md), which supersedes the endpoint notes below where they differ. This document keeps the capability and permission overview.

**Security rule:**
- The backend enforces every permission below, on every request.
- The frontend role guard (`proxy.ts` plus each area's layout) only decides what to show. It is not a security control.
- Every admin action is written to an audit log, with actor, target, action, time and IP.

## Capabilities

### Users, hosts and co-hosts
- List, search and filter users by role, status, KYC state and join date.
- View a host profile: listings, reservations summary, payouts status and co-hosts.
- Suspend or reactivate an account, with a required reason. The user is notified.
- Manage co-host links: see who co-hosts which listing with which permissions, and remove a link.
- **Passwords:** admins can only trigger a password reset (the user gets a reset link or OTP). No one can view or set a user's password.

### KYC / NID
- NID and selfie images live in private storage, never on a public URL.
  - Images are served only through short-lived signed URLs, issued per view.
  - Every view is logged: who, when, which document and why. The reason is required.
- Admin can approve or reject a document with a reason, and ask for a re-upload.
- Retention and deletion follow the policy the client sets (**TBD**). Downloads are disabled by default.

### Listing moderation
- Review queue for new and changed listings: photos, title, description, price, location and documents.
- Approve, reject with reasons, or request changes. The host sees the reasons in the listing status.
- Unpublish a live listing, with a reason. Flag photos that break the rules.

### Messages and chat access
- Admins cannot browse conversations freely.
- Opening a conversation needs a case: a report, a dispute or a legal request. Each access is logged with the case id, and the parties can be told according to policy (**TBD**).
- Super Admin can view the chat access audit log.

### Roles and admin accounts
- Super Admin creates admin accounts, assigns roles and revokes access.
- Two-step verification is required for all admin accounts.

### Languages and translations
See [I18N_ARCHITECTURE.md](I18N_ARCHITECTURE.md).
- Add, enable and disable languages, and set the default language.
- Edit, import and export dictionaries, and view the missing-translation report.

### Theme
See [THEME_ARCHITECTURE.md](THEME_ARCHITECTURE.md).
- View, preview, change and reset theme tokens, and apply presets. Changes are validated for color format and contrast.

### Platform configuration
- Settings in `PlatformConfig`: site name, support phone, time zone and week start.
- Feature flags: AI assistant, realtime and public SEO pages.

## Permission matrix

| Capability | Admin | Super Admin |
|---|---|---|
| View users, hosts, co-hosts | yes | yes |
| Suspend / reactivate host or guest | yes (reason required) | yes |
| Trigger password reset | yes | yes |
| View or set passwords | no | no |
| View KYC documents (logged, reason required) | yes | yes |
| Approve / reject KYC | yes | yes |
| Delete KYC documents | no | yes (per retention policy) |
| Moderate listings | yes | yes |
| Open a conversation (case required, logged) | yes | yes |
| View chat access audit log | no | yes |
| View general audit log | own actions | all |
| Create / remove admin accounts, assign roles | no | yes |
| Add language, edit translations, import/export | yes | yes |
| Enable/disable language | yes | yes |
| Delete language, set default language | no | yes |
| Preview theme | yes | yes |
| Change / reset theme, manage presets | no | yes |
| Edit platform settings and feature flags | no | yes |

## Proposed endpoint groups

All under `/api/v1/admin/`. Each checks the role and writes an audit entry.

- `users`, `users/:id`, `users/:id/suspend`, `users/:id/reactivate`, `users/:id/password-reset`
- `co-hosts` (links per listing)
- `kyc`, `kyc/:id`, `kyc/:id/view-url` (signed, logged), `kyc/:id/decision`
- `listings/moderation`, `listings/:id/decision`, `listings/:id/unpublish`
- `conversations/:id/access` (case id required), `audit/chat-access`, `audit`
- `admins`, `admins/:id/roles` (Super Admin)
- `languages…`, `translations…`: see I18N_ARCHITECTURE.md
- `theme…`: see THEME_ARCHITECTURE.md
- `platform/config` (PATCH, Super Admin)
