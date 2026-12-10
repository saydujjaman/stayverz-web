# Web Sprint 8 — Support desk on the Stayverz API

`config/live-areas.ts` now lists `support: true` (API Sprint 52). Needs `support.view`; acting needs
`support.manage` (API: inbox.reply).

- **Queue** (`/admin/support`): tabs Active, Mine, Nobody's, Overdue, Resolved, Closed with counts; search by case
  code, subject, member name or email, or booking code; filter by priority and category. Urgent cases first, then
  the nearest answer deadline; overdue ones in red.
- **One case** (`/admin/support/:id`): what the member wrote, the conversation the answer goes into (member, staff,
  assistant and system messages), internal notes with who wrote them, the member's contacts, the booking.
  - **Answer**: typed, or a saved reply in English or Bangla with your text after it. The first answer stops the
    first-answer clock and moves an open case to pending.
  - **Add note** (staff only), **Take it**, **Hand over** (or nobody), **Status** and priority (pending, resolved,
    closed — closed is final).
- Conversations, the inbox and message moderation keep their sample-data screens until their own sprint.
