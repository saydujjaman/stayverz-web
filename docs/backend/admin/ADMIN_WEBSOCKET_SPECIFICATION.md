# Realtime (WebSocket) specification for the Admin console

Status: frontend client implemented (`lib/realtime/*`, `hooks/use-admin-socket.ts`,
`features/admin/realtime.ts`), gateway PROPOSED. This document covers the
staff side; `docs/WEBSOCKET_CONTRACT.md` covers the host side and shares the
connection rules. REST stays the source of truth: lists and history always
load over REST, the socket only adds what happens afterwards.

## 1. Connecting

1. The console asks the Next.js server for a ticket (`getAdminRealtimeTicketAction`, staff only). Next.js calls `POST /api/v1/realtime/ticket` with the staff session token.
2. Response `data`: `{ url: "wss://rt.styverze.com/ws", ticket: "<opaque>", expiresAt }`. Ticket: single use, 60 s, bound to user id, role and the session (a revoked session's tickets stop working).
3. Browser: `new WebSocket(url + "?ticket=" + ticket)`. The gateway validates and consumes the ticket and checks the session is still valid and 2FA-verified (staff).
4. Every reconnect asks for a new ticket. In mock mode no ticket exists, the socket never opens, and the console shows the conversation is not live (it polls `GET …/messages?since=` instead).

Why a ticket: the session token is in an HttpOnly cookie on the frontend
domain and never reaches browser JavaScript.

## 2. Frames

UTF-8 JSON text frames: `{ "event": "<name>", "data": { … } }`. Unknown
events are ignored by the client. Payload shapes are the REST DTOs.

### Server → staff client

| Event | `data` | When | Rules |
| --- | --- | --- | --- |
| `conversation:updated` | `{ conversationId, status, lastMessageAt }` | A conversation's status, flags, intervention, messaging suspension or last message changes | Sent to every connected staff member with support.view. No message text. |
| `moderation:flagged` | `{ conversationId, flags: ModerationFlag[] }` | The policy check flags a message | Staff with support.view. No message text. |
| `message:new` (proposed for staff) | `{ conversationId, message: ConversationMessage }` | A message is posted in a conversation the staff member has **opened** (access endpoint, chat.private) | Only after `conversation:join`; never for conversations not opened with a logged reason. Internal notes go only to staff. |
| `conversation:unread` (proposed) | `{ conversationId, unread }` | Unread count for this staff member changes | Drives the inbox badges |

The console currently handles `conversation:updated` and
`moderation:flagged` (it refetches the inbox or the open conversation over
REST when they arrive). `message:new` and `conversation:unread` for staff are
proposed so the open conversation can stop polling; until the gateway sends
them the console keeps polling every few seconds.

### Staff client → server (proposed)

| Event | `data` | Rules |
| --- | --- | --- |
| `conversation:join` | `{ conversationId }` | Allowed only if the staff member holds chat.private and opened the conversation through `POST …/access` in this session (the gateway checks the access record). Otherwise an `error` frame `{ code: "forbidden" }`. |
| `conversation:leave` | `{ conversationId }` | |

Participants (host, guest, provider) must never receive internal notes,
moderation events or staff-only fields. Messages sent as Stayverz Support
reach participants with sender `support` and the display name "Stayverz
Support".

## 3. Close codes and reconnection

| Code | Meaning | Client behaviour |
| --- | --- | --- |
| 1000 | Normal close | None |
| 4401 | Ticket missing, expired, used or invalid; session revoked | New ticket and retry; after 3 in a row stop (`unavailable`) |
| 4403 | Role not allowed, or 2FA not verified | Same as 4401 |
| 1001, 1006, 1011, 1012 | Going away, drop, server error, restart | Reconnect with backoff |

Backoff: 1 s doubling to 30 s with 30% jitter; while offline wait for the
`online` event. After a reconnect the console refetches over REST; the
gateway does not replay missed events. Heartbeat: protocol ping every 25 s
(proposed); close idle connections after 60 s without pong.

## 4. Errors

Server error frame: `{ "event": "error", "data": { "code": "forbidden" | "bad_request" | "rate_limited", "message": "…" } }`.
The connection stays open for recoverable errors. More than 20 client frames
per second → `rate_limited`, then close 1008.

## 5. Security

- TLS only (`wss://`). Origin check against the console's origin.
- Per-event authorisation on every send (the staff member's current permissions, not those at connect time; drop the connection when permissions change or the session is revoked).
- No message bodies in moderation or update events.
- Log connection, join (with the conversation id) and refusals; joins to private conversations are tied to the logged access record.

## 6. Scaling notes

Run the gateway separately from the REST API; publish events from the API
through a broker (Redis pub/sub, NATS) on channels `staff` and
`conversation:{id}`. Keep tickets in Redis with a 60 s TTL.

## 7. OPEN QUESTIONS

Gateway URL and hosting; ticket lifetime; whether staff should get
`message:new` (recommended); typing indicators for staff (not in the UI);
delivery guarantees beyond "refetch on reconnect".
