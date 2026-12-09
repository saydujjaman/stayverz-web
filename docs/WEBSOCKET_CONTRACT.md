# Stayverz realtime (WebSocket) contract (proposed)

Status: **proposed; not tested against a real gateway.** The frontend client is implemented (`lib/realtime/`), but nothing here works until the backend provides the ticket endpoint and the gateway. In sample mode (`STAYVERZ_API_MODE=mock`) no socket is opened and the UI does not show anything as live.

REST stays the source of truth: history, the inbox and notification lists load over REST (`GET /host/messages`, `GET /host/notifications`). The socket only adds what happens after the page loaded. Sending a message stays `POST /host/messages/:threadId`.

## Connecting

1. The browser asks the Next.js server for a ticket (server action); Next.js calls `POST /api/v1/realtime/ticket` with the session's bearer token.
2. Response `data`: `{ url: "wss://…", ticket: "<opaque, single use>", expiresAt: "<ISO 8601>" }`. Proposed lifetime: 60 seconds. Bound to the user and role.
3. The browser opens `new WebSocket(url + "?ticket=<ticket>")`. The gateway validates and consumes the ticket, then keeps the connection tied to that user.

Why a ticket: the session token lives in an HttpOnly cookie on the frontend domain and is never exposed to browser JavaScript, so the browser cannot send it to the gateway. **TBD:** if the gateway shares a parent domain with the frontend, cookie auth on the upgrade request is an alternative (then CSRF/Origin checks are required).

Every reconnect requests a new ticket.

### Close codes

| Code | Meaning | Client behaviour |
|---|---|---|
| 1000 | Normal close | None (client closed). |
| 4401 | Ticket missing, expired, used or invalid | Fetch a new ticket and retry; after 3 in a row, stop (`unavailable`). |
| 4403 | Role not allowed | Same as 4401 (**TBD** if a distinct handling is wanted). |
| 1001 / 1006 / 1011 / 1012 | Going away, network drop, server error, restart | Reconnect with backoff. |

### Client behaviour (implemented)

- One connection per browser tab (`lib/realtime/socket-manager.ts`), shared by features and reference-counted. It opens only while a realtime feature is mounted: the Messages screen, and the notifications menu while it is open. It closes when the last one unmounts. Other pages never connect.
- Reconnect: exponential backoff from 1 s up to 30 s with 30% jitter. While the browser is offline it waits for the `online` event, then reconnects at once.
- No ticket (sample mode, or the ticket call fails with no backend) → state `unavailable`, no retries.
- States: `idle`, `connecting`, `open`, `reconnecting`, `offline`, `closed`, `unavailable`.
- Heartbeat: relies on WebSocket protocol ping/pong from the server. **TBD:** application-level ping if a proxy needs it (proposed: server sends ping every 25 s).

## Frames

Every frame is a UTF-8 JSON text frame: `{ "event": "<name>", "data": { … } }`. Unknown events and payloads that do not match are ignored by the client (validated in `lib/realtime/socket-events.ts`).

### Server → client

| Event | `data` | Notes |
|---|---|---|
| `message:new` | `{ threadId, message: ChatMessage }` | `ChatMessage = { id, from: "guest" \| "host" \| "assistant-draft", text }`. Also sent for the host's own messages from other devices; the client de-duplicates by `id`. |
| `message:read` | `{ threadId, messageId, readAt }` | The guest read up to `messageId`. |
| `typing:start` | `{ threadId, from: "guest" \| "host" }` | Clients should receive `typing:stop` within 10 s. |
| `typing:stop` | `{ threadId, from }` | |
| `notification:new` | `{ notification: HostNotification }` | `HostNotification = { id, kind, title, body, date: "YYYY-MM-DD", read, href }`. |
| `moderation:flagged` | `{ conversationId, flags: ModerationFlag[] }` | **Staff tickets only** (Admin console). No message text. |
| `conversation:updated` | `{ conversationId, status, lastMessageAt }` | **Staff tickets only.** Sent when a conversation's status or last message changes. |

### Client → server

| Event | `data` | Notes |
|---|---|---|
| `thread:join` | `{ threadId }` | Sent when a conversation is open; the server may scope typing events to joined threads. |
| `thread:leave` | `{ threadId }` | |
| `typing:start` / `typing:stop` | `{ threadId }` | Reserved; the current UI does not send typing yet. |
| `message:read` | `{ threadId, messageId }` | Reserved. |

The server must check that the user may see each thread and notification it sends. Payloads use the same DTOs as REST.

## Code

`lib/realtime/socket-types.ts` (types) · `socket-events.ts` (validation, encoding) · `socket-client.ts` (connection, backoff) · `socket-manager.ts` (singleton) · `hooks/use-socket.ts`, `hooks/use-messages.ts`, `hooks/use-notifications.ts` · `features/realtime/actions.ts` (ticket).

## Open decisions (TBD)

Gateway URL and hosting, ticket lifetime, cookie vs ticket auth, application heartbeat, delivery guarantees after reconnect (proposed: client re-fetches REST on reconnect; server does not replay), co-host scoping, typing and read-receipt UI.
