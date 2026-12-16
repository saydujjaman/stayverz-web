# Web Sprint 10 — Message guard rules, blocked senders and log on the Stayverz API

No new live-area switch: these are three more tabs on the Moderation page (`/admin/support/moderation`), which is
live with `conversations: true` (API Sprint 54). Viewing needs `support.view`; changing anything needs
`support.manage` (API: `chat.moderate`). The layout is kept plain on purpose: the redesign will restyle it.

- **Rules** (`?view=rules`): every rule with what it catches, then (not sent / sent with details hidden), on or
  off, how many times it fired in the last 30 days and when last, who changed it last.
  - **Add a rule**: phrases (one per line) or a pattern.
  - **Change**: name, block or hide, on or off, phrases. Built-in rules keep how they detect things; the "moving
    off Stayverz" rule takes extra phrases.
  - **Switch on / off**, **Delete** (custom rules only).
  - **Try a message**: shows what the guard would do (verdict, matched rules, what the other person would see, the
    spam score and reasons). Nothing is sent or saved.
  - **Guard settings**: the current values, each linking to its settings page.
- **Blocked** (`?view=blocked`): members, phones, emails and web visitors blocked from every chat, with the
  member's name, reason, who blocked them and until when. Search by value, reason or member name; filter by kind
  (with counts). **Block** (permanent, or for a number of hours) and **Unblock**.
- **Log** (`?view=log`): everything the guard did, newest first: what happened, the member or web visitor, the
  message excerpt, the rules or spam score, who reviewed it, and a link to the chat. Search by message text, member
  name or visitor; filter by kind (with counts) and action.
- **Muted and warned** now also has **Block** for each member.
