/*
 * File: config/live-areas.ts — which parts of the web app already use the real Stayverz API.
 *
 * Why: the app was built against sample data. It is moved to the Stayverz API one area per sprint. With
 * STAYVERZ_API_MODE=api, an area listed here as true talks to the API; every other area keeps using the
 * sample data (mocks/) and the console shows a "sample data" badge so nobody mistakes it for real figures.
 * With STAYVERZ_API_MODE=mock everything is sample data, as before.
 *
 * Web Sprint 1: sign-in (with two-step), the signed-in person and their permissions, the admin dashboard,
 * and help on every page with guided tours. Web Sprint 2: the Users area. Web Sprint 3: Listings. Web Sprint 4:
 * listing categories and amenities. Web Sprint 5: Reservations (bookings list, a booking's page, cancel, change dates).
 * Web Sprint 6: Finance (overview, every money movement, refunds, host payouts and their approval steps).
 * Web Sprint 7: Settings (every platform setting, its own values per category / host / listing, its history).
 * Web Sprint 8: the support desk (cases from guests and hosts: answer, notes, hand over, status).
 */
export const LIVE_AREAS = {
  /** Sign-in, sign-out, session renewal, the signed-in person (GET /v1/me). */
  auth: true,
  /** The staff member's profile, permissions and two-step sign-in (GET /v1/me, /v1/me/mfa…). */
  adminAccess: true,
  /** The admin dashboard figures and queues (GET /v1/admin/dashboard). */
  adminDashboard: true,
  /** Help on every page and guided tours (GET /v1/help/pages/:key, /v1/help/tours). */
  help: true,
  /**
   * Web Sprint 2: hosts and guests lists, a member's profile and identity check, and the staff actions on them
   * (GET/POST/PATCH /v1/admin/users…, /v1/admin/verifications…). Screens of other areas that pick a person
   * (new booking, gift cards …) keep their sample people until their own area moves.
   */
  users: true,
  /**
   * Web Sprint 3: listings list and review queue, a listing's page, approve / send back / reject / suspend /
   * reinstate, hide or show, and the host's calendar (GET/POST/PUT /v1/admin/listings…). Creating or editing a
   * listing for a host is not on the API yet and is hidden.
   */
  listings: true,
  /**
   * Web Sprint 5: the bookings list (search, status groups, dates), a booking's page with payments, refunds, the
   * host's earning and history, cancelling (for Stayverz, the guest or the host) and changing dates or guests, each
   * with the API's preview of the money first (GET/POST /v1/admin/bookings…). Booking for a guest is not on the API
   * yet and is hidden; a member's page gets its bookings tab back.
   */
  reservations: true,
  /**
   * Web Sprint 6: the finance overview, every money movement (payments, refunds, payouts) and its page, refunds that
   * need a hand (retry, close with a reference) and host payouts with their steps — run, recommend, approve, send
   * back, pay, cancel (GET /v1/admin/finance/…, POST /v1/admin/refunds|payouts/…). The commission rates are shown
   * read-only here; they are changed in Settings once that area moves.
   */
  finance: true,
  /**
   * Web Sprint 7: every platform setting by group with the value in effect, the platform value and who changed it,
   * values for one category / host / listing, and each setting's history (GET/PUT/DELETE /v1/admin/settings…).
   * Languages and translations moved to /admin/settings/languages (web Sprint 11); branding has its own page.
   */
  settings: true,
  /**
   * Web Sprint 8: support cases — the queue (active, mine, unassigned, overdue …) and one case: answer the member in
   * the case's conversation (typed or a saved reply), internal notes, take / hand over, status and priority
   * (GET /v1/admin/support/desk…, POST/PATCH /v1/admin/support/cases/:id…). Conversations, the inbox and
   * moderation keep their sample-data screens until their own sprint.
   */
  support: true,
  /**
   * Web Sprint 9: guest–host conversations (list with names, tabs and guard flags; reading one needs a reason the API
   * keeps in the audit log; staff can write into it when chat.admin_can_post is on), the Stayverz inbox (SMS,
   * WhatsApp, Messenger, email, web chat: answer, close / reopen, take over from the assistant or hand back) and
   * moderation (release or remove held messages, unmute members) (GET/POST /v1/admin/chat-desk/…, /v1/admin/inbox/…,
   * /v1/admin/chat/moderation|restrictions/…). Guard rules and blocked senders keep their own screens.
   */
  conversations: true,
  /**
   * Web Sprint 11: languages and their texts at /admin/settings/languages (progress per language against English,
   * texts by section and state — missing, translated, placeholder problems — with who changed them; add, change,
   * switch on / off, make default, remove a language) (GET /v1/admin/i18n-desk/…, PUT /v1/admin/i18n/:lang …).
   */
  languages: true,
  /**
   * Web Sprint 13: the AI assistants page at /admin/ai — the Stayverz assistant (guests and hosts in the inbox),
   * the staff assistant and the host help assistant: on / off, intents, FAQs, documents to learn from (typed or
   * uploaded, with training state), example conversations to approve, and a test chat
   * (GET/POST /v1/admin/ai-desk/…, /v1/admin/ai[/staff|/help]/intents|faqs|documents, /v1/admin/ai/examples).
   */
  ai: true,
  /**
   * Web Sprint 14: the AI icon on admin text boxes (rewrite in a tone or language, or write from an instruction) and
   * the blog editor's "Write with AI" (POST /v1/assist/rewrite|write, /v1/admin/assist/blog-draft). The icon shows
   * only when Settings → assist.rewrite_admin is on and an AI provider is set up.
   */
  assist: true,
  // not yet: approvals, content, promos, branding, support, settings …
} as const;

export type LiveArea = keyof typeof LIVE_AREAS;
