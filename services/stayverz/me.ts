import "server-only";

/*
 * File: services/stayverz/me.ts — the signed-in person, as the Stayverz API describes them.
 *
 * Why: sign-in, the menu, the permission checks and the two-step state all come from one call,
 * GET /v1/me. It is read once per request (React cache, keyed by the token) and shared by every caller.
 *
 * API endpoint used:
 *   GET /v1/me — profile, contacts, isStaff, isHost, isSuperAdmin, permissions (API codes, "*" for super
 *                admin), mfaEnabled, mfaRequired and session { mfa, mfaNeeded }.
 */
import { cookies } from "next/headers";
import { cache } from "react";
import { SESSION_COOKIE } from "@/config/session";
import { apiRequest } from "@/lib/api/client";
import { isApiError } from "@/lib/api/errors";
import type { SessionUser } from "@/types/auth";
import { bool, list, obj, str, strOrNull } from "./parse";

/** What the console needs from GET /v1/me. */
export interface StayverzMe {
  id: string;
  displayName: string;
  email: string;
  phone: string | null;
  isStaff: boolean;
  isHost: boolean;
  isSuperAdmin: boolean;
  /** The API permission codes ("*" = everything). See config/permission-map.ts. */
  permissions: string[];
  mfaEnabled: boolean;
  /** Staff who must turn two-step sign-in on before admin tools work. */
  mfaRequired: boolean;
  /** This session: signed in with the two-step code (mfa), and whether admin tools need that (mfaNeeded). */
  session: { mfa: boolean; mfaNeeded: boolean };
}

/** The primary entry of a contact list ({ email | phone, isPrimary }), else the first one. */
function primary(items: unknown[], field: "email" | "phone"): string | null {
  const rows = items.map(obj);
  const row = rows.find((r) => r.isPrimary === true) ?? rows[0];
  return row ? strOrNull(row[field]) : null;
}

export function readMe(payload: unknown): StayverzMe {
  const body = obj(payload);
  const session = obj(body.session);
  return {
    id: str(body.id),
    displayName: str(body.displayName),
    email: primary(list(body.emails), "email") ?? "",
    phone: primary(list(body.phones), "phone"),
    isStaff: bool(body.isStaff),
    isHost: bool(body.isHost),
    isSuperAdmin: bool(body.isSuperAdmin),
    permissions: list(body.permissions).filter((p): p is string => typeof p === "string"),
    mfaEnabled: bool(body.mfaEnabled),
    mfaRequired: bool(body.mfaRequired),
    session: { mfa: bool(session.mfa), mfaNeeded: bool(session.mfaNeeded) },
  };
}

/**
 * GET /v1/me with the given access token (or the session cookie when none is given); null when the token is
 * not accepted (expired, signed out). Other failures are thrown. One call per token per request.
 */
export async function fetchMe(token: string | undefined): Promise<StayverzMe | null> {
  // the same token, given or from the cookie, shares one cached call
  const value = token ?? (await cookies()).get(SESSION_COOKIE)?.value;
  return value ? fetchMeFor(value) : null;
}

const fetchMeFor = cache(async (token: string): Promise<StayverzMe | null> => {
  try {
    return readMe(await apiRequest("/v1/me", { token }));
  } catch (error) {
    if (isApiError(error) && error.code === "unauthorized") return null;
    throw error;
  }
});

/**
 * The console's SessionUser for a Stayverz account. Staff are admin (super_admin with "*"); everyone else is a
 * host when they have a listing, otherwise a guest. Co-hosts get their own area in a later sprint.
 */
export function sessionUserOf(me: StayverzMe): SessionUser {
  const role = me.isStaff ? (me.isSuperAdmin ? "super_admin" : "admin") : me.isHost ? "host" : "guest";
  return {
    id: me.id,
    name: me.displayName || me.email || me.phone || "Stayverz",
    email: me.email,
    phone: me.phone,
    avatarUrl: null, // profile photos come with the account pages
    role,
  };
}
