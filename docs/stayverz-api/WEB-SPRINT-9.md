# Web Sprint 9 — Conversations, inbox and moderation on the Stayverz API

`config/live-areas.ts` now lists `conversations: true` (API Sprint 53). Pages need `support.view`. Reading a
guest–host chat needs `chat.private`, which now also comes from the API permission `chat.monitor`
(`config/permission-map.ts`). Acting in the inbox or on held messages needs `support.manage` (API: `inbox.reply`
for the inbox, `chat.moderate` for moderation).

- **Conversations** (`/admin/support/conversations`): every guest–host chat with guest ↔ host, listing, booking
  and status, message count, held messages and the message guard's flags (contact details, spam, too fast, mute).
  - Tabs: All, Bookings, Inquiries, Flagged, each with a count.
  - Search: booking code, guest, host or listing title.
  - No message text is shown in the list.
- **One chat** (`/admin/support/conversations/:id`): locked until the staff member writes why they are opening
  it (5–300 characters). The API keeps the reason in the audit log with their name and the time.
  - Then it shows the messages: guest on the left, host on the right, Stayverz and system notes in the middle.
  - Messages that were unsent, held, removed or had contact details hidden are marked as such.
  - Also shown: the people in the chat, the booking and listing, and the message guard's log for this chat.
  - **Write into the chat as Stayverz**: only when the setting `chat.admin_can_post` is on.
- **Inbox** (`/admin/support/chat`): threads from SMS, WhatsApp, Messenger, email, the web chat and the help centre.
  - Tabs: Open, Waiting (open, with the last message from the visitor), Closed and All.
  - Filters: channel (with a count each) and search by name, phone, email or address. Each thread shows the member
    it was matched to, if any.
  - Clicking a thread shows its messages above the list, with these actions:
    - **Answer**: sent on the thread's own channel.
    - **Take over**: the assistant stops answering.
    - **Hand back** to the assistant.
    - **Close** or **Reopen**.
- **Moderation** (`/admin/support/moderation`):
  - **Held messages**: the message, why it was held, who sent it (with strikes and mute) or the outside visitor,
    and where it was written (booking or listing, or the inbox channel).
    - **Release**: it was fine, so it is delivered now.
    - **Remove**: spam, so nobody sees it and the sender gets a strike.
  - **Muted and warned**: members with email and phone, strikes, how long they are muted and their latest guard
    events. **Unmute**: their strikes go back to 0.
- Guard rules and blocked senders keep their sample-data screens for now.
