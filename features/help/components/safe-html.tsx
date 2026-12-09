"use client";

/*
 * File: features/help/components/safe-html.tsx — shows help text (HTML from the API) as React elements.
 *
 * Why: help pages and tour steps are written in the super admin's WYSIWYG editor and stored as HTML. The API
 * already cleans that HTML to a short list of tags (help-html.ts in stayverz-api). This app follows the same
 * rule as components/content/rich-content.tsx — never dangerouslySetInnerHTML — so the HTML is parsed in the
 * browser (DOMParser, which does not run scripts) and rebuilt from an allowlist a second time:
 *   - allowed tags: p, br, h2–h4, strong/b, em/i, u, s, sub, sup, mark, ul/ol/li, blockquote, code, pre, hr, a,
 *     img, figure, figcaption, table, thead, tbody, tr, th, td, span;
 *   - links: only http(s), mailto, tel, #anchors and in-app paths; outside links open in a new tab with noopener;
 *   - images: only https or in-app sources, with alt text; no other attributes survive (no style, no on*).
 * Anything else is dropped, keeping its text.
 */
import { createElement, useMemo, type ReactNode } from "react";

const ALLOWED = new Set([
  "p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "ul", "ol", "li", "blockquote", "code", "pre", "hr",
  "a", "img", "figure", "figcaption", "table", "thead", "tbody", "tr", "th", "td", "span", "sub", "sup", "mark",
]);
const EMPTY = new Set(["br", "hr", "img"]);

/** Link targets the help may use. */
function safeHref(href: string): string | null {
  const value = href.trim();
  if (value.startsWith("#")) return value; // a heading on the same help page
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  return /^(https?:|mailto:|tel:)/i.test(value) ? value : null;
}

/** Image sources the help may use (the API returns https media URLs). */
function safeSrc(src: string): string | null {
  const value = src.trim();
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  return /^https:\/\//i.test(value) ? value : null;
}

/** One DOM node → React node(s), following the allowlist. */
function convert(node: Node, key: string): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  const element = node as Element;
  const tag = element.tagName.toLowerCase();
  const children = Array.from(element.childNodes).map((child, index) => convert(child, `${key}.${index}`));
  if (!ALLOWED.has(tag)) return children; // unknown tag: keep its text, drop the tag

  if (tag === "a") {
    const href = safeHref(element.getAttribute("href") ?? "");
    if (!href) return children;
    const outside = /^https?:/i.test(href);
    return createElement("a", { key, href, ...(outside ? { target: "_blank", rel: "noopener noreferrer" } : {}), className: "font-medium text-primary-strong underline" }, children);
  }
  if (tag === "img") {
    const src = safeSrc(element.getAttribute("src") ?? "");
    if (!src) return null;
    // plain <img>: help pictures come from the media store with their own sizes
    // eslint-disable-next-line @next/next/no-img-element
    return <img key={key} src={src} alt={element.getAttribute("alt") ?? ""} loading="lazy" className="my-3 max-w-full rounded-tile border border-border" />;
  }
  return EMPTY.has(tag) ? createElement(tag, { key }) : createElement(tag, { key }, children);
}

/** Help HTML shown safely, with the console's text styles. */
export function SafeHtml({ html, className }: { html: string; className?: string }) {
  const content = useMemo(() => {
    if (typeof window === "undefined" || !html) return null;
    const doc = new DOMParser().parseFromString(html, "text/html");
    return Array.from(doc.body.childNodes).map((node, index) => convert(node, String(index)));
  }, [html]);
  return (
    <div
      className={
        className ??
        "grid gap-2 text-small leading-6 text-ink-secondary [&_h2]:text-body [&_h2]:font-semibold [&_h2]:text-ink [&_h3]:font-semibold [&_h3]:text-ink [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-surface-subtle [&_code]:px-1 [&_table]:w-full [&_td]:border [&_td]:border-border [&_td]:px-2 [&_th]:border [&_th]:border-border [&_th]:px-2 [&_th]:text-left"
      }
    >
      {content}
    </div>
  );
}
