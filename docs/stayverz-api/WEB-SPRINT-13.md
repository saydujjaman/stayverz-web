# Web Sprint 13 — AI assistants on the Stayverz API

With AI live (`config/live-areas.ts`, `ai: true`), the new **AI assistants** page (`/admin/ai`, menu *Support → AI
assistants*) sets up Stayverz's three assistants on the Stayverz API (API Sprint 57). Needs the new console
permission `ai.manage` (API: `ai.manage`). The layout is plain on purpose; the redesign will restyle it.

| Assistant | Answers | Turned on by |
|---|---|---|
| Stayverz assistant | guests and hosts in the Stayverz inbox (web chat, SMS, WhatsApp, Messenger, email) | `ai.enabled` + `ai.inbox_reply_enabled` |
| Staff assistant | support staff (finding answers, drafting replies) | `ai.enabled` + `ai.staff_assistant_enabled` |
| Host help assistant | hosts, from the help centre | `ai.enabled` + `ai.help_assistant_enabled` |

- **Overview** (`/admin/ai`): each assistant is shown as on or off, with how many intents and FAQs are on, how many
  documents it has and how far they are trained, and how many examples are waiting. A warning appears when no AI
  provider key is set up: intents and FAQs still answer, but free-text answers need a provider.
- **One assistant** (`/admin/ai?assistant=stayverz|staff|help&tab=…`):
  - *Overview*: the two switches (each links to its setting), the providers in order, use over the last 30 days
    (calls, failures, tokens), and how documents are searched (pgvector or in the app) with the vector store's advice.
  - *Intents*: the questions it recognises from example phrases (one per line), with an English answer, an optional
    Bangla answer, and either *Reply* or *Hand over to a person*. Add, change, switch on or off, delete.
  - *FAQs*: questions and answers. Add, change, delete.
  - *Documents*: what it learns from. Staff can type or paste text, or upload up to 5 files of 10 MB each (txt, md,
    csv, html, plus pdf and docx when the server can read them). Each document shows its training progress (parts
    trained) and any error. Documents from the help centre change with their article.
  - *Examples* (Stayverz assistant only): example conversations it copies the style of. Approve or reject
    suggested ones, add your own, remove.
  - *Try it*: a test chat. Each answer shows where it came from (intent, FAQ, example, AI, or handed over).
    Nothing is sent to anyone.
- Every change goes through the API, which checks `ai.manage` again and writes the audit log.

## API calls

| Screen | Call |
|---|---|
| Overview | `GET /v1/admin/ai-desk` |
| One assistant | `GET /v1/admin/ai-desk/:assistant` |
| Intents | `GET/POST {prefix}/intents`, `PATCH/DELETE {prefix}/intents/:id` |
| FAQs | `GET/POST {prefix}/faqs`, `PATCH/DELETE {prefix}/faqs/:id` |
| Documents | `GET /v1/admin/ai-desk/:assistant/documents`, `POST {prefix}/documents`, `POST /v1/admin/ai-desk/:assistant/documents/upload`, `DELETE {prefix}/documents/:id` |
| Examples | `GET/POST /v1/admin/ai/examples`, `POST …/:id/approve|reject`, `DELETE …/:id` |
| Try it | `POST /v1/admin/ai-desk/:assistant/try` |

`{prefix}` is `/v1/admin/ai` (Stayverz), `/v1/admin/ai/staff` or `/v1/admin/ai/help`.

## Files

- `services/stayverz/ai.ts`: adapter
- `features/admin/ai-live-actions.ts`: server actions
- `features/admin/components/live-ai.tsx`, `ai-try-chat.tsx`, `ai-upload.tsx`
- `app/[lang]/admin/ai/page.tsx`
- `config/admin-permissions.ts`, `config/permission-map.ts`: `ai.manage`
- `config/admin-navigation.ts`: menu item
- `config/live-areas.ts`: `ai`
- `lib/api/admin.ts`: `liveAi`
- `messages/en.json`, `messages/bn.json`: `admin.aiDesk.*`, `admin.nav.aiAssistants`, `admin.permission.ai.manage`

Staff roles that should set up the assistants need `ai.manage` added in *Admins → Roles*.
