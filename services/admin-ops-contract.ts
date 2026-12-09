import type { AdminReport, ApprovalAction, ApprovalInput, ApprovalProcess, ApprovalRequest, Claim, ClaimDecisionInput, ClaimDetail, GiftCard, LoyaltySettings, OpsOverview, PaymentRecord, PayoutHold, Provider, ProviderStatus, Referral, ReferralAnalytics, ReferralCode, ReferralRule, ReferralSignals, ServiceCategory, ServiceItem, ServiceStatus, Wallet, WalletEntryKind } from "@/types/admin-ops";
import type { IsoDate } from "@/lib/dates/iso-date";
import type { ExportDownload, ExportJob, ExportRequest } from "@/types/admin-exports";
import type { AuditActor, ListQuery, MutationContext, Page } from "@/types/admin";

/*
 * Admin operations (SRS v1.2 APR, ADM-07/08/10, DMG, REF, RPT-A). Two
 * implementations: services/mock/admin-ops.ts (development data, persisted to
 * .mock-data) and services/http/admin-ops.ts (PROPOSED endpoints in
 * docs/ADMIN_API_CONTRACT.md). The mock enforces separation of duties, step
 * roles and duplicate-action checks the way the backend must.
 */
export interface AdminOpsService {
  overview(actor: AuditActor): Promise<OpsOverview>;
  approvals: {
    list(query: ListQuery): Promise<Page<ApprovalRequest>>;
    get(id: string): Promise<ApprovalRequest | null>;
    create(input: ApprovalInput, ctx: MutationContext): Promise<ApprovalRequest>;
    /** Throws `forbidden` when the actor initiated the request or the step needs another role; `conflict` when already acted. */
    act(id: string, action: ApprovalAction, ctx: MutationContext): Promise<ApprovalRequest>;
    resubmit(id: string, amount: number, ctx: MutationContext): Promise<ApprovalRequest>;
    /** Records how an approved request was paid (bank or mobile wallet reference). Does not move money. */
    close(id: string, payment: Omit<PaymentRecord, "recordedAt" | "recordedBy">, ctx: MutationContext): Promise<ApprovalRequest>;
    processes(): Promise<ApprovalProcess[]>;
    saveProcess(process: Omit<ApprovalProcess, "updatedAt" | "updatedBy">, ctx: MutationContext): Promise<ApprovalProcess>;
  };
  payoutHolds: {
    list(): Promise<PayoutHold[]>;
    set(hostId: string, held: boolean, ctx: MutationContext): Promise<PayoutHold[]>;
  };
  claims: {
    list(query: ListQuery): Promise<Page<Claim>>;
    get(id: string): Promise<ClaimDetail | null>;
    decide(id: string, input: ClaimDecisionInput, ctx: MutationContext): Promise<ClaimDetail>;
    escalate(id: string, ctx: MutationContext): Promise<ClaimDetail>;
    addNote(id: string, body: string, ctx: MutationContext): Promise<ClaimDetail>;
    close(id: string, ctx: MutationContext): Promise<ClaimDetail>;
  };
  referrals: {
    list(query: ListQuery): Promise<Page<Referral>>;
    rules(): Promise<ReferralRule[]>;
    saveRule(rule: Omit<ReferralRule, "updatedAt" | "updatedBy">, ctx: MutationContext): Promise<ReferralRule>;
    review(id: string, outcome: "cleared" | "void", ctx: MutationContext): Promise<Referral>;
    /** Every user's stable code and link (generated on first read). */
    codes(query: ListQuery): Promise<Page<ReferralCode>>;
    codeFor(userId: string): Promise<ReferralCode & { referredBy: Referral | null }>;
    /** Registration-time attribution: permanent, once per user, never self-referral. 422 with the reason when refused. */
    attribute(refereeId: string, code: string, signals: ReferralSignals, ctx: MutationContext): Promise<Referral>;
    /** Approve (credits now), reject, or withdraw a credited reward. Reason required. */
    decide(id: string, status: "approved" | "rejected" | "withdrawn", ctx: MutationContext): Promise<Referral>;
    /** Manual wallet adjustment tied to a referral (positive or negative). Reason required. */
    adjust(id: string, amount: number, ctx: MutationContext): Promise<Referral>;
    analytics(): Promise<ReferralAnalytics>;
    wallets(query: ListQuery): Promise<Page<Wallet>>;
    grantCredit(userId: string, kind: Extract<WalletEntryKind, "travel_credit" | "loyalty">, amount: number, expiresAt: IsoDate | null, ctx: MutationContext): Promise<Wallet>;
    loyalty(): Promise<LoyaltySettings>;
    saveLoyalty(settings: LoyaltySettings, ctx: MutationContext): Promise<LoyaltySettings>;
    giftCards(query: ListQuery): Promise<Page<GiftCard>>;
    issueGiftCard(input: { amount: number; expiresAt: IsoDate; issuedToId: string | null }, ctx: MutationContext): Promise<GiftCard>;
    disableGiftCard(id: string, ctx: MutationContext): Promise<GiftCard>;
  };
  providers: {
    list(query: ListQuery): Promise<Page<Provider>>;
    setStatus(id: string, status: ProviderStatus, ctx: MutationContext): Promise<Provider>;
    categories(): Promise<ServiceCategory[]>;
    saveCategory(category: ServiceCategory, ctx: MutationContext): Promise<ServiceCategory>;
    services(query: ListQuery): Promise<Page<ServiceItem>>;
    setServiceStatus(id: string, status: ServiceStatus, ctx: MutationContext): Promise<ServiceItem>;
    updateService(id: string, patch: { price: number; days: number[] }, ctx: MutationContext): Promise<ServiceItem>;
  };
  reports: {
    /** CSV text (UTF-8) for the period; the backend streams the same columns. */
    exportCsv(report: AdminReport, from: IsoDate | undefined, to: IsoDate | undefined, ctx: MutationContext): Promise<string>;
  };
  /**
   * Backend-generated files (PDF, Excel, DOCX, large CSV) as asynchronous jobs.
   * The mock refuses with `not_configured`: there is no file generator in
   * development and the console never pretends there is.
   */
  exports: {
    create(request: ExportRequest, ctx: MutationContext): Promise<ExportJob>;
    get(id: string): Promise<ExportJob | null>;
    /** Signed URL for a ready job. 409 while not ready, 410 once expired. Each call is audited. */
    download(id: string, ctx: MutationContext): Promise<ExportDownload>;
  };
  /** Records an access attempt the permission check refused (TC-ADM-06). The backend logs its own refusals. */
  recordDenied(actor: AuditActor, permission: string, where: string): Promise<void>;
}
