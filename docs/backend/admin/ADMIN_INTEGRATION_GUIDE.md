# Integration guide: connecting the Admin console to the backend

## 1. How the console gets data

```
Page (Server Component) or client component
  → server action in features/admin/*-actions.ts   (permission check, input validation, reason)
  → lib/api/admin.ts  adminApi() / adminOpsApi()     (the only door to data)
  → services/index.ts  picks the implementation by STAYVERZ_API_MODE
      ├─ services/mock/admin.ts, admin-ops.ts       (sample data, development)
      └─ services/http/admin.ts, admin-ops.ts       (the Node.js API)
          → lib/api/client.ts  apiRequest()         (the only HTTP code)
          → lib/api/endpoints.ts                    (every path)
```

- Both implementations satisfy the same TypeScript interfaces (`services/admin-contract.ts`, `services/admin-ops-contract.ts`) and the same DTOs (`types/admin.ts`, `types/admin-ops.ts`, `types/admin-exports.ts`). Mock responses have the documented shapes.
- `lib/api/client.ts` adds `Authorization: Bearer <session token>`, `Accept-Language`, a 20 s timeout, unwraps the `{ success, data }` envelope and turns failures into `ApiError` (`unauthorized`, `forbidden`, `not_found`, `conflict`, `validation`, `rate_limited`, `server`, `network`, `timeout`, `not_configured`) with field errors from `errors[]`.
- `services/http/*` checks the identifying keys of every response (`shaped(...)`); a drifted response fails with a clear error instead of half-rendering.
- Hooks in `hooks/` (`use-action.ts`, `use-admin-socket.ts`) run server actions and the realtime socket on the client. No component calls HTTP or a service directly.

Switching to the real backend changes no page: only the environment.

## 2. Connect

1. Implement the endpoints in [ADMIN_API_SPECIFICATION.md](ADMIN_API_SPECIFICATION.md) (order in [ADMIN_BACKEND_HANDOFF.md](ADMIN_BACKEND_HANDOFF.md)).
2. Create staff accounts in the backend (at least one `super_admin`).
3. Set, then restart (rebuild for production):
   ```
   STAYVERZ_API_MODE=api
   NEXT_PUBLIC_API_BASE_URL=https://api.example.com
   ```
4. Sign in at `/en/login` with the staff account. With 2FA required you are sent to `/admin-verify`.
5. The "Mock data" badge disappears; every list, form and action now goes to the API.

## 3. Behaviour in API mode

| Situation | What the console does |
| --- | --- |
| Backend down, timeout, 5xx, or response with the wrong shape on a page load | Admin error screen ("This page couldn't load", retry). No sample data. |
| Same during an action | Error toast with the backend `message` (or a translated generic message); nothing shown as saved. |
| 400/422 with `errors[]` | Field errors next to the fields. |
| 401 | Refresh once, else back to sign-in. |
| 403 | Access message; refusals are logged by the backend. |
| 409 | Conflict message; the page reloads the record. |
| Success | The console shows success only after the API answered, then revalidates the page so lists, counts and badges come from the API. |
| Lists | Every filter, search, sort and page is sent as query parameters; the API does the filtering ([ADMIN_FILTERING_AND_PAGINATION.md](ADMIN_FILTERING_AND_PAGINATION.md)). |
| Exports | Direct CSV or export jobs ([ADMIN_EXPORT_SYSTEM.md](ADMIN_EXPORT_SYSTEM.md)). |
| Chat | REST for inbox and history, WebSocket for updates ([ADMIN_WEBSOCKET_SPECIFICATION.md](ADMIN_WEBSOCKET_SPECIFICATION.md)), polling fallback. |

## 4. Mock mode

- Development only. Data lives in memory and in `.mock-data/*.json` (git-ignored) so it survives restarts; delete the folder to reset.
- Demo sign-ins `admin@login.com`, `superadmin@login.com` (password `STAYVERZ_DEMO_PASSWORD`).
- The mock enforces the same business rules as the backend must (separation of duties, availability, thresholds), so UI flows can be tested. It is not a backend and never leaves the server process.
- PDF, Excel and DOCX exports are disabled in mock mode (no generator); direct CSVs work.
- A production build never uses mock data and never allows demo sign-in.

## 5. Testing the integration locally

1. Run the backend at `http://localhost:4000` (any port; match the URL).
2. `.env.local`: `STAYVERZ_API_MODE=api`, `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000`.
3. `npm run dev`, sign in as staff, walk through the acceptance list in [ADMIN_BACKEND_HANDOFF.md](ADMIN_BACKEND_HANDOFF.md).
4. Use [ADMIN_POSTMAN_COLLECTION.json](ADMIN_POSTMAN_COLLECTION.json) for the API alone (set `baseUrl`, run Sign in, then verify 2FA).
5. A response that does not match the contract surfaces as a 502-style error in the console with the failing endpoint in the server log; compare it with the OpenAPI schema.

## 6. Cache revalidation hook (blog)

Public blog pages are cached by tag `public-blog`. After publish, unpublish,
schedule or delete, the console revalidates the tag itself when the change
was made from the console. If the backend publishes scheduled posts on a
timer, it needs to tell the frontend: OPEN QUESTION on the mechanism (a
signed `POST` to a Next.js revalidation route is the usual choice; it does
not exist yet, and adding it is a public-site change outside this phase).

## 7. Regenerating the contract

`npm run docs:admin-api` rebuilds the catalogue, specification, OpenAPI,
Postman and filtering files from `scripts/admin-api-docs/` and the TypeScript
types. Run it after changing a DTO or an endpoint.
