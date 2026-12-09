import type { AdminPermission } from "@/config/admin-permissions";
import type { IsoDate } from "@/lib/dates/iso-date";
import type { SessionUser } from "@/types/auth";
import type {
  AccountStatus,
  ChatAttachment,
  ChatInboxItem,
  ChatQuery,
  CalendarGrid,
  CalendarQuery,
  AdminAccount,
  TwoFactorEnrollment,
  BookingQuote,
  GuestBookingInput,
  GuestBookingRequest,
  PaymentStatus,
  AdminAccessInput,
  AdminRoleTemplate,
  RoleTemplateInput,
  TwoFactorStatus,
  AdminAccountInput,
  AdminLanguageRow,
  AdminListing,
  AdminOverview,
  AdminProfile,
  AdminReservation,
  AdminUser,
  AdminUserDetail,
  AuditEntry,
  BlogAuthor,
  BlogCategory,
  BlogLocale,
  BlogPost,
  BlogPostInput,
  BlogStatus,
  BlogTaxonomy,
  CoHostLink,
  ConversationAccess,
  ConversationMessage,
  ConversationSummary,
  Coupon,
  CouponInput,
  CouponUsage,
  DocumentAccess,
  FinanceOverview,
  FinanceReport,
  ListQuery,
  ListingAvailability,
  ListingInput,
  ListingModeration,
  ListingVisibility,
  MutationContext,
  Offer,
  OfferInput,
  Page,
  Payout,
  PayoutStatus,
  PlatformSettings,
  PublicBlogPost,
  Refund,
  ReservationStatus,
  SettingsSection,
  SupportTicket,
  SupportTicketDetail,
  ThemeSettings,
  TicketMessage,
  TicketPriority,
  TicketStatus,
  Transaction,
  UserInput,
  UserPatch,
  VerificationStatus,
  CommissionSettings,
  AdminActivity,
  BulkResult,
  ConversationStatus,
  ListingConfig,
  ListingConfigInput,
  SearchGroup,
  SearchHit,
} from "@/types/admin";

/*
 * Admin console data access. Two implementations: services/mock/admin.ts
 * (development sample data, in memory) and services/http/admin.ts (the Node.js
 * API, PROPOSED endpoints in docs/ADMIN_API_CONTRACT.md). Every mutation takes
 * a MutationContext: the HTTP adapter sends `reason`; the backend takes the
 * actor from the token and writes the audit log itself.
 */
export interface AdminService {
  me(user: SessionUser): Promise<AdminProfile>;
  overview(): Promise<AdminOverview>;
  users: {
    list(query: ListQuery): Promise<Page<AdminUser>>;
    get(id: string): Promise<AdminUserDetail | null>;
    create(input: UserInput, ctx: MutationContext): Promise<AdminUser>;
    update(id: string, patch: UserPatch, ctx: MutationContext): Promise<AdminUser>;
    setStatus(id: string, status: AccountStatus, ctx: MutationContext): Promise<AdminUser>;
    setVerification(id: string, status: VerificationStatus, ctx: MutationContext): Promise<AdminUser>;
    accessDocuments(id: string, ctx: MutationContext): Promise<DocumentAccess>;
    sendPasswordReset(id: string, ctx: MutationContext): Promise<{ sentTo: string }>;
    /** Grants, changes or (scope null) removes access. listingIds limits it to some of the host's listings; empty means all; omitted keeps the current set. */
    setCoHost(hostId: string, coHostId: string, scope: CoHostLink["scope"] | null, ctx: MutationContext, listingIds?: string[]): Promise<CoHostLink[]>;
    /** Creates a co-host account (invite email) already linked to this host. */
    createCoHost(hostId: string, input: Omit<UserInput, "role">, scope: CoHostLink["scope"], ctx: MutationContext, listingIds?: string[]): Promise<AdminUser>;
    /** Each user is checked on its own; one failure never stops the rest. */
    bulkVerification(ids: string[], status: VerificationStatus, ctx: MutationContext): Promise<BulkResult[]>;
  };
  listings: {
    list(query: ListQuery): Promise<Page<AdminListing>>;
    get(id: string): Promise<AdminListing | null>;
    create(hostId: string, input: ListingInput, ctx: MutationContext): Promise<AdminListing>;
    update(id: string, input: ListingInput, ctx: MutationContext): Promise<AdminListing>;
    setStatus(id: string, status: ListingModeration, ctx: MutationContext): Promise<AdminListing>;
    /** Each listing is validated on its own (photos, description, price, current status). */
    bulkStatus(ids: string[], status: ListingModeration, ctx: MutationContext): Promise<BulkResult[]>;
    /** Sends a pending listing back to the host as a draft with the reason as the requested changes. */
    requestChanges(id: string, ctx: MutationContext): Promise<AdminListing>;
    setVisibility(id: string, visibility: ListingVisibility, ctx: MutationContext): Promise<AdminListing>;
    availability(id: string, from: IsoDate, to: IsoDate): Promise<ListingAvailability>;
    setAvailability(id: string, dates: IsoDate[], blocked: boolean, ctx: MutationContext): Promise<ListingAvailability>;
  };
  /** Property-wise monthly calendar: one row per property, one column per night. */
  calendar: {
    month(query: CalendarQuery): Promise<CalendarGrid>;
    /** Custom nightly price for the dates; `null` goes back to the listing's own prices. Booked nights keep the price they were sold at. */
    setPrices(listingId: string, dates: IsoDate[], price: number | null, ctx: MutationContext): Promise<{ changed: number; skipped: IsoDate[] }>;
  };
  reservations: {
    list(query: ListQuery): Promise<Page<AdminReservation>>;
    get(id: string): Promise<AdminReservation | null>;
    setStatus(id: string, status: ReservationStatus, ctx: MutationContext): Promise<AdminReservation>;
    /** Price and availability for staff booking on a guest's behalf. Never changes anything. */
    quote(request: GuestBookingRequest): Promise<BookingQuote>;
    /** Creates a reservation owned by the guest; staff are stored as `createdBy`. 422 with the problem when it can't be booked. */
    createForGuest(input: GuestBookingInput, ctx: MutationContext): Promise<AdminReservation>;
    /** Records a payment status change for an offline/staff payment (mock: no money moves). */
    setPayment(id: string, status: Extract<PaymentStatus, "paid" | "failed" | "refunded">, ctx: MutationContext): Promise<AdminReservation>;
  };
  finance: {
    overview(): Promise<FinanceOverview>;
    transactions(query: ListQuery): Promise<Page<Transaction>>;
    transaction(id: string): Promise<Transaction | null>;
    payouts(query: ListQuery): Promise<Page<Payout>>;
    setPayoutStatus(id: string, status: PayoutStatus, ctx: MutationContext): Promise<Payout>;
    refunds(query: ListQuery): Promise<Page<Refund>>;
    decideRefund(id: string, decision: "approved" | "rejected", ctx: MutationContext): Promise<Refund>;
    setCommission(settings: CommissionSettings, ctx: MutationContext): Promise<CommissionSettings>;
    /** CSV text of a report with the same filters as its list. */
    exportCsv(report: FinanceReport, query: ListQuery): Promise<string>;
  };
  coupons: {
    list(query: ListQuery): Promise<Page<Coupon>>;
    get(id: string): Promise<Coupon | null>;
    usage(id: string): Promise<CouponUsage[]>;
    save(id: string | null, input: CouponInput, ctx: MutationContext): Promise<Coupon>;
    setActive(id: string, active: boolean, ctx: MutationContext): Promise<Coupon>;
    remove(id: string, ctx: MutationContext): Promise<void>;
    codeAvailable(code: string, excludeId: string | null): Promise<boolean>;
  };
  offers: {
    list(query: ListQuery): Promise<Page<Offer>>;
    get(id: string): Promise<Offer | null>;
    save(id: string | null, input: OfferInput, ctx: MutationContext): Promise<Offer>;
    setEnabled(id: string, enabled: boolean, ctx: MutationContext): Promise<Offer>;
    remove(id: string, ctx: MutationContext): Promise<void>;
  };
  blog: {
    list(query: ListQuery): Promise<Page<BlogPost>>;
    get(id: string): Promise<BlogPost | null>;
    /**
     * Saves the working copy. Never changes the public article (Package 2): only setStatus
     * published/scheduled copies it to the public copy. `baseVersion` → 409 when another save
     * happened first; `autosave` → coalesced revision, no audit entry.
     */
    save(id: string | null, input: BlogPostInput, ctx: MutationContext, options?: { baseVersion?: number; autosave?: boolean }): Promise<BlogPost>;
    /** published/scheduled publish the working copy; unpublished takes it offline; archived = soft delete (blog.delete). */
    setStatus(id: string, status: BlogStatus, publishAt: string | null, ctx: MutationContext): Promise<BlogPost>;
    remove(id: string, ctx: MutationContext): Promise<void>;
    taxonomy(): Promise<BlogTaxonomy>;
    saveCategory(category: BlogCategory, ctx: MutationContext): Promise<BlogCategory>;
    saveAuthor(author: BlogAuthor, ctx: MutationContext): Promise<BlogAuthor>;
    slugAvailable(slug: string, locale: BlogLocale, excludeId: string | null): Promise<boolean>;
  };
  support: {
    tickets(query: ListQuery): Promise<Page<SupportTicket>>;
    ticket(id: string): Promise<SupportTicketDetail | null>;
    reply(id: string, body: string, ctx: MutationContext): Promise<TicketMessage>;
    addNote(id: string, body: string, ctx: MutationContext): Promise<TicketMessage>;
    update(id: string, patch: { status?: TicketStatus; priority?: TicketPriority; assigneeId?: string | null }, ctx: MutationContext): Promise<SupportTicket>;
    conversations(query: ListQuery): Promise<Page<ConversationSummary>>;
    /** Private messages: allowed only with chat.private and always logged with the reason. */
    openConversation(id: string, ctx: MutationContext): Promise<ConversationAccess>;
    replyConversation(id: string, body: string, ctx: MutationContext): Promise<ConversationMessage>;
    /** Flag, clear (active) or archive a conversation. Metadata only; needs no message access. */
    moderateConversation(id: string, status: ConversationStatus, ctx: MutationContext): Promise<ConversationSummary>;
    /** Hide a message from the participants, or show it again. Needs chat.private. */
    moderateMessage(conversationId: string, messageId: string, hidden: boolean, ctx: MutationContext): Promise<ConversationMessage>;
    /** WhatsApp-style inbox, newest first. Previews only when `withPreview` (the caller checked chat.private). */
    inbox(query: ChatQuery): Promise<ChatInboxItem[]>;
    /** Messages after `since` (ISO time) in a conversation the staff member already opened; polling stands in for realtime. */
    conversationUpdates(id: string, since: string): Promise<{ conversation: ConversationSummary; messages: ConversationMessage[] }>;
    markConversationRead(id: string): Promise<void>;
    /** Intervention on: support may write into the conversation. Logged both ways and posted as a system notice. */
    setIntervention(id: string, on: boolean, ctx: MutationContext): Promise<ConversationSummary>;
    /** Sent as "Stayverz Support" (never as the host or guest). 409 unless intervention is on. */
    sendSupportMessage(id: string, body: string, attachments: ChatAttachment[], ctx: MutationContext): Promise<ConversationMessage>;
    /** Private staff note inside the conversation; participants never see it. */
    addConversationNote(id: string, body: string, ctx: MutationContext): Promise<ConversationMessage>;
    /** Suspend or restore the participants' ability to send messages. */
    setMessaging(id: string, suspended: boolean, ctx: MutationContext): Promise<ConversationSummary>;
    /** Close a participant's report: drops the "reported" flag. */
    resolveReport(id: string, ctx: MutationContext): Promise<ConversationSummary>;
    /** Moderation and access history for one conversation (from the audit log). */
    conversationHistory(id: string): Promise<AuditEntry[]>;
  };
  settings: {
    get(): Promise<PlatformSettings>;
    save<S extends SettingsSection>(section: S, values: PlatformSettings[S], ctx: MutationContext): Promise<PlatformSettings>;
    theme(): Promise<ThemeSettings>;
    saveTheme(theme: ThemeSettings, ctx: MutationContext): Promise<ThemeSettings>;
    languages(): Promise<AdminLanguageRow[]>;
    setLanguageEnabled(code: string, enabled: boolean, ctx: MutationContext): Promise<AdminLanguageRow[]>;
    setDefaultLanguage(code: string, ctx: MutationContext): Promise<AdminLanguageRow[]>;
    missingTranslations(code: string): Promise<{ key: string; english: string; current: string }[]>;
    saveTranslation(code: string, key: string, text: string, ctx: MutationContext): Promise<void>;
  };
  listingConfig: {
    get(): Promise<ListingConfig>;
    save(input: ListingConfigInput, ctx: MutationContext): Promise<ListingConfig>;
  };
  /** Search across modules; the backend returns only groups the caller may see. */
  search(q: string, groups: SearchGroup[]): Promise<SearchHit[]>;
  admins: {
    list(): Promise<AdminAccount[]>;
    activity(): Promise<AdminActivity[]>;
    invite(input: AdminAccountInput, ctx: MutationContext): Promise<AdminAccount>;
    setPermissions(id: string, permissions: AdminPermission[], ctx: MutationContext): Promise<AdminAccount>;
    setStatus(id: string, status: AdminAccount["status"], ctx: MutationContext): Promise<AdminAccount>;
    /** Template + overrides (or a custom list); the service stores the effective permissions. */
    setAccess(id: string, access: AdminAccessInput, ctx: MutationContext): Promise<AdminAccount>;
    templates(): Promise<AdminRoleTemplate[]>;
    saveTemplate(id: string | null, input: RoleTemplateInput, ctx: MutationContext): Promise<AdminRoleTemplate>;
    setTemplateActive(id: string, active: boolean, ctx: MutationContext): Promise<AdminRoleTemplate>;
    /** Super Admin: removes an admin's authenticator so they set it up again (lost phone). */
    resetTwoFactor(id: string, ctx: MutationContext): Promise<AdminAccount>;
  };
  /**
   * The signed-in admin's two-step sign-in. `sessionKey` identifies the
   * browser session for the mock; the real API knows the session from the
   * request and ignores it.
   */
  twoFactor: {
    status(user: SessionUser, sessionKey: string): Promise<TwoFactorStatus>;
    /** Starts (or returns the pending) authenticator set-up. */
    enroll(user: SessionUser, sessionKey: string): Promise<TwoFactorEnrollment>;
    /** Checks a code; on success the session is verified (and a pending set-up completed). Wrong code → 422. */
    verify(user: SessionUser, sessionKey: string, code: string): Promise<TwoFactorStatus>;
    /** Authenticator code or recovery code ("ABCD-EFGH", single use) on a fresh session. */
    /** New recovery codes; needs a current authenticator code. Old codes stop working. */
    regenerateRecoveryCodes(user: SessionUser, sessionKey: string, code: string): Promise<TwoFactorStatus>;
    /** Turns 2FA off for yourself; refused while the platform requires it. Needs a current code. */
    disable(user: SessionUser, sessionKey: string, code: string): Promise<TwoFactorStatus>;
  };
  audit: {
    list(query: ListQuery): Promise<Page<AuditEntry>>;
  };
}

/** Public blog data. Implementations must not read cookies, so results can be cached. */
export interface PublicBlogService {
  posts(locale: BlogLocale): Promise<PublicBlogPost[]>;
  post(slug: string, locale: BlogLocale): Promise<PublicBlogPost | null>;
}
