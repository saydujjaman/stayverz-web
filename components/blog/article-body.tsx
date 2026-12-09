import Link from "next/link";
import type { ReactNode } from "react";
import type { Block, Inline } from "@/lib/blog/markdown";

function renderInline(content: Inline[], resolve: (href: string) => string): ReactNode[] {
  return content.map((item, index) => {
    switch (item.kind) {
      case "text":
        return item.text;
      case "bold":
        return <strong key={index}>{renderInline(item.children, resolve)}</strong>;
      case "italic":
        return <em key={index}>{renderInline(item.children, resolve)}</em>;
      case "code":
        return <code key={index} className="rounded bg-surface-subtle px-1 py-0.5 text-[0.9em]">{item.text}</code>;
      case "link":
        return item.href.startsWith("/") ? (
          <Link key={index} href={resolve(item.href)} className="font-medium text-primary-strong underline underline-offset-2">
            {renderInline(item.children, resolve)}
          </Link>
        ) : (
          <a key={index} href={item.href} rel="noopener noreferrer" target="_blank" className="font-medium text-primary-strong underline underline-offset-2">
            {renderInline(item.children, resolve)}
          </a>
        );
    }
  });
}

/** Renders a parsed article. Safe by construction: only these elements, never raw HTML. */
export function ArticleBody({ blocks, resolveHref = (href) => href }: { blocks: Block[]; resolveHref?: (href: string) => string }) {
  return (
    <div className="flex flex-col gap-5 text-[17px] leading-[1.75] text-ink-secondary">
      {blocks.map((block, index) => {
        switch (block.kind) {
          case "heading":
            return block.level === 2 ? (
              <h2 key={index} id={block.id} className="mt-4 scroll-mt-24 text-h2 text-ink">{block.text}</h2>
            ) : (
              <h3 key={index} id={block.id} className="mt-2 scroll-mt-24 text-h3 text-ink">{block.text}</h3>
            );
          case "paragraph":
            return <p key={index}>{renderInline(block.content, resolveHref)}</p>;
          case "quote":
            return <blockquote key={index} className="border-l-4 border-primary pl-4 italic text-ink">{renderInline(block.content, resolveHref)}</blockquote>;
          case "list": {
            const Tag = block.ordered ? "ol" : "ul";
            return (
              <Tag key={index} className={block.ordered ? "list-decimal pl-6" : "list-disc pl-6"}>
                {block.items.map((item, position) => <li key={position} className="mt-1">{renderInline(item, resolveHref)}</li>)}
              </Tag>
            );
          }
          case "image":
            return (
              <figure key={index}>
                {/* eslint-disable-next-line @next/next/no-img-element -- editor-provided image URLs */}
                <img src={block.src} alt={block.alt} loading="lazy" className="w-full rounded-card bg-surface-subtle object-cover" />
                {block.alt ? <figcaption className="mt-2 text-center text-small text-ink-subtle">{block.alt}</figcaption> : null}
              </figure>
            );
        }
      })}
    </div>
  );
}
