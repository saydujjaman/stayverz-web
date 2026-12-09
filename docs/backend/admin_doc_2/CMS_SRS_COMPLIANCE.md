# CMS requirement compliance

Status per requirement of the CMS brief. **Done (mock)** = implemented in the frontend and working on mock data; the backend part is specified in this package but not built. **Backend** = needs the Node.js API. Nothing here has been tested against a real backend.

| # | Requirement | Status | Where |
|---|---|---|---|
| E1 | Tiptap editor, compatible with Next 16 / React 19 / TS strict / Tailwind 4 | Done | `components/editor/` (Tiptap 3.x, MIT) |
| E2 | One reusable editor, presets per feature | Done | `preset="article"` / `"page"` |
| E3 | H1–H6, paragraph, bold, italic, underline, strike | Done | toolbar, shortcuts |
| E4 | Text and highlight colours, font size, alignment | Done | toolbar popovers |
| E5 | Lists, blockquote, callout, divider, links, tables, code blocks | Done | toolbar, slash menu |
| E6 | Undo/redo, shortcuts, slash menu, floating toolbar, drag-and-drop blocks | Done | `slash-command.tsx`, BubbleMenu, `block-handle.tsx` |
| E7 | Toolbar states and tooltips | Done | `aria-pressed`, `title` |
| M1 | Backend-powered upload with progress and failure handling | Done (mock) / Backend | `upload.ts`, `app/cms/media/route.ts` |
| M2 | Insert between paragraphs, resize, align, caption, alt, replace, delete | Done | `node-views.tsx` |
| M3 | Galleries, layouts, reordering | Done | gallery node |
| M4 | Featured/hero image, YouTube | Done | blog editor, youtube node |
| M5 | No base64 in content; ids and URLs | Done | validator rejects `data:` |
| M6 | No simulated uploads in API mode | Done | route forwards only; mock file route 404s in API mode |
| B1 | List, search, filter, create, edit | Done | `/admin/blog` |
| B2 | Draft and published states, featured, category/tags/author, scheduling | Done (mock) | |
| B3 | Preview, revisions, restore | Done (mock) | `/admin/blog/{id}/preview`, RevisionPanel |
| B4 | Layout blocks incl. hero, side-by-side, gallery, quote, info box, YouTube, table, code, TOC | Done | article preset |
| B5 | Renderer supports every block; nothing silently disappears | Done | `rich-content.tsx`; validator rejects unknown nodes |
| B6 | SEO title, description, slug, canonical, OG, social, structured data | Done | existing SEO panel + OG picker |
| P1 | "Website Content" nav module separate from blog | Done | `/admin/content` |
| P2 | About, Contact, Terms, Privacy, Cancellation/Refund | Done (mock) | seeded system pages |
| P3 | Help/FAQ only if no module exists | Not added | Q6 in CMS_OPEN_QUESTIONS.md |
| P4 | Custom pages | Done (mock) | `/admin/content/new` |
| P5 | Title, slug, summary, EN/BN content, SEO, OG image | Done | page editor |
| P6 | Draft, preview, publish, unpublish | Done (mock) | |
| P7 | Search and filter by language and status; last updated and editor | Done | page list |
| P8 | Legal page protection: no delete, versions kept, editor/publisher recorded, explicit publish with reason, audit | Done (mock) / Backend | |
| L1 | Opening the editor never overwrites published content | Done | separate copies; no save until a change |
| L2 | Draft saves never change public content | Done | verified in browser test |
| L3 | Preview only for authorised users | Done | admin routes, `noindex` |
| L4 | Previous published versions kept, revisions with editor/date/changes, restore with permission | Done (mock) | |
| L5 | Publish/unpublish audit events | Done (mock) | |
| L6 | Navigation-away protection, save status, API failure handling | Done | `use-autosave.ts`, SaveStatus |
| L7 | Debounced autosave with race protection | Done | single in-flight save, `baseVersion` |
| C1 | Versioned JSON schema stored with content, migration path | Done | `schemaVersion`, `migrateDocument` |
| C2 | Sanitise/validate nodes, marks, attributes, embed URLs | Done (frontend) / Backend | `validateDocument` |
| C3 | Server Component renderer, editor lazy-loaded | Done | |
| S1 | Only published content public, 404 otherwise | Done | proxy existence check + route |
| S2 | EN/BN, metadata, canonical, sitemap, hreflang | Done | |
| S3 | Admin languages never create SEO routes | Done | `SEO_LOCALES` only |
| S4 | Revalidation on publish | Done (console) / Backend for timer changes | Q1 |
| R1 | 15 permissions (12 new + 3 existing reused) | Done | CMS_AUTH_AND_RBAC.md |
| R2 | Enforced in UI and on the server | Done (server actions) / Backend | |
| D1 | Package 2 docs, Package 1 untouched | Done | this folder |
| T1 | tsc, lint, build, i18n:check | Pass | see final report |
