# CMS content schema

Articles and pages store **structured Tiptap (ProseMirror) JSON**, never HTML. One schema, two presets.

## Envelope

```json
{ "schemaVersion": 1, "doc": { "type": "doc", "content": [ … ] } }
```

- `schemaVersion` is stored with every document (`CONTENT_SCHEMA_VERSION` in `lib/content/schema.ts`).
- A bare `{type:"doc"}` without envelope is treated as version 0 and migrated to version 1 by wrapping it.
- Legacy articles with Markdown `content` and `document = null` keep rendering from Markdown; the editor converts Markdown to a document on open, and nothing changes until the editor saves.

## Nodes

| Node | Attributes (default) | Children | Presets |
|---|---|---|---|
| `doc` | — | blocks | both |
| `paragraph` | `textAlign` left/center/right/justify/null | text, hardBreak | both |
| `heading` | `level` 1–6 (2), `textAlign` | text, hardBreak | both |
| `bulletList` | — | listItem | both |
| `orderedList` | `start` 1–10000 (1), `type` 1/a/A/i/I/null | listItem | both |
| `listItem` | — | paragraph, lists, codeBlock, blockquote | both |
| `blockquote` | — | paragraph, heading, lists | both |
| `codeBlock` | `language` plaintext/javascript/typescript/json/html/css/bash/sql/null | text (no marks) | both |
| `horizontalRule` | — | — | both |
| `table` → `tableRow` → `tableHeader`/`tableCell` | `colspan` 1–20, `rowspan` 1–50, `colwidth` px[] | paragraph, lists | both |
| `callout` (info box) | `tone` info/tip/warning/success (info) | paragraph, heading, lists | both |
| `figure` (image) | `mediaId`, `src` (required, safe), `alt` ≤200, `caption` ≤300, `width` 20–100 % (100), `align` left/center/right/wide/full (center) | — | both |
| `gallery` | `layout` grid2/grid3/mosaic (grid3), `images` ≤24 × {mediaId, src, alt, caption}, `caption` | — | article |
| `mediaText` (image beside text) | `mediaId`, `src`, `alt`, `imageSide` left/right | paragraph, heading, lists | article |
| `youtube` | `src` (YouTube URL), `start` 0–86400 s, `width`, `height` | — | article |
| `tableOfContents` | — (generated from headings at render time) | — | article |
| `text`, `hardBreak` | — | — | both |

The **page** preset (legal and static pages) allows paragraph, heading, lists, blockquote, codeBlock, horizontalRule, table, callout and figure. The **article** preset adds gallery, mediaText, youtube and tableOfContents. A page document containing article-only nodes is rejected (422 `invalid_document`).

## Marks

| Mark | Attributes |
|---|---|
| `bold`, `italic`, `underline`, `strike`, `code` | — |
| `link` | `href` (required: `https://`, `http://`, site path `/…`, `#anchor`, `mailto:`, `tel:`), `target` `_blank`/null. The renderer opens external (`http`) links in a new tab with `rel="noopener noreferrer"`. |
| `textStyle` | `color` hex `#rgb`/`#rrggbb`, `fontSize` 14/16/18/20/24/30/36px |
| `highlight` | `color` hex |

## Validation and sanitising (backend must implement the same)

The reference implementation is `validateDocument()` in `lib/content/schema.ts`; the backend must run an equivalent validator on **every** save, publish and restore. Never trust the browser.

1. Unknown node or mark types → reject (422 `invalid_document`, with the path). Content must not silently disappear.
2. Unknown attributes → drop. Known attributes out of range → default (see table).
3. URLs: links per the list above; image `src` only `https://` or a site path; no `javascript:`, `data:`, `vbscript:`, protocol-relative `//`. Failing → reject.
4. YouTube: extract the 11-character id; any other host → reject.
5. Text: strip control characters except tab/newline; HTML in text is plain text (renderers escape it).
6. Limits: ≤20,000 nodes, depth ≤24, ≤200,000 characters of text; gallery ≤24 images.
7. No base64 anywhere: a `data:` URL in any attribute → reject.
8. Children must match the parent's allowed list.

## Rendering

- Public rendering uses a **React Server Component** (`components/content/rich-content.tsx`) that walks the validated JSON and emits elements. There is no `dangerouslySetInnerHTML` and no HTML string stage, so HTML injection is not possible by construction. The renderer re-checks colours, sizes, URLs and embed ids as defence in depth.
- Every node the editor can produce has a renderer case; unknown nodes (from a future schema) render their text rather than disappearing.
- If the backend also produces HTML (e.g. for email or AMP), it must generate it from the JSON with an allow-list serializer and then pass it through an HTML sanitizer configured with exactly the nodes/marks above.

## Migrations

- Bump `CONTENT_SCHEMA_VERSION` for any breaking change (rename, removed attribute, new required attribute).
- Write a pure function `vN → vN+1` (frontend `migrateDocument`, backend equivalent). Apply on read; persist on the next save.
- Never migrate published copies in place without writing a revision.
- Additive changes (new optional attribute, new node in a preset) do not need a version bump, but older renderers must be deployed first.
