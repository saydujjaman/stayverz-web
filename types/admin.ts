import type { IsoDate, IsoMonth } from "@/lib/dates/iso-date";
import type { AdminPermission } from "@/config/admin-permissions";
import type { ContentDocument } from "@/types/cms";

/*
 * Admin console data shapes. Mirrors the PROPOSED contract in
 * docs/ADMIN_API_CONTRACT.md. Timestamps are ISO 8601 strings; dates without a
 * time are IsoDate (YYYY-MM-DD). Amounts are whole BDT.
 */

export type StaffRole = "admin" | "super_admin";

/** The signed-in staff member and what they may do (GET /admin/me). */
export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  permissions: AdminPermission[];
}

/** List queries share one shape; each endpoint documents which filters it reads. */
export interface ListQuery {
  q?: string;
  status?: string;
  role?: string;
  type?: string;
  hostId?: string;
  guestId?: string;
  listingId?: string;
  from?: IsoDate;
  to?: IsoDate;
  sort?: string;
  dir?: "asc" | "desc";
  page: number;
  pageSize: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Who did something, recorded with every mutation. The backend derives it from the token. */
export interface AuditActor {
  id: string;
  name: string;
  role: StaffRole;
}

/** Every admin mutation carries a reason; sensitive ones require it to be non-empty. */
export interface MutationContext {
  actor: AuditActor;
  reason: string;
}

// ---------------------------------------------------------------- users

export type UserRole = "host" | "co_host" | "guest";
export type AccountStatus = "active" | "invited" | "blocked" | "suspended";
export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: AccountStatus;
  verification: VerificationStatus;
  city: string;
  joinedAt: string;
  lastActiveAt: string | null;
  listingsCount: number;
  bookingsCount: number;
  /** Host lifetime earnings after commission; 0 for guests. */
  earnings: number;
  /** Profile photo URL (a small data URL in mock mode). */
  avatarUrl?: string | null;
  address?: string | null;
  /** Guest lifetime spend on confirmed and completed stays. */
  spent?: number;
  /** Staff-only notes from account creation or later edits. */
  adminNotes?: string | null;
  /** Web Sprint 18: how the account was opened — guest, host or service_provider (API only). */
  accountType?: "guest" | "host" | "service_provider";
  /** Web Sprint 18: number of listings this member co-hosts; 0 or missing: not a co-host (API only). */
  cohostListings?: number;
}

export type DocumentKind = "nid_front" | "nid_back" | "selfie" | "trade_license";

export interface IdentityDocument {
  id: string;
  kind: DocumentKind;
  status: VerificationStatus;
  uploadedAt: string;
  /** Masked number, safe to list (e.g. ••••••4821). */
  maskedNumber: string | null;
}

/** Returned only by the logged document-access endpoint. URLs are short-lived. */
export interface DocumentAccess {
  documents: (IdentityDocument & { url: string })[];
  nidNumber: string | null;
  expiresAt: string;
}

export interface CoHostLink {
  hostId: string;
  hostName: string;
  coHostId: string;
  coHostName: string;
  scope: "full" | "calendar" | "messages";
  since: string;
  /** Listings this co-host may manage; empty or absent means every listing of the host. */
  listingIds?: string[];
}

export interface AdminUserDetail extends AdminUser {
  documents: IdentityDocument[];
  coHosts: CoHostLink[];
}

export interface UserInput {
  name: string;
  email: string;
  phone: string;
  role: "host" | "co_host" | "guest";
  city: string;
  address?: string;
  /** "invited" sends a set-your-password email; "active" also sends it but lets the account sign in by OTP straight away. */
  status?: "active" | "invited";
  verification?: "unverified" | "pending" | "verified";
  adminNotes?: string;
  /** Square JPEG/PNG/WebP data URL, at most ~200 KB. */
  avatarUrl?: string;
  /** Referral code typed at registration (attributed after the account exists). */
  referralCode?: string;
}

export interface UserPatch {
  name: string;
  phone: string;
  city: string;
  address?: string;
}

// ---------------------------------------------------------------- listings

export type ListingModeration = "draft" | "pending" | "approved" | "rejected" | "suspended";
export type ListingVisibility = "listed" | "unlisted";

export interface ListingPhoto {
  url: string;
  caption: string;
}

export interface AdminListing {
  id: string;
  title: string;
  hostId: string;
  hostName: string;
  city: string;
  area: string;
  category: string;
  status: ListingModeration;
  visibility: ListingVisibility;
  nightlyPrice: number;
  weekendPrice: number;
  cleaningFee: number;
  guests: number;
  bedrooms: number;
  beds: number;
  baths: number;
  minNights: number;
  instantBook: boolean;
  amenities: string[];
  photos: ListingPhoto[];
  description: string;
  rating: number | null;
  reviewsCount: number;
  createdAt: string;
  updatedAt: string;
  /** Last staff member who edited on the host's behalf; ownership stays with the host. */
  lastEditedBy: AuditActor | null;
  /** Derived from reservations when read (never stored): confirmed + completed. */
  bookedCount?: number;
  /** Derived: every reservation, whatever its status. */
  reservationCount?: number;
}

export type ListingInput = Pick<
  AdminListing,
  | "title"
  | "city"
  | "area"
  | "category"
  | "nightlyPrice"
  | "weekendPrice"
  | "cleaningFee"
  | "guests"
  | "bedrooms"
  | "beds"
  | "baths"
  | "minNights"
  | "instantBook"
  | "amenities"
  | "photos"
  | "description"
>;

export interface ListingAvailability {
  listingId: string;
  blocked: IsoDate[];
  booked: IsoDate[];
}

// ---------------------------------------------------------------- reservations

export type ReservationStatus = "pending" | "confirmed" | "completed" | "cancelled" | "declined";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded" | "partially_refunded";

export interface AdminReservation {
  id: string;
  code: string;
  listingId: string;
  listingTitle: string;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  checkIn: IsoDate;
  checkOut: IsoDate;
  nights: number;
  guests: number;
  status: ReservationStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  discount: number;
  serviceFee: number;
  total: number;
  commission: number;
  hostPayout: number;
  couponCode: string | null;
  createdAt: string;
  /** Set when staff booked for the guest. The reservation still belongs to `guestId`. */
  createdBy?: AuditActor | null;
  createdReason?: string;
  adults?: number;
  children?: number;
  specialRequests?: string;
  paymentMethod?: PaymentMethod;
  paymentHistory?: PaymentEvent[];
  /**
   * Only from the Stayverz API (web Sprint 5): the API's own booking status (requested, pending_payment,
   * on_hold_verification, confirmed, in_progress, completed, review_closed, cancelled, declined, expired, no_show)
   * and payment state (unpaid, paid, refund_pending, refunded, partly_refunded). `status` / `paymentStatus` keep the
   * console's shorter words for screens that still group by them.
   */
  liveStatus?: string;
  livePayment?: string;
  listingCity?: string | null;
  /** A change of dates or guests waits for an answer or a payment. */
  openChange?: boolean;
}

export interface PaymentEvent {
  at: string;
  status: PaymentStatus;
  by: AuditActor | null;
  note: string;
}

// ---------------------------------------------------------------- staff booking for a guest

export type StaffPaymentMethod = "cash" | "admin_recorded";
export type StaffPaymentStatus = "pending" | "paid" | "failed";

export interface GuestBookingRequest {
  listingId: string;
  guestId: string;
  checkIn: IsoDate;
  checkOut: IsoDate;
  adults: number;
  children: number;
  specialRequests: string;
}

export interface GuestBookingInput extends GuestBookingRequest {
  paymentMethod: StaffPaymentMethod;
  paymentStatus: StaffPaymentStatus;
}

/** Why a stay cannot be booked. The last four come from the Stayverz API (web Sprint 12). */
export type BookingProblem = "dates" | "min_nights" | "too_long" | "too_many_guests" | "unavailable" | "not_bookable" | "not_guest" | "guest_inactive" | "pets_not_allowed" | "use_time_slot" | "one_day_only" | "coupon";

export interface BookingQuote {
  nights: number;
  /** Price of each night, after calendar price changes and weekend prices. */
  nightly: { date: IsoDate; price: number }[];
  nightsTotal: number;
  cleaningFee: number;
  /** Not configured on the platform yet: always 0. */
  extraGuestFee: number;
  discount: number;
  serviceFee: number;
  serviceFeeRate: number;
  total: number;
  commission: number;
  hostPayout: number;
  /** Nights that are blocked or already booked. */
  conflicts: IsoDate[];
  problems: BookingProblem[];
  /** Web Sprint 12 (Stayverz API): the API's own words for what is wrong (e.g. "minimum stay is 2 nights"). */
  details?: string[];
  /** Books at once (and waits for payment) or goes to the host as a request. */
  instant?: boolean;
  /** What the guest lacks for the host's Instant Book requirements (then it is a request). */
  instantBookMissing?: string[];
  /** How long an Instant Book booking waits for payment before the dates are released. */
  holdMinutes?: number | null;
}

// ---------------------------------------------------------------- finance

export type TransactionType = "booking_payment" | "refund" | "payout" | "cancellation_charge" | "adjustment" | "claim_payout";
export type TransactionStatus = "succeeded" | "pending" | "failed" | "reversed";
/** `cash` and `admin_recorded` are only used by staff booking for a guest; no money moves in the mock. */
export type PaymentMethod = "bkash" | "nagad" | "card" | "bank" | "cash" | "admin_recorded";

export interface Transaction {
  id: string;
  reference: string;
  type: TransactionType;
  status: TransactionStatus;
  method: PaymentMethod;
  amount: number;
  commission: number;
  net: number;
  reservationId: string | null;
  reservationCode: string | null;
  hostId: string;
  hostName: string;
  guestId: string | null;
  guestName: string | null;
  createdAt: string;
}

export type PayoutStatus = "pending" | "processing" | "completed" | "failed";

export interface Payout {
  id: string;
  hostId: string;
  hostName: string;
  amount: number;
  reservationCodes: string[];
  method: PaymentMethod;
  account: string;
  status: PayoutStatus;
  scheduledFor: IsoDate;
  paidAt: string | null;
  failureReason: string | null;
}

export type RefundStatus = "requested" | "approved" | "rejected" | "processed";

export interface Refund {
  id: string;
  reservationId: string;
  reservationCode: string;
  guestName: string;
  hostName: string;
  amount: number;
  cancellationCharge: number;
  reason: string;
  status: RefundStatus;
  requestedAt: string;
}

export interface MonthlyRevenue {
  month: string;
  gross: number;
  commission: number;
  refunds: number;
}

export interface CommissionSettings {
  /** Charged to the host on each booking subtotal, 0–1. */
  hostCommissionRate: number;
  /** Charged to the guest on top of the subtotal, 0–1. */
  guestServiceFeeRate: number;
  /** Kept from the refund when a guest cancels late, 0–1. */
  cancellationChargeRate: number;
  payoutDelayDays: number;
}

export interface FinanceOverview {
  gross: number;
  commission: number;
  serviceFees: number;
  net: number;
  refunds: number;
  cancellationCharges: number;
  payoutsPending: number;
  payoutsCompleted: number;
  payoutsFailed: number;
  monthly: MonthlyRevenue[];
  commissionSettings: CommissionSettings;
}

export type FinanceReport = "transactions" | "payouts" | "refunds";

// ---------------------------------------------------------------- overview

export interface AdminOverview {
  users: { total: number; hosts: number; coHosts: number; guests: number };
  listings: { total: number; active: number; pending: number };
  reservations: { total: number; byStatus: Record<ReservationStatus, number> };
  finance: Omit<FinanceOverview, "commissionSettings">;
  recentTransactions: Transaction[];
  recentUsers: AdminUser[];
  pendingVerifications: AdminUser[];
  recentTickets: SupportTicket[];
  /**
   * Only from the Stayverz API (GET /v1/admin/dashboard): what this staff member's permissions let the API show,
   * today's arrivals, the newest bookings and the work queues. Absent with sample data.
   */
  live?: LiveDashboard;
}

/** The Stayverz API dashboard parts that have no place in the sample-data overview. */
export interface LiveDashboard {
  generatedAt: string;
  /** Sections the API sent (each needs its own permission); a missing one is hidden, not shown as zero. */
  sections: { people: boolean; listings: boolean; bookings: boolean; money: boolean };
  newUsersThisMonth: number;
  today: { checkIns: number; checkOuts: number; staying: number; newBookings: number };
  recentBookings: LiveBooking[];
  /** Work waiting for staff, only the ones this person may act on (key e.g. listing_reviews). */
  queues: { key: string; count: number }[];
  payoutsWaitingCount: number;
}

export interface LiveBooking {
  id: string;
  code: string;
  guestName: string;
  listingTitle: string;
  checkIn: IsoDate;
  checkOut: IsoDate;
  /** Taka. */
  total: number;
  status: ReservationStatus;
  /** The API's own booking status (e.g. pending_payment), for the tooltip. */
  apiStatus: string;
}

// ---------------------------------------------------------------- coupons and offers

export type DiscountType = "percent" | "fixed";

export interface CouponRestrictions {
  listingIds: string[];
  categories: string[];
  hostIds: string[];
}

export interface CouponInput {
  code: string;
  description: string;
  type: DiscountType;
  /** Percent (1–100) or BDT amount. */
  value: number;
  maxDiscount: number | null;
  minBookingAmount: number;
  startsAt: IsoDate;
  expiresAt: IsoDate;
  usageLimit: number | null;
  perUserLimit: number;
  firstBookingOnly: boolean;
  restrictions: CouponRestrictions;
  active: boolean;
}

export interface Coupon extends CouponInput {
  id: string;
  usedCount: number;
  totalDiscount: number;
  bookingRevenue: number;
  createdAt: string;
}

export type CouponState = "active" | "scheduled" | "expired" | "inactive" | "exhausted";

export interface CouponUsage {
  id: string;
  reservationCode: string;
  guestName: string;
  discount: number;
  bookingAmount: number;
  usedAt: string;
}

export type OfferAudience = "all" | "new_guests" | "returning_guests";

export interface OfferInput {
  title: string;
  description: string;
  bannerUrl: string;
  discountType: DiscountType;
  discountValue: number;
  audience: OfferAudience;
  listingIds: string[];
  categories: string[];
  startsAt: IsoDate;
  endsAt: IsoDate;
  featured: boolean;
  enabled: boolean;
}

export interface Offer extends OfferInput {
  id: string;
  views: number;
  clicks: number;
  bookings: number;
  revenue: number;
  createdAt: string;
}

// ---------------------------------------------------------------- blog


export type BlogLocale = "en" | "bn";
/** `unpublished`: was live, taken down; `archived`: hidden from lists and the public (soft delete). */
export type BlogStatus = "draft" | "scheduled" | "published" | "unpublished" | "archived";
export type ArticleSchemaType = "BlogPosting" | "Article" | "NewsArticle";

export interface BlogSeo {
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  keywords: string[];
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  robotsIndex: boolean;
  robotsFollow: boolean;
  schemaType: ArticleSchemaType;
  breadcrumbs: boolean;
}

export interface BlogImage {
  url: string;
  alt: string;
  /** Content media id when the image came from the media library (Package 2). */
  mediaId?: string | null;
}

export interface BlogPostInput {
  locale: BlogLocale;
  /** Posts that translate each other share this key (hreflang alternates). */
  translationKey: string;
  title: string;
  slug: string;
  excerpt: string;
  /**
   * Legacy body: the Markdown subset (## / ### headings, lists, > quotes, ![alt](url), **bold**, *italic*, [links](/path)).
   * Read only when `document` is null; articles saved with the rich editor send "".
   */
  content: string;
  /** Canonical body since Package 2: versioned Tiptap JSON (lib/content/schema.ts). Null for articles not yet migrated. */
  document: ContentDocument | null;
  /** Featured articles lead the public blog index. */
  featured: boolean;
  featuredImage: BlogImage | null;
  categoryId: string;
  tags: string[];
  authorId: string;
  relatedIds: string[];
  seo: BlogSeo;
}

export interface BlogPost extends BlogPostInput {
  id: string;
  status: BlogStatus;
  publishAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Optimistic-concurrency counter; saves send the version they started from (409 when it moved). */
  version: number;
  /** The working copy differs from the published copy (saving never changes the live article). */
  hasUnpublishedChanges: boolean;
  updatedBy: AuditActor | null;
  publishedBy: AuditActor | null;
}

export interface BlogCategory {
  id: string;
  slug: string;
  name: Record<BlogLocale, string>;
}

export interface BlogAuthor {
  id: string;
  name: string;
  bio: string;
}

export interface BlogTaxonomy {
  categories: BlogCategory[];
  authors: BlogAuthor[];
  tags: string[];
}

/** What public pages and the sitemap get: published, due posts only. */
export interface PublicBlogPost extends BlogPost {
  category: BlogCategory | null;
  author: BlogAuthor | null;
  /** Other languages of this post that are public, by locale → slug. */
  translations: Partial<Record<BlogLocale, string>>;
}

// ---------------------------------------------------------------- support

export type TicketStatus = "open" | "pending" | "resolved" | "closed";
export type TicketPriority = "low" | "normal" | "high" | "urgent";
export type TicketCategory = "booking" | "payment" | "listing" | "account" | "other";

export interface TicketMessage {
  id: string;
  authorName: string;
  fromStaff: boolean;
  body: string;
  at: string;
}

export interface SupportTicket {
  id: string;
  number: string;
  subject: string;
  requesterId: string;
  requesterName: string;
  requesterRole: UserRole;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assigneeId: string | null;
  assigneeName: string | null;
  reservationCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketDetail extends SupportTicket {
  messages: TicketMessage[];
  notes: TicketMessage[];
}

export type ConversationStatus = "active" | "flagged" | "archived";

/** Conversation metadata; message bodies need a logged access (POST …/access). */
export interface ConversationSummary {
  id: string;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  listingTitle: string;
  status: ConversationStatus;
  messageCount: number;
  lastMessageAt: string;
  /** Policy reasons found by moderation (never the message text itself). */
  flags: ModerationFlag[];
  /** "booking": host and guest about a stay; the others are a party talking to Stayverz support. Absent means "booking". */
  kind?: ChatKind;
  /** The host, guest or provider in a support conversation. */
  party?: { id: string; name: string; role: "host" | "guest" | "provider" };
  bookingCode?: string | null;
  /** Messages staff have not seen yet. */
  unread?: number;
  /** Participants cannot send messages while suspended. */
  messagingSuspended?: boolean;
  /** Support may write into the conversation only while intervention is on. */
  intervention?: boolean;
  /** The reservation behind a booking chat, for the message details and links. */
  booking?: ConversationBooking | null;
}

export interface ConversationBooking {
  reservationId: string;
  listingId: string;
  checkIn: IsoDate;
  checkOut: IsoDate;
  nights: number;
  guests: number;
  status: ReservationStatus;
}

export type ChatKind = "booking" | "host_support" | "guest_support" | "provider_support";
export type ChatFilter = "all" | "unread" | "host" | "guest" | "provider" | "flagged" | "suspended";

export interface ChatAttachment {
  name: string;
  kind: "image" | "file";
  /** Mock attachments have no file behind them. */
  url: string | null;
  size: number;
}

export interface ChatInboxItem extends ConversationSummary {
  /** Last visible message, only for staff allowed to read chats. */
  preview: string | null;
  previewSender: ConversationMessage["sender"] | null;
}

export interface ChatQuery {
  q?: string;
  filter?: ChatFilter;
  withPreview: boolean;
}

/** Why a conversation was flagged: contact details or payment outside Stayverz, abuse, or a report. */
export type ModerationFlag = "contact_info" | "off_platform_payment" | "abusive_language" | "reported";

export interface ConversationMessage {
  id: string;
  /** "provider" only in provider support chats; "system" for notices such as intervention on/off. */
  sender: "host" | "guest" | "support" | "provider" | "system";
  senderName: string;
  body: string;
  at: string;
  /** Hidden by a moderator: the participants no longer see it; staff with chat.private still can. */
  hidden: boolean;
  flags: ModerationFlag[];
  /** Staff-only note: never shown to the participants. */
  internal?: boolean;
  attachments?: ChatAttachment[];
}

export interface ConversationAccess {
  conversation: ConversationSummary;
  messages: ConversationMessage[];
}

// ---------------------------------------------------------------- settings

export interface BookingSettings {
  minNights: number;
  maxNights: number;
  advanceNoticeDays: number;
  checkInTime: string;
  checkOutTime: string;
  instantBookDefault: boolean;
}

export interface CancellationSettings {
  policy: "flexible" | "moderate" | "strict";
  fullRefundHours: number;
  partialRefundRate: number;
}

export interface CouponSettings {
  allowStacking: boolean;
  maxDiscountRate: number;
  defaultPerUserLimit: number;
}

export interface NotificationSettings {
  emailOnBooking: boolean;
  smsOnBooking: boolean;
  payoutAlerts: boolean;
  adminDailyDigest: boolean;
}

export interface BlogSettings {
  postsPerPage: number;
  titleSuffix: string;
  defaultOgImage: string;
  defaultRobotsIndex: boolean;
}

export interface SecuritySettings {
  requireTwoFactor: boolean;
  sessionTimeoutMinutes: number;
  documentLinkMinutes: number;
}

export interface PlatformSettings {
  commission: CommissionSettings;
  booking: BookingSettings;
  cancellation: CancellationSettings;
  coupons: CouponSettings;
  notifications: NotificationSettings;
  blog: BlogSettings;
  security: SecuritySettings;
}

export type SettingsSection = keyof PlatformSettings;

export interface ThemeSettings {
  primary: string;
  accent: string;
}

export interface AdminLanguageRow {
  code: string;
  label: string;
  nativeLabel: string;
  enabled: boolean;
  isDefault: boolean;
  builtIn: boolean;
  coverage: number;
  /** Only en and bn have public SEO pages; never true for others. */
  publicSeo: boolean;
}

// ---------------------------------------------------------------- admin accounts and audit

export interface AdminAccount {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  status: "active" | "invited" | "disabled";
  permissions: AdminPermission[];
  lastActiveAt: string | null;
  createdAt: string;
  /** True once the admin finished setting up an authenticator app. */
  twoFactorEnabled?: boolean;
  /** Role template the account is based on; null = fully custom. */
  templateId?: string | null;
  /** Individual changes on top of the template. `permissions` is always the effective list. */
  overrides?: PermissionOverrides;
}

export interface PermissionOverrides {
  granted: AdminPermission[];
  revoked: AdminPermission[];
}

/** A named, reusable permission set (ADM-14). Super Admin manages them. */
export interface AdminRoleTemplate {
  id: string;
  name: string;
  nameBn: string;
  description: string;
  permissions: AdminPermission[];
  active: boolean;
  /** Shipped with the platform: can be edited and deactivated, not deleted. */
  builtIn: boolean;
  /** The Super Admin template is informational: it can't be assigned to an Admin. */
  superAdmin: boolean;
  updatedAt: string;
}

export interface RoleTemplateInput {
  name: string;
  nameBn: string;
  description: string;
  permissions: AdminPermission[];
}

/** Assigning access to an admin: a template plus overrides, or a custom list. */
export interface AdminAccessInput {
  templateId: string | null;
  /** With a template: the overrides. Without: `granted` is the whole list. */
  overrides: PermissionOverrides;
}

/** Two-step sign-in state of the signed-in admin for this session. */
export interface TwoFactorStatus {
  /** The platform requires it (Settings → Security) or this admin turned it on. */
  required: boolean;
  enrolled: boolean;
  /** This session passed the code check. */
  verified: boolean;
  /** Set after too many wrong codes. */
  lockedUntil: string | null;
  /** Settings → Security requires it for all staff (then it can't be turned off). */
  platformRequires: boolean;
  /** Unused recovery codes left (0 when not enrolled). */
  recoveryCodesLeft: number;
  /** Only in the answer that completes set-up or regenerates codes: shown once, never again. */
  recoveryCodes?: string[];
}

/** A pending authenticator set-up: shown once, confirmed by the first valid code. */
export interface TwoFactorEnrollment {
  secret: string;
  otpauthUri: string;
}

export interface AdminAccountInput {
  name: string;
  email: string;
  permissions: AdminPermission[];
  templateId?: string | null;
}

export type AuditTargetType = "user" | "listing" | "reservation" | "payout" | "refund" | "coupon" | "offer" | "post" | "ticket" | "conversation" | "settings" | "admin" | "language" | "approval" | "claim" | "referral" | "wallet" | "gift_card" | "provider" | "service" | "report" | "access" | "page" | "media" | "promo" | "placement" | "branding";

export interface AuditChange {
  field: string;
  from: string;
  to: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: AuditActor;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  targetLabel: string;
  /** Set when staff acted on a host's behalf; the host still owns the record. */
  onBehalfOf: { id: string; name: string } | null;
  reason: string;
  sensitive: boolean;
  changes: AuditChange[];
  /** Absent for a completed action; "denied" when a permission check refused it, "failed" when a rule blocked it. */
  outcome?: "denied" | "failed";
}

// ---------------------------------------------------------------- bulk actions

/** One record's outcome in a bulk action. Each record is validated on its own; one failure never blocks the rest. */
export interface BulkResult {
  id: string;
  label: string;
  ok: boolean;
  /** Why the record was skipped, as a key under admin.bulk.error. */
  error: BulkError | null;
}

export type BulkError = "not_found" | "already" | "wrong_status" | "no_image" | "no_placement" | "no_photos" | "short_description" | "price_out_of_range" | "no_documents" | "not_host";

// ---------------------------------------------------------------- listing configuration

export interface ConfigOption {
  value: string;
  label: string;
  enabled: boolean;
}

export interface ConfigCounter {
  name: "guests" | "bedrooms" | "beds" | "bathrooms";
  label: string;
  hint: string;
  min: number;
  max: number;
}

export interface ConfigDiscount {
  id: string;
  title: string;
  description: string;
  percent: number;
  minNights: number | null;
  /** On by default in a new listing; the host can still turn it off. */
  enabledByDefault: boolean;
  available: boolean;
}

export interface ConfigLocation {
  district: string;
  areas: string[];
  enabled: boolean;
}

export type CustomFieldType = "text" | "number" | "select" | "boolean";

/** An extra question the host answers in the Host Journey. */
export interface CustomField {
  id: string;
  label: string;
  help: string;
  type: CustomFieldType;
  step: "place" | "amenities" | "photos" | "pricing";
  required: boolean;
  /** Choices for a select field. */
  options: string[];
  enabled: boolean;
}

/**
 * What the Host Journey (Add a place) offers. The backend builds each new
 * draft's options from this, so changes apply to listings started afterwards.
 */
export interface ListingConfig {
  homeTypes: ConfigOption[];
  propertyTypes: ConfigOption[];
  counters: ConfigCounter[];
  amenityGroups: { id: string; title: string; options: ConfigOption[] }[];
  houseRules: ConfigOption[];
  pricing: { minPrice: number; maxPrice: number; discounts: ConfigDiscount[] };
  media: { minPhotos: number; maxPhotos: number; maxFileMb: number; titleMax: number; descriptionMax: number };
  locations: ConfigLocation[];
  customFields: CustomField[];
  updatedAt: string;
  updatedBy: string | null;
}

export type ListingConfigInput = Omit<ListingConfig, "updatedAt" | "updatedBy">;

// ---------------------------------------------------------------- search and activity

export type SearchGroup = "users" | "listings" | "reservations" | "transactions" | "posts" | "tickets";

export interface SearchHit {
  group: SearchGroup;
  id: string;
  title: string;
  subtitle: string;
  status: string;
  href: string;
}

export interface AdminActivity {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  status: AdminAccount["status"];
  lastActiveAt: string | null;
  lastActionAt: string | null;
  actions7d: number;
  actions30d: number;
  sensitive30d: number;
  /** Most frequent action names in the last 30 days. */
  topActions: { action: string; count: number }[];
}

// ---------------------------------------------------------------- property-wise monthly calendar

/** A night's state for one property. "unavailable": the night is past, or the property is not approved and listed. */
export type CalendarDayState = "available" | "booked" | "pending" | "blocked" | "unavailable";

export interface CalendarDay {
  date: IsoDate;
  state: CalendarDayState;
  price: number;
  /** True when staff set a custom nightly price for this date. */
  customPrice: boolean;
}

export interface CalendarStay {
  reservationId: string;
  code: string;
  guestName: string;
  status: ReservationStatus;
  checkIn: IsoDate;
  checkOut: IsoDate;
}

export interface CalendarRow {
  listingId: string;
  title: string;
  cover: string | null;
  hostId: string;
  hostName: string;
  hostPhone: string | null;
  location: string;
  /** Street-level address line (area, city). */
  address: string;
  nightlyPrice: number;
  status: ListingModeration;
  visibility: ListingVisibility;
  days: CalendarDay[];
  /** Reservations that touch the month, for the stay bars. */
  stays: CalendarStay[];
}

export type CalendarFilter = "all" | "booked" | "pending" | "blocked" | "free";
/** Whole month, or a 14 or 7 night window. */
export type CalendarView = "month" | "14" | "7";

export interface CalendarQuery {
  month: IsoMonth;
  /** Property title (or host name, listing id). */
  q?: string;
  address?: string;
  /** Host phone number; digits are compared, so spaces and dashes are ignored. */
  phone?: string;
  city?: string;
  hostId?: string;
  filter?: CalendarFilter;
  /** With `to`, a shorter window (the 7 and 14 day views) that replaces the month's dates. At most 62 nights. */
  from?: IsoDate;
  to?: IsoDate;
  page: number;
  pageSize: number;
}

export interface CalendarGrid {
  month: IsoMonth;
  days: IsoDate[];
  today: IsoDate;
  rows: CalendarRow[];
  total: number;
  page: number;
  pageSize: number;
  cities: string[];
}
