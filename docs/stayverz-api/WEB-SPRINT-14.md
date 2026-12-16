# Web Sprint 14 — AI on text boxes, and the blog writer

With `assist: true` (`config/live-areas.ts`), the admin console uses the Stayverz API's AI writing (API Sprint 58).

## The AI icon on text boxes

A small **AI** icon sits at the right of the label of every text area in the console: the boxes built with
`TextareaField`, every text area in a `FormDialog`, the support reply box and the chat composer. It opens a dialog:

- **Rewrite**: the box's text in a tone (keep, friendly, formal, shorter) and a language (any active language).
- **Write for me**: from a short instruction ("a polite note that check-in moves to 3 pm"), in a tone, language
  and length; the text already in the box is used too.

The result is a preview staff can edit. **Use this** replaces the box's text; **Add to the end** (write mode, when the
box has text) keeps it. Nothing is sent or saved until the form itself is saved. The icon is hidden on disabled
boxes, with sample data, when Settings → `assist.rewrite_admin` is off, and when no AI provider is set up. Uses count
towards `assist.rewrite_daily_limit` (per person per day).

Each box tells the AI what kind of text it is (`ai` prop): listing descriptions `listing`, coupon descriptions
`promo`, blog excerpts and SEO texts `blog`, notes `setting`, special requests `message`, support replies `support`,
the rest `other`. Single-line boxes (names, codes, slugs) have no icon unless a `FormDialog` field sets `ai`.
`ai={false}` (or `ai: false`) removes it from a box.

## Write with AI (blog editor)

Next to the word count, **Write with AI** takes the title (and optionally who it is for, search keywords and notes)
and drafts the whole post in the article's language:

- sections, short paragraphs, lists, tables and tips
- **diagrams** (steps or bar charts) the server draws and keeps in the media library; they appear as pictures
- **picture placeholders**: an orange box that says which photo to add there and its alt text. Replace it with a
  real picture (Insert → Image) and delete the box, or just delete it

The draft replaces the article text (the dialog warns when there is text). The title, excerpt, SEO title and
description are filled only when empty; suggested tags are added. Nothing is saved until staff save.
Needs `blog.create` (API: `content.manage`).

On a developer PC the API keeps pictures locally and links them over `http://localhost`; the editor accepts those
outside production (`lib/content/schema.ts`). In production pictures come from https storage as before.

## API calls

| Where | Call |
|---|---|
| once per page | `GET /v1/assist/config?portal=admin` |
| Rewrite | `POST /v1/assist/rewrite` |
| Write for me | `POST /v1/assist/write` |
| Write with AI | `POST /v1/admin/assist/blog-draft` |

## Files

- `services/stayverz/assist.ts`: adapter
- `features/admin/assist-actions.ts`: server actions
- `components/admin/ai-assist.tsx`: `AiAssistProvider`, `AiAssistButton`
- `app/[lang]/admin/layout.tsx`: the provider
- `components/ui/field.tsx`: `labelAction`
- `components/admin/form-controls.tsx`, `components/admin/form-dialog.tsx`: the icon on text areas
- `features/admin/components/support.tsx`, `chat-console.tsx`: the icon on reply boxes
- `features/admin/components/blog-ai-writer.tsx`, `blog-editor.tsx`: Write with AI
- `lib/content/ai-draft.ts`: draft → editor document
- `lib/content/schema.ts`: localhost pictures outside production
- listing, coupon, user, role, booking, page and media forms: the kind of text (`ai`)
- `config/live-areas.ts`: `assist`
- `messages/en.json`, `messages/bn.json`: `admin.aiAssist.*`, `admin.blogAi.*`
