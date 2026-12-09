import type { IsoDate } from "@/lib/dates/iso-date";
import type { AuditActor, PaymentMethod } from "./admin";

/*
 * Admin operations added for SRS v1.2: the approval engine (APR), the
 * Resolution Centre and damage fund (ADM-07, DMG), referrals and loyalty
 * (REF), providers for Assistance and Experiences (ADM-10), payout holds
 * (ADM-08) and report exports (RPT-A). Contract: docs/ADMIN_API_CONTRACT.md.
 */

export interface PersonRef {
  id: string;
  name: string;
}

// ---------------------------------------------------------------- approvals (APR-01..06)

export const APPROVAL_PROCESSES = ["host_payout", "refund", "damage_payout", "referral_cashout", "adjustment"] as const;
export type ApprovalProcessId = (typeof APPROVAL_PROCESSES)[number];
export type ApprovalAction = "recommend" | "approve" | "send_back" | "reject";
export const APPROVER_ROLES = ["admin", "super_admin"] as const;
export type ApproverRole = (typeof APPROVER_ROLES)[number];

export interface ApprovalStep {
  id: string;
  name: string;
  /** Who may act on this step: any staff with approvals.act ("admin"), or a Super Admin only. */
  approverRole: ApproverRole;
  /** The step applies only when the amount is at least this (BDT). 0 = always. */
  minAmount: number;
  actions: ApprovalAction[];
}

export interface ApprovalProcess {
  id: ApprovalProcessId;
  enabled: boolean;
  steps: ApprovalStep[];
  updatedAt: string;
  updatedBy: string | null;
}

export type ApprovalStatus = "pending" | "sent_back" | "approved" | "rejected" | "closed";

export interface ApprovalEvent {
  id: string;
  at: string;
  actor: AuditActor | PersonRef;
  action: "initiated" | "resubmitted" | ApprovalAction | "closed";
  stepName: string | null;
  comment: string;
}

export interface PaymentRecord {
  method: PaymentMethod;
  /** The bank or mobile-wallet reference the accountant typed. Stayverz does not move money from here. */
  reference: string;
  note: string;
  recordedAt: string;
  recordedBy: string;
}

export interface ApprovalRequest {
  id: string;
  code: string;
  process: ApprovalProcessId;
  title: string;
  amount: number;
  payee: PersonRef;
  /** The record this request is about: a payout, refund, claim, referral cash-out or adjustment. */
  subjectId: string | null;
  initiator: AuditActor | PersonRef;
  createdAt: string;
  status: ApprovalStatus;
  /** Steps that apply to this amount, fixed when the request was made. */
  steps: ApprovalStep[];
  stepIndex: number;
  history: ApprovalEvent[];
  payment: PaymentRecord | null;
}

export interface ApprovalInput {
  process: ApprovalProcessId;
  payeeId: string;
  amount: number;
  title: string;
  subjectId: string | null;
}

// ---------------------------------------------------------------- resolution centre (ADM-07, PAY-06, DMG-01..04)

export type ClaimKind = "damage" | "money_request" | "complaint";
export type ClaimStatus = "awaiting_guest" | "escalated" | "under_review" | "approved" | "partially_approved" | "rejected" | "closed";
export type GuestResponse = "awaiting" | "accepted" | "disputed" | "no_response";

export interface Evidence {
  id: string;
  name: string;
  kind: "image" | "pdf";
  /** A short-lived signed URL from the backend; a sample image in mock mode. */
  url: string;
}

export interface ClaimNote {
  id: string;
  at: string;
  author: string;
  body: string;
}

export interface ClaimDecision {
  approvedAmount: number;
  /** Who pays the host: the guest is asked to pay, or the damage protection fund pays. */
  payer: "guest" | "fund" | "none";
  reason: string;
  decidedBy: string;
  decidedAt: string;
  /** Set when the fund payment is above the commission limit and needs approval (DMG-02). */
  approvalId: string | null;
}

export interface Claim {
  id: string;
  code: string;
  kind: ClaimKind;
  reservationId: string;
  reservationCode: string;
  listingId: string;
  listingTitle: string;
  guest: PersonRef;
  host: PersonRef;
  requestedAmount: number;
  description: string;
  filedAt: string;
  checkOut: IsoDate;
  guestRespondBy: string;
  decideBy: string;
  guestResponse: GuestResponse;
  guestStatement: string;
  evidence: Evidence[];
  status: ClaimStatus;
  decision: ClaimDecision | null;
  notes: ClaimNote[];
  history: ApprovalEvent[];
}

export interface ClaimDetail extends Claim {
  /** Commission Stayverz earned from this property: the normal fund limit (DMG-01). */
  fundLimit: number;
}

export interface ClaimDecisionInput {
  outcome: "approved" | "partially_approved" | "rejected";
  approvedAmount: number;
  payer: "guest" | "fund" | "none";
}

// ---------------------------------------------------------------- referrals and loyalty (REF-01..09)

export const REFERRAL_DIRECTIONS = ["guest_guest", "guest_host", "host_guest", "host_host"] as const;
export type ReferralDirection = (typeof REFERRAL_DIRECTIONS)[number];
export type RewardType = "fixed" | "pct_commission" | "pct_booking" | "points";

export interface RewardSpec {
  type: RewardType;
  value: number;
}

export interface ReferralRule {
  direction: ReferralDirection;
  enabled: boolean;
  referrer: RewardSpec;
  referee: RewardSpec;
  /** Successful bookings that earn a reward (e.g. first 1, or first 3). */
  qualifyingBookings: number;
  /** Maximum reward per referred person, BDT. 0 = no cap. */
  capPerReferee: number;
  validityDays: number;
  /** Smallest booking total (BDT) that earns a reward. 0 = any paid booking. */
  minBooking?: number;
  /** Only referrals made inside the campaign window earn rewards. null = always. */
  campaignStart?: IsoDate | null;
  campaignEnd?: IsoDate | null;
  /** Rewards one referrer can earn under this rule. 0 = no limit. */
  maxRewardsPerReferrer?: number;
  /** Days a credited reward stays in the wallet. 0 = no expiry. */
  rewardExpiryDays?: number;
  updatedAt: string;
  updatedBy: string | null;
}

/**
 * pending: attributed, waiting for the referred user's first paid booking.
 * flagged: fraud signals; waits in the review queue. approved: eligible, credit not yet posted.
 * credited: reward in the referrer's wallet. rejected: no reward. withdrawn: a credited reward taken back.
 */
export type ReferralStatus = "pending" | "flagged" | "approved" | "credited" | "rejected" | "withdrawn";

export interface ReferralEvent {
  at: string;
  status: ReferralStatus;
  by: string;
  note: string;
}

/** Every user's own code and link; stable for the life of the account. */
export interface ReferralCode {
  userId: string;
  name: string;
  role: "guest" | "host" | "co_host";
  code: string;
  url: string;
  createdAt: string;
  referred: number;
  credited: number;
  earned: number;
}

export interface ReferralAnalytics {
  total: number;
  byStatus: Record<ReferralStatus, number>;
  /** Referred users who made a paid booking, of all referred users. */
  conversionRate: number;
  creditedAmount: number;
  pendingReview: number;
  topReferrers: { userId: string; name: string; referred: number; earned: number }[];
}

/** Signals collected at sign-up, used for self-referral checks (mock: entered by the tester). */
export interface ReferralSignals {
  phone?: string | null;
  device?: string | null;
  payment?: string | null;
}

export interface Referral {
  id: string;
  code: string;
  direction: ReferralDirection;
  referrer: PersonRef;
  referee: PersonRef;
  createdAt: string;
  status: ReferralStatus;
  bookingsCounted: number;
  referrerReward: number;
  refereeReward: number;
  /** Self-referral signals (REF-05). */
  flags: ("same_device" | "same_phone" | "same_payment" | "same_nid")[];
  /** The paid booking that earned the reward, once there is one. */
  bookingId?: string | null;
  bookingCode?: string | null;
  creditedAt?: string | null;
  /** Manual wallet adjustments (positive or negative), BDT. */
  adjustments?: number;
  history?: ReferralEvent[];
}

export type WalletEntryKind = "loyalty" | "referral" | "gift_card" | "refund" | "travel_credit";

export interface WalletEntry {
  id: string;
  kind: WalletEntryKind;
  amount: number;
  at: string;
  expiresAt: IsoDate | null;
  note: string;
}

export interface Wallet {
  userId: string;
  name: string;
  role: "guest" | "host" | "co_host";
  balances: Record<WalletEntryKind, number>;
  entries: WalletEntry[];
}

export interface LoyaltySettings {
  /** Share of cash paid earned as credit, e.g. 0.01 (REF-07). */
  earnRate: number;
  expiryMonths: number;
  /** Max share of a booking credit can cover, e.g. 1 = 100%. */
  maxCoverRate: number;
  /** BDT per point (REF-08). */
  pointValue: number;
}

export type GiftCardStatus = "active" | "disabled" | "redeemed" | "expired";

export interface GiftCard {
  id: string;
  code: string;
  amount: number;
  balance: number;
  issuedTo: PersonRef | null;
  expiresAt: IsoDate;
  status: GiftCardStatus;
  createdAt: string;
  createdBy: string;
}

// ---------------------------------------------------------------- providers (ADM-10, AST)

export type ServiceKind = "assistance" | "experience";
export type ProviderStatus = "pending" | "verified" | "rejected" | "suspended";
export type ServiceStatus = "pending" | "approved" | "rejected" | "suspended";

export interface ServiceCategory {
  id: string;
  kind: ServiceKind;
  name: string;
  nameBn: string;
  enabled: boolean;
}

export interface Provider {
  id: string;
  name: string;
  email: string;
  phone: string;
  area: string;
  categoryIds: string[];
  status: ProviderStatus;
  appliedAt: string;
  documents: Evidence[];
  statusReason: string | null;
}

export interface ServiceItem {
  id: string;
  kind: ServiceKind;
  providerId: string;
  providerName: string;
  categoryId: string;
  title: string;
  price: number;
  unit: "per_person" | "per_booking" | "per_hour";
  /** Weekdays offered, 0 = Sunday. */
  days: number[];
  status: ServiceStatus;
  reports: number;
  statusReason: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------- payout holds (ADM-08, TC-ADM-05)

export interface PayoutHold {
  hostId: string;
  hostName: string;
  reason: string;
  since: string;
  by: string;
}

// ---------------------------------------------------------------- reports (RPT-A)

export const ADMIN_REPORTS = ["users", "listings", "reservations", "revenue", "payouts", "refunds", "coupons", "referrals", "claims", "support", "approvals", "admin_activity"] as const;
export type AdminReport = (typeof ADMIN_REPORTS)[number];

export interface OpsOverview {
  pendingApprovals: number;
  myPendingApprovals: number;
  openClaims: number;
  overdueClaims: number;
  flaggedReferrals: number;
  pendingProviders: number;
  pendingServices: number;
  payoutHolds: number;
}
