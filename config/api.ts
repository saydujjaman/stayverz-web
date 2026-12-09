/*
 * File: config/api.ts — where the Stayverz API's routes start.
 *
 * Why: every request path is built from this prefix. NEXT_PUBLIC_API_BASE_URL is the API origin only
 * (e.g. http://localhost:3000); the Stayverz API serves version 1 under /v1 (see the API reference,
 * docs/API-REFERENCE.md in the stayverz-api repository).
 */
export const API_PREFIX = "/v1";
