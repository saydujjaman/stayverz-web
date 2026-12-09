import "server-only";

/*
 * File: services/stayverz/admin.ts — the parts of the admin console that already use the Stayverz API.
 *
 * Why: web Sprint 1 moves the console's foundation to the real API: who the staff member is, what they may
 * open, their two-step sign-in, and the dashboard. Every other admin area still uses sample data; services/
 * index.ts lays these functions over the sample-data service (config/live-areas.ts lists what is live).
 *
 * What it does:
 *   - me()        GET /v1/me → AdminProfile, with API permission codes turned into console permissions
 *                 (config/permission-map.ts).
 *   - overview()  GET /v1/admin/dashboard → AdminOverview (paisa → taka, API booking statuses grouped into the
 *                 console's five), plus the `live` extras: today, newest bookings and work queues.
 *   - opsOverview() the dashboard's work queues in the console's operations shape (same call, cached per request).
 *   - twoFactor   GET /v1/me/mfa, POST /v1/me/mfa/totp/setup, /totp/confirm, /recovery-codes.
 *
 * API endpoints used:
 *   GET  /v1/me                       the person, permissions and two-step state
 *   GET  /v1/admin/dashboard          figures and queues (permission dashboard.view; staff need two-step)
 *   GET  /v1/me/mfa                   two-step on/off and recovery codes left
 *   POST /v1/me/mfa/totp/setup        new authenticator secret + otpauth URL (replaces an unfinished one)
 *   POST /v1/me/mfa/totp/confirm      { code } → turns two-step on, returns 10 recovery codes (shown once)
 *   POST /v1/me/mfa/recovery-codes    { code } → a new set of recovery codes (old ones stop working)
 */
import { cache } from "react";
import { consolePermissions } from "@/config/permission-map";
import { apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { AdminProfile, AdminOverview, LiveBooking, ReservationStatus, TwoFactorEnrollment, TwoFactorStatus } from "@/types/admin";
import type { OpsOverview } from "@/types/admin-ops";
import type { SessionUser } from "@/types/auth";
import type { IsoDate } from "@/lib/dates/iso-date";
import { fetchMe } from "./me";
import { list, num, obj, str, taka } from "./parse";

// ---------------------------------------------------------------- who is signed in

/** The staff profile for the console. Non-staff never reach the console (lib/auth/admin.ts sends them home). */
async function me(user: SessionUser): Promise<AdminProfile> {
  const person = await fetchMe(undefined);
  if (!person) throw new ApiError("unauthorized", "", 401);
  return {
    id: person.id,
    name: user.name,
    email: user.email,
    role: person.isSuperAdmin ? "super_admin" : "admin",
    permissions: consolePermissions(person.permissions),
  };
}

// ---------------------------------------------------------------- dashboard

/**
 * The API's eleven booking statuses grouped into the console's five:
 *   pending   = requested, pending_payment, on_hold_verification (waiting for host, payment or ID check)
 *   confirmed = confirmed, in_progress (paid; guest coming or staying)
 *   completed = completed, review_closed
 *   cancelled = cancelled, expired, no_show
 *   declined  = declined
 */
const STATUS_GROUP: Record<string, ReservationStatus> = {
  requested: "pending",
  pending_payment: "pending",
  on_hold_verification: "pending",
  confirmed: "confirmed",
  in_progress: "confirmed",
  completed: "completed",
  review_closed: "completed",
  cancelled: "cancelled",
  expired: "cancelled",
  no_show: "cancelled",
  declined: "declined",
};

const groupOf = (status: string): ReservationStatus => STATUS_GROUP[status] ?? "pending";

/** GET /v1/admin/dashboard, once per request (the overview and the operations queues share it). */
const fetchDashboard = cache(async () => obj(await apiRequest("/v1/admin/dashboard")));

async function overview(): Promise<AdminOverview> {
  const d = await fetchDashboard();
  const people = d.people ? obj(d.people) : null;
  const listings = d.listings ? obj(d.listings) : null;
  const bookings = d.bookings ? obj(d.bookings) : null;
  const money = d.money ? obj(d.money) : null;

  // bookings by the console's five statuses
  const byStatus: Record<ReservationStatus, number> = { pending: 0, confirmed: 0, completed: 0, cancelled: 0, declined: 0 };
  for (const [status, count] of Object.entries(obj(bookings?.byStatus))) byStatus[groupOf(status)] += num(count);

  const listingStatus = obj(listings?.byStatus);
  const thisMonth = obj(money?.thisMonth);
  const payouts = obj(money?.payouts);
  const today = obj(bookings?.today);

  const recentBookings: LiveBooking[] = list(bookings?.recent).map((row) => {
    const b = obj(row);
    return {
      id: str(b.id),
      code: str(b.code),
      guestName: str(obj(b.guest).name),
      listingTitle: str(obj(b.listing).title),
      checkIn: str(b.checkIn) as IsoDate,
      checkOut: str(b.checkOut) as IsoDate,
      total: taka(b.totalPaisa),
      status: groupOf(str(b.status)),
      apiStatus: str(b.status),
    };
  });

  return {
    users: { total: num(people?.total), hosts: num(people?.hosts), coHosts: 0, guests: num(people?.guests) },
    // "active" = published (bookable); "pending" = waiting for a staff review
    listings: { total: num(listings?.total), active: num(listingStatus.published), pending: num(listingStatus.in_review) },
    reservations: { total: num(bookings?.total), byStatus },
    finance: {
      gross: taka(thisMonth.paidByGuestsPaisa),
      commission: taka(thisMonth.commissionPaisa),
      serviceFees: 0, // the API reports guest payments and commission; fees are inside the guest payment
      net: taka(thisMonth.commissionPaisa),
      refunds: taka(thisMonth.refundsPaisa),
      cancellationCharges: 0,
      payoutsPending: taka(payouts.waitingPaisa),
      payoutsCompleted: taka(payouts.paidThisMonthPaisa),
      payoutsFailed: 0,
      monthly: list(money?.monthly).map((row) => {
        const m = obj(row);
        return { month: str(m.month), gross: taka(m.paidByGuestsPaisa), commission: taka(m.commissionPaisa), refunds: taka(m.refundsPaisa) };
      }),
    },
    // these lists come with the users, finance and support areas in later sprints
    recentTransactions: [],
    recentUsers: [],
    pendingVerifications: [],
    recentTickets: [],
    live: {
      generatedAt: str(d.generatedAt),
      sections: { people: !!people, listings: !!listings, bookings: !!bookings, money: !!money },
      newUsersThisMonth: num(people?.newThisMonth),
      today: { checkIns: num(today.checkIns), checkOuts: num(today.checkOuts), staying: num(today.staying), newBookings: num(today.newBookings) },
      recentBookings,
      queues: list(d.queues).map((row) => ({ key: str(obj(row).key), count: num(obj(row).count) })),
      payoutsWaitingCount: num(payouts.waitingCount),
    },
  };
}

/** The operations summary from the same dashboard call. Figures the API does not track yet are 0. */
async function opsOverview(): Promise<OpsOverview> {
  const d = await fetchDashboard();
  const queue = (key: string) => num(obj(list(d.queues).find((row) => obj(row).key === key)).count);
  return {
    pendingApprovals: queue("approvals"),
    myPendingApprovals: queue("approvals"),
    openClaims: queue("claims"),
    overdueClaims: 0,
    flaggedReferrals: 0,
    pendingProviders: 0,
    pendingServices: 0,
    payoutHolds: 0,
  };
}

// ---------------------------------------------------------------- two-step sign-in

/**
 * The console's two-step state from GET /v1/me (+ /v1/me/mfa for the codes left):
 *   enrolled = two-step is on for the account; required = this session needs it for admin tools;
 *   verified = this session was signed in with the code. The API locks sign-in itself after wrong codes.
 */
async function twoFactorStatus(): Promise<TwoFactorStatus> {
  const person = await fetchMe(undefined);
  if (!person) throw new ApiError("unauthorized", "", 401);
  const left = person.mfaEnabled ? num(obj(await apiRequest("/v1/me/mfa")).recoveryCodesRemaining) : 0;
  return {
    required: person.session.mfaNeeded,
    enrolled: person.mfaEnabled,
    verified: person.session.mfa,
    lockedUntil: null,
    platformRequires: person.mfaRequired || (person.session.mfaNeeded && person.mfaEnabled),
    recoveryCodesLeft: left,
  };
}

/** Starts authenticator set-up: a new secret every time (an unfinished one is replaced). */
async function enroll(): Promise<TwoFactorEnrollment> {
  const body = obj(await apiRequest("/v1/me/mfa/totp/setup", { method: "POST" }));
  return { secret: str(body.secret), otpauthUri: str(body.otpauthUrl) };
}

/**
 * Checks a code in this session. With two-step still off this finishes the set-up and returns the recovery
 * codes; the person then signs in again so the new session carries the two-step mark (the form does that).
 * With two-step already on, the API only accepts the code at sign-in, so the person is asked to sign in again.
 */
async function verify(code: string): Promise<TwoFactorStatus> {
  const status = await twoFactorStatus();
  if (status.enrolled) throw new ApiError("unauthorized", "", 401, {}, "MFA_SIGN_IN_AGAIN");
  if (!/^\d{6}$/.test(code)) throw new ApiError("validation", "", 400, {}, "MFA_CODE_INVALID");
  const body = obj(await apiRequest("/v1/me/mfa/totp/confirm", { method: "POST", body: { code } }));
  const recoveryCodes = list(body.recoveryCodes).filter((c): c is string => typeof c === "string");
  return { ...status, enrolled: true, recoveryCodesLeft: recoveryCodes.length, recoveryCodes };
}

async function regenerateRecoveryCodes(code: string): Promise<TwoFactorStatus> {
  const body = obj(await apiRequest("/v1/me/mfa/recovery-codes", { method: "POST", body: { code } }));
  const recoveryCodes = list(body.recoveryCodes).filter((c): c is string => typeof c === "string");
  return { ...(await twoFactorStatus()), recoveryCodesLeft: recoveryCodes.length, recoveryCodes };
}

/** Turning two-step off needs the password too (POST /v1/me/mfa/disable); that form comes with Account → Security. */
async function disable(): Promise<TwoFactorStatus> {
  throw new ApiError("validation", "", 400, {}, "MFA_DISABLE_NEEDS_PASSWORD");
}

/** Live admin functions, laid over the sample-data service in services/index.ts. */
export const stayverzAdminLive = {
  me,
  overview,
  twoFactor: {
    // the API knows the session from the bearer token, so the console's user and session key are not needed
    status: () => twoFactorStatus(),
    enroll: () => enroll(),
    verify: (_user: SessionUser, _sessionKey: string, code: string) => verify(code),
    regenerateRecoveryCodes: (_user: SessionUser, _sessionKey: string, code: string) => regenerateRecoveryCodes(code),
    disable: () => disable(),
  },
};

export const stayverzOpsLive = { overview: () => opsOverview() };
