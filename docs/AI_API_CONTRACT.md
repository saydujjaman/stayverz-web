# Stayverz AI API contract (proposed)

Status: **proposed; the frontend runs on sample answers.** All AI runs on the Node.js API. The frontend holds no provider keys, makes no model calls, and never sends data to an AI provider directly. Nothing here has been tested against a real backend.

## Features

| Feature | Where | Endpoint | Streaming |
|---|---|---|---|
| Listing description (write, shorter, warmer) | Add a place → Photos and title | `POST /ai/stream` task `listing_description` | Yes (wired) |
| Title suggestions | Add a place → Pick a title | `GET /host/listings/draft/:id/titles?page` | No |
| Content improvement | Same as description with `mode: "shorter" \| "warmer"` | `POST /ai/stream` | Yes |
| Voice to text | Add a place → Speak | `POST /host/listings/draft/:id/transcribe` (audio upload **TBD**) | No |
| Recommendations | Assistant panel, Today | `GET /host/assistant/suggestions` | No |
| Assistant chat | Assistant panel | `POST /host/assistant/messages`; streaming via task `assistant_chat` | Contract ready, panel uses non-streaming today |
| Onboarding Assistant | Add a place | `GET`/`POST /host/onboarding/assistant` | No |
| Host support | – | `POST /ai/stream` task `host_support` | Contract only |

Non-streaming endpoints use the standard envelope (`API_CONTRACT.md`) and are listed there.

## POST /api/v1/ai/stream

- Auth: bearer token, role `host`. 401 / 403 otherwise.
- Request (`types/ai/index.ts`, `AiStreamRequest`):

```ts
type AiStreamRequest =
  | { task: "listing_description"; draftId: string; mode: "write" | "shorter" | "warmer"; attempt: number }
  | { task: "assistant_chat"; context: "dashboard" | "start" | OnboardingStep; message: string } // 1–2000 chars
  | { task: "host_support"; message: string };                                                   // 1–2000 chars
```

- The backend loads everything else it needs (the draft, listing, host) itself; the frontend does not send listing data in the prompt.
- Success: `200`, `Content-Type: text/event-stream`, no buffering. Each event is one line `data: <JSON>` followed by a blank line:

```
data: {"type":"token","text":"Wake up "}

data: {"type":"token","text":"to the sea…"}

data: {"type":"done"}
```

```ts
type AiStreamEvent =
  | { type: "token"; text: string }   // append to the answer
  | { type: "done" }                  // answer complete
  | { type: "error"; code: string; message: string }; // stop; message is shown to the host
```

- Errors before streaming starts use normal HTTP status and the error envelope: 401, 403, 404 (draft not found), 422 (invalid request), 429 (rate limited; include `Retry-After`), 500/503.
- Errors after streaming started: send an `error` event, then close.
- Cancellation: the client aborts the request (AbortController); the backend should stop generation when the connection closes.
- Timeouts: the frontend gives up after 20 s with no response headers and 60 s in total.

### How the frontend calls it

The browser cannot send the session token itself (it is in an HttpOnly cookie), so it posts to the Next.js route `/ai/stream`. That route checks the session and the request (`lib/ai/request.ts`), then forwards the stream from the Node.js API unchanged (`lib/api/ai.ts` → `services/http/ai.ts` → `apiStream`). `hooks/use-ai.ts` reads the events (`lib/ai/sse.ts`), shows text as it arrives, supports `cancel()`, and maps 401/403/422/429/timeouts to messages.

In sample mode the same route streams canned text from `services/mock/ai.ts` word by word, with no artificial delay.

## Safety and limits (backend)

- Rate limits per host and per task (**TBD** numbers; respond 429).
- Content moderation of inputs and outputs; never include other hosts' or guests' private data.
- Generated text is a suggestion: the host must accept it before it is saved (the frontend never auto-saves AI text). Guest messages drafted by AI are never sent without the host (handoff rule 06.1).
- Bangla and English input; answer in the input language (**TBD**: forced language per host setting).
- Log prompts and outputs only as allowed by the privacy policy (**TBD**).

## Open decisions (TBD)

Model/provider choice, quotas, audio upload format for transcription, streaming for the Assistant panel, moderation policy, data retention.
