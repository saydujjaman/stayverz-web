# Stayverz Admin and Super Admin: backend handoff package

This folder is everything the Backend Team needs to build the Node.js API
behind the Admin and Super Admin console (`/[lang]/admin/*`). The console is
finished on the frontend and runs today on sample data. When the API exists
and the environment variables in [ADMIN_ENVIRONMENT_VARIABLES.md](ADMIN_ENVIRONMENT_VARIABLES.md)
point at it, every screen reads and writes through the API with no page
changes.

**Status of every endpoint here: PROPOSED.** Nothing is implemented on the
backend yet. The contract describes what the frontend already sends and
expects (`services/http/admin.ts`, `services/http/admin-ops.ts`,
`lib/api/client.ts`). Where the SRS v1.2 does not decide a business rule, the
documents say **OPEN QUESTION** instead of inventing one.

## Scope

In scope: Admin dashboard, Super Admin capabilities (same console, more
permissions), and the shared admin components, services, hooks and API
architecture. Out of scope: Host, Co-host and Guest dashboards, host
onboarding, mobile apps and the public website (the public blog endpoints are
listed only because admin publishing feeds them).

## The documents

| # | File | What it is for |
| --- | --- | --- |
| 1 | [README.md](README.md) | This overview |
| 2 | [ADMIN_API_CATALOG.md](ADMIN_API_CATALOG.md) | Every endpoint by module, one line each (generated) |
| 3 | [ADMIN_API_SPECIFICATION.md](ADMIN_API_SPECIFICATION.md) | Conventions, then the full contract for each endpoint: permission, parameters, body fields and validation, errors, rules, audit, entities, examples (generated) |
| 4 | [ADMIN_OPENAPI.yaml](ADMIN_OPENAPI.yaml) | OpenAPI 3.1, every endpoint and schema (generated) |
| 5 | [ADMIN_AUTH_AND_RBAC.md](ADMIN_AUTH_AND_RBAC.md) | Tokens, sessions, 2FA, lockout, roles, the 40 permissions, separation of duties |
| 6 | [ADMIN_DATABASE_DESIGN.md](ADMIN_DATABASE_DESIGN.md) | Conceptual data model: entities, keys, enums, indexes, ledgers, consistency rules |
| 7 | [ADMIN_FILTERING_AND_PAGINATION.md](ADMIN_FILTERING_AND_PAGINATION.md) | Filter, search, sort and paging schema of every table (generated) |
| 8 | [ADMIN_EXPORT_SYSTEM.md](ADMIN_EXPORT_SYSTEM.md) | PDF, Excel, CSV and DOCX exports, the export job lifecycle, file security |
| 9 | [ADMIN_WEBSOCKET_SPECIFICATION.md](ADMIN_WEBSOCKET_SPECIFICATION.md) | Realtime gateway for the chat console and moderation |
| 10 | [ADMIN_INTEGRATION_GUIDE.md](ADMIN_INTEGRATION_GUIDE.md) | How the frontend talks to the API, API mode, connecting and testing |
| 11 | [ADMIN_BACKEND_HANDOFF.md](ADMIN_BACKEND_HANDOFF.md) | Build order, module dependencies, acceptance criteria |
| 12 | [ADMIN_SRS_COMPLIANCE.md](ADMIN_SRS_COMPLIANCE.md) | SRS v1.2 requirement → frontend behaviour → API → backend responsibility → gaps |
| 13 | [ADMIN_API_TEST_CASES.md](ADMIN_API_TEST_CASES.md) | Backend test cases: auth, RBAC, CRUD, conflicts, money, approvals, exports, filters |
| 14 | [ADMIN_POSTMAN_COLLECTION.json](ADMIN_POSTMAN_COLLECTION.json) | Importable Postman v2.1 collection by module (generated) |
| 15 | [ADMIN_ENVIRONMENT_VARIABLES.md](ADMIN_ENVIRONMENT_VARIABLES.md) | Every variable, public or secret |
| 16 | [ADMIN_MODULE_AUDIT.md](ADMIN_MODULE_AUDIT.md) | Module-by-module audit of the console: screens, data, actions, permissions, APIs, mock status, gaps |

## How to use it

1. Read the conventions at the top of [ADMIN_API_SPECIFICATION.md](ADMIN_API_SPECIFICATION.md) and [ADMIN_AUTH_AND_RBAC.md](ADMIN_AUTH_AND_RBAC.md) first: envelope, errors, reason field, audit, money and dates apply to every endpoint.
2. Plan the build with [ADMIN_BACKEND_HANDOFF.md](ADMIN_BACKEND_HANDOFF.md) and [ADMIN_DATABASE_DESIGN.md](ADMIN_DATABASE_DESIGN.md).
3. Implement each module against its section of the specification; generate server stubs or validators from [ADMIN_OPENAPI.yaml](ADMIN_OPENAPI.yaml) if you like.
4. Test with the Postman collection and [ADMIN_API_TEST_CASES.md](ADMIN_API_TEST_CASES.md).
5. Connect the console with [ADMIN_INTEGRATION_GUIDE.md](ADMIN_INTEGRATION_GUIDE.md).

## Where the contract comes from (and how to change it)

The catalogue, specification, OpenAPI file, Postman collection and filtering
document are generated from one source:

- `scripts/admin-api-docs/catalog.mjs`: every endpoint (method, path, permission, body, response, rules, audit event, entities, validation).
- `scripts/admin-api-docs/filters.mjs`: the filter schema of every table.
- `scripts/admin-api-docs/schemas.mjs`: turns the TypeScript DTOs (`types/admin.ts`, `types/admin-ops.ts`, `types/admin-exports.ts`, `config/admin-permissions.ts`, `types/auth`) into JSON Schemas, so the documented shapes are the shapes the frontend validates.

After changing a DTO or an endpoint, run `npm run docs:admin-api`. If the
Backend Team needs a contract change, change the frontend adapter
(`services/http/*`), the DTO and the catalogue together so the three never
drift.

## Earlier documents

`docs/ADMIN_API_CONTRACT.md`, `docs/ADMIN_SRS_COMPLIANCE.md`,
`docs/WEBSOCKET_CONTRACT.md`, `docs/API_CONTRACT.md` and
`docs/BACKEND_HANDOFF.md` came from earlier phases. This package supersedes
`docs/ADMIN_API_CONTRACT.md` for the Admin console (one known drift there is
fixed here: translation endpoints are `/admin/translations/{code}` and
`/admin/translations/{code}/missing`). The earlier SRS compliance file keeps
the frontend test evidence per phase; [ADMIN_SRS_COMPLIANCE.md](ADMIN_SRS_COMPLIANCE.md)
here adds the API and backend view.
