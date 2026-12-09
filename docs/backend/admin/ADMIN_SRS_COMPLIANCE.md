# SRS v1.2 compliance: Admin and Super Admin (API view)

Source: Stayverz SRS v1.2 (25 Nov 2026). Frontend evidence per phase stays
in `docs/ADMIN_SRS_COMPLIANCE.md`; this file adds, for each requirement, the
API that serves it, what the backend must own, what is missing, and open
questions. Operation names are the `operationId`s in
[ADMIN_API_SPECIFICATION.md](ADMIN_API_SPECIFICATION.md).

Frontend status: **Done** = built and working on sample data; **Partial**;
**Missing**. Backend status is always "to build" (no backend exists).

## Admin portal (ADM)

| ID | Requirement | Frontend | API (operationId) | Backend responsibility | Missing / OPEN QUESTION |
| --- | --- | --- | --- | --- | --- |
| ADM-01 | Dashboard KPIs by period | Partial | adminOverview, opsOverview, financeOverview | Aggregates from ledger and bookings | Date-range parameters (OPEN QUESTION 13); "new users by period" |
| ADM-02 | Search users, profile, suspend/reinstate, ID review | Done | listUsers, getUser, setUserStatus, setUserVerification, accessUserDocuments, bulkUserVerification, sendPasswordReset | Session revocation on suspend; KYC storage; signed URLs | User's messages and reviews on the profile |
| ADM-03 | Approve, edit, unlist, suspend listings; labels | Partial | listListings, getListing, updateListing, setListingStatus, bulkListingStatus, requestListingChanges, setListingVisibility | Approval checks; host notifications | Appeal queue; featured / high-end / Top Host labels (no DTO field) |
| ADM-04 | Listing types, required fields, pricing options | Partial | getListingConfig, saveListingConfig | Versioned config; apply to new drafts | Scoring fields/weights; Bangla option labels |
| ADM-05 | "Get Stayverz involved" queue | Partial | listTickets, getTicket, replyTicket, addTicketNote, updateTicket, chat endpoints | Case creation from chat; SLA timers | SLA timers, saved replies |
| ADM-06 | View/modify bookings, cancel/rebook, policy overrides | Partial | listReservations, getReservation, setReservationStatus, quoteGuestBooking, createGuestBooking, setReservationPayment, calendar endpoints | Atomic availability; refund calculation | Rebook flow; policy override (OPEN QUESTION 7) |
| ADM-07 | Resolution Centre | Done | listClaims, getClaim, decideClaim, escalateClaim, addClaimNote, closeClaim | Collections, payouts via approvals, deadlines scheduler | Guest evidence upload/response from guest app |
| ADM-08 | Finance: transactions, escrow, payouts, holds, refunds, chargebacks, commission, reconciliation | Partial | financeOverview, listTransactions, getTransaction, listPayouts, setPayoutStatus, listRefunds, decideRefund, setCommission, payout holds, exports | Ledger, gateway, escrow, reconciliation jobs | Escrow and chargeback screens (OPEN QUESTIONS 4, 5); invoices |
| ADM-09 | Platform configuration (thresholds, windows, masking, retention) | Partial | getSettings, saveSettingsSection | Settings engine with history | Deals thresholds, pre-approval expiry, review window, masking, retention not in settings |
| ADM-10 | Assistance/Experience categories, provider verification, approvals | Done | listProviders, setProviderStatus, listServiceCategories, saveServiceCategory, listServices, setServiceStatus, updateService | Provider onboarding, documents | Types within categories; separate commission (AST-11) |
| ADM-11 | AI packages and knowledge | Missing | — | AI service | Out of this phase |
| ADM-12 | Content: blog, metadata, help, templates, legal | Partial | blog endpoints (10) | CMS storage; scheduled publishing; cache revalidation | Help articles, notification templates, legal pages, page metadata editors |
| ADM-13 | Campaigns: coupons, referral rules, offers | Done | coupon and offer endpoints, referral rules | Checkout validation of coupons | Campaign landing pages (DSC-26), budgets |
| ADM-14 | Staff roles, permissions, audit, 2FA | Done | admin account and template endpoints, two-factor endpoints, listAudit | Enforcement on every endpoint; TOTP secrets; audit append-only | IP/user agent display in audit UI |

## Approvals (APR)

| ID | Frontend | API | Backend responsibility | Missing |
| --- | --- | --- | --- | --- |
| APR-01 general engine | Done | listApprovals, getApproval, createApproval, actOnApproval, resubmitApproval, closeApproval | Engine, locks, notifications | New process types |
| APR-02 configurable steps | Done | listApprovalProcesses, saveApprovalProcess | Snapshot steps per request | — |
| APR-03 payouts due daily, ≥ 500, closed with reference | Partial | createApproval, closeApproval | Due-date scheduler, notifications | Scheduler (backend) |
| APR-04 full log, no self-approval | Done | actOnApproval | Separation of duties | — |
| APR-05 role-based steps | Done | actOnApproval | Step role check | — |
| APR-06 pay only primary host | Mock only | payouts | Payout generation | — |

## Referral and loyalty (REF), gift cards (DSC-24/25)

| ID | Frontend | API | Backend responsibility | Missing / OPEN QUESTION |
| --- | --- | --- | --- | --- |
| REF-01 one code per user | Done | listReferralCodes, getReferralCode | Generate on registration | — |
| REF-02 rules per direction | Done | listReferralRules, saveReferralRule | Rule versions | Booking-type eligibility |
| REF-03 default rewards | Done (seed) | — | Seed rules | — |
| REF-04 issue, vest, reverse | Backend | (engine) | Reward lifecycle | Reversal timing (OPEN QUESTION 10) |
| REF-05 fraud signals, review | Partial | reviewReferral | Detection | — |
| REF-06 spend / cash out | Partial | createApproval (referral_cashout) | Wallet ledger, cash-out | Host cash-out request UI (host app) |
| REF-07/08 loyalty | Done | getLoyaltySettings, saveLoyaltySettings | Earning and expiry engine | — |
| REF-09 wallet balances | Partial | listWallets, grantWalletCredit | Wallet ledger | Refund withdrawal flow |
| DSC-24 gift cards | Partial | listGiftCards, issueGiftCard, disableGiftCard | Purchase, redemption | User purchase flow |
| DSC-25 travel credit | Done | grantWalletCredit | — | — |

## Damage fund (DMG)

| ID | Frontend | API | Backend | Missing |
| --- | --- | --- | --- | --- |
| DMG-01 limit = property commission | Done | getClaim (`fundLimit`), decideClaim | Compute limit | Period (OPEN QUESTION 8) |
| DMG-02 above limit → approval | Done | decideClaim → createApproval | — | — |
| DMG-03 recovery from guest | Missing | — | Collections | — |
| DMG-04 deadlines | Partial | listClaims, escalateClaim | Scheduler | Filing window enforcement |

## Reports (RPT, RPT-A, ADX)

| ID | Frontend | API | Backend | Missing |
| --- | --- | --- | --- | --- |
| RPT-01 / ADX-01 date filters, sorting, CSV/Excel, PDF statements | Done (this phase: PDF, Excel, DOCX via export jobs; CSV direct) | exportFinanceCsv, exportReportCsv, createExportJob, getExportJob, downloadExport | Export workers, storage | Location filter on reports |
| RPT-02 figures from ledger | Backend | — | Reports from ledger | — |
| RPT-03 scheduled emails | Missing | — | Scheduler, email | — |
| RPT-A reports | Partial | report CSVs and jobs (12 reports + audit + statement) | Report queries | Aggregated KPIs; RPT-A05, A10, A13–A17 |
| ADX-03 support SLA, saved replies | Partial | ticket endpoints | — | SLA, saved replies, escalation |
| ADX-04 view as user | Missing (deliberate) | — | Impersonation | — |
| ADX-05/07 risk rules, block lists | Missing | — | Risk engine | — |
| ADX-06 remove reviews | Missing | — | Reviews API | — |
| ADX-08 versioned legal pages | Missing | — | CMS | — |
| ADX-09 policies, languages, currencies, flags | Partial | settings, languages | — | Currencies, feature flags |

## Cross-cutting

| ID | Frontend | API | Missing |
| --- | --- | --- | --- |
| SET-04 setting changes audited | Done | all settings saves | — |
| CHT-10/11, MSG-08 chat monitor, intercept, retain originals | Partial | chat endpoints, WebSocket | Unified inbox across channels |
| MSG-03 / CHT-05 masking and retention | Missing | — | Messaging service |
| COH-06 personal data protection | Partial | documents and chat access endpoints | Backend enforcement |
| LST-04 min photos | Partial | setListingStatus | Host journey uses 1 photo (host scope) |
| BKG-04 featured / Top Host labels | Missing | — | DTO fields and endpoints |
| AST-11 separate commission | Missing | — | — |
| DSC-04/05 stacking order, price floor | Partial | settings coupons | Order of application, floor |

## Summary of SRS items still missing (frontend and API)

Appeal queue; featured/high-end/Top Host labels; listing scoring weights;
rebooking and policy override; escrow, chargebacks and invoices; Deals,
pre-approval, review window, masking and retention settings; AI packages;
help articles, notification templates, legal pages, page metadata;
campaign landing pages; DMG-03 recovery; scheduled report emails; risk rules
and block lists; review removal; impersonation (deliberately not built);
currencies and feature flags; SLA timers and saved replies; service types and
separate Assistance/Experience commission.
