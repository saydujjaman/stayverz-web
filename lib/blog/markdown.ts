/*
 * The article format: a small Markdown subset, parsed into plain data and
 * rendered by components/blog/article-body.tsx as React elements. No HTML is
 * ever injected, so stored articles cannot carry scripts.
 *
 *   ## Heading / ### Subheading     - list item / 1. numbered item
 *   > quote                          ![alt text](https://… or /path)
 *   **bold**  *italic*  `code`  [link text](/internal or https://…)
 */

export type Inline =
  | { kind: "text"; text: string }
  | { kind: "bold"; children: Inline[] }
  | { kind: "italic"; children: Inline[] }
  | { kind: "code"; text: string }
  | { kind: "link"; href: string; children: Inline[] };

export type Block =
  | { kind: "heading"; level: 2 | 3; text: string; id: string }
  | { kind: "paragraph"; content: Inline[] }
  | { kind: "list"; ordered: boolean; items: Inline[][] }
  | { kind: "quote"; content: Inline[] }
  | { kind: "image"; src: string; alt: string };

const SAFE_URL = /^(https?:\/\/|\/(?!\/)|#|mailto:)/i;
const SAFE_IMAGE = /^(https:\/\/|\/(?!\/))/i;

export function isSafeUrl(url: string): boolean {
  return SAFE_URL.test(url.trim());
}

const INLINE = /(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)\s]+)\))/;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let rest = text;
  while (rest) {
    const match = INLINE.exec(rest);
    if (!match) {
      out.push({ kind: "text", text: rest });
      break;
    }
    if (match.index > 0) out.push({ kind: "text", text: rest.slice(0, match.index) });
    if (match[2] !== undefined) out.push({ kind: "bold", children: parseInline(match[2]) });
    else if (match[4] !== undefined) out.push({ kind: "italic", children: parseInline(match[4]) });
    else if (match[6] !== undefined) out.push({ kind: "code", text: match[6] });
    else if (match[8] !== undefined && match[9] !== undefined) {
      out.push(isSafeUrl(match[9]) ? { kind: "link", href: match[9], children: parseInline(match[8]) } : { kind: "text", text: match[8] });
    }
    rest = rest.slice(match.index + match[0].length);
  }
  return out;
}

export function headingId(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "section"
  );
}

export function parseArticle(source: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of source.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    const lines = chunk.split("\n").map((line) => line.trimEnd()).filter((line) => line.trim());
    if (lines.length === 0) continue;
    const first = lines[0]!.trim();
    const image = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(first);
    if (first.startsWith("### ")) blocks.push({ kind: "heading", level: 3, text: first.slice(4).trim(), id: headingId(first.slice(4)) });
    else if (first.startsWith("## ")) blocks.push({ kind: "heading", level: 2, text: first.slice(3).trim(), id: headingId(first.slice(3)) });
    else if (lines.length === 1 && image) {
      if (SAFE_IMAGE.test(image[2]!)) blocks.push({ kind: "image", alt: image[1]!.trim(), src: image[2]! });
    } else if (lines.every((line) => /^\s*[-*] /.test(line))) blocks.push({ kind: "list", ordered: false, items: lines.map((line) => parseInline(line.replace(/^\s*[-*] /, ""))) });
    else if (lines.every((line) => /^\s*\d+[.)] /.test(line))) blocks.push({ kind: "list", ordered: true, items: lines.map((line) => parseInline(line.replace(/^\s*\d+[.)] /, ""))) });
    else if (lines.every((line) => line.startsWith(">"))) blocks.push({ kind: "quote", content: parseInline(lines.map((line) => line.replace(/^>\s?/, "")).join(" ")) });
    else blocks.push({ kind: "paragraph", content: parseInline(lines.join(" ")) });
  }
  // Duplicate heading texts get unique anchors.
  const seen = new Map<string, number>();
  for (const block of blocks) {
    if (block.kind !== "heading") continue;
    const count = seen.get(block.id) ?? 0;
    seen.set(block.id, count + 1);
    if (count) block.id = `${block.id}-${count + 1}`;
  }
  return blocks;
}

export function inlineText(content: Inline[]): string {
  return content.map((item) => (item.kind === "text" || item.kind === "code" ? item.text : inlineText(item.children))).join("");
}

export function blockText(block: Block): string {
  switch (block.kind) {
    case "heading":
      return block.text;
    case "paragraph":
    case "quote":
      return inlineText(block.content);
    case "list":
      return block.items.map(inlineText).join(" ");
    case "image":
      return "";
  }
}

export function linksOf(blocks: Block[]): string[] {
  const hrefs: string[] = [];
  const walk = (content: Inline[]) => {
    for (const item of content) {
      if (item.kind === "link") hrefs.push(item.href);
      if (item.kind === "bold" || item.kind === "italic" || item.kind === "link") walk(item.children);
    }
  };
  for (const block of blocks) {
    if (block.kind === "paragraph" || block.kind === "quote") walk(block.content);
    if (block.kind === "list") block.items.forEach(walk);
  }
  return hrefs;
}

export function wordCount(blocks: Block[]): number {
  return blocks.map(blockText).join(" ").split(/\s+/).filter(Boolean).length;
}
