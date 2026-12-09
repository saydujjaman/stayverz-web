import { CircleAlert, CircleCheck, Info, Lightbulb } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { youtubeEmbedUrl, youtubeId } from "@/lib/content/embeds";
import { headingsOf, nodeText, type OutlineHeading } from "@/lib/content/outline";
import { FONT_SIZES, isSafeImageSrc, isSafeLink } from "@/lib/content/schema";
import { cn } from "@/lib/utils/cn";
import type { ContentDocument, JsonValue, RichMark, RichNode } from "@/types/cms";

/*
 * Renders a schema v1 document as React elements: no HTML strings, no
 * dangerouslySetInnerHTML, no editor JavaScript. Works in Server Components
 * (public pages) and in the editor preview. Every attribute is checked again
 * here (colours, sizes, URLs, embeds), so a document that bypassed
 * validation still cannot inject markup or scripts. A node this renderer
 * does not know is shown as plain text rather than dropped.
 */

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

interface RenderContext {
  resolveHref: (href: string) => string;
  headings: OutlineHeading[];
  headingIndex: { value: number };
  labels: RichContentLabels;
}

export interface RichContentLabels {
  tableOfContents: string;
  video: string;
}

const DEFAULT_LABELS: RichContentLabels = { tableOfContents: "Contents", video: "Video" };

function str(node: RichNode, name: string, fallback = ""): string {
  const value = node.attrs?.[name];
  return typeof value === "string" ? value : fallback;
}

function num(node: RichNode, name: string, fallback: number): number {
  const value = node.attrs?.[name];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function markStyle(mark: RichMark): CSSProperties {
  const color = mark.attrs?.color;
  const size = mark.attrs?.fontSize;
  const style: CSSProperties = {};
  if (mark.type === "textStyle" && typeof color === "string" && HEX.test(color)) style.color = color;
  if (mark.type === "textStyle" && typeof size === "string" && FONT_SIZES.some((item) => item === size)) style.fontSize = size;
  if (mark.type === "highlight") style.backgroundColor = typeof color === "string" && HEX.test(color) ? color : "#fef08a";
  return style;
}

function withMark(mark: RichMark, child: ReactNode, key: string, ctx: RenderContext): ReactNode {
  switch (mark.type) {
    case "bold":
      return <strong key={key}>{child}</strong>;
    case "italic":
      return <em key={key}>{child}</em>;
    case "underline":
      return <u key={key}>{child}</u>;
    case "strike":
      return <s key={key}>{child}</s>;
    case "code":
      return <code key={key} className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[0.9em] text-ink">{child}</code>;
    case "textStyle":
    case "highlight":
      return <span key={key} style={markStyle(mark)} className={mark.type === "highlight" ? "rounded-[3px] px-0.5 text-ink" : undefined}>{child}</span>;
    case "link": {
      const href = mark.attrs?.href;
      if (typeof href !== "string" || !isSafeLink(href)) return child;
      const className = "font-medium text-primary-strong underline underline-offset-2";
      if (href.startsWith("/")) return <Link key={key} href={ctx.resolveHref(href)} className={className}>{child}</Link>;
      const external = mark.attrs?.target === "_blank";
      return <a key={key} href={href} className={className} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : { rel: "noopener" })}>{child}</a>;
    }
    default:
      return child;
  }
}

function inline(nodes: RichNode[] | undefined, ctx: RenderContext, prefix: string): ReactNode[] {
  return (nodes ?? []).map((node, index) => {
    const key = `${prefix}-${index}`;
    if (node.type === "hardBreak") return <br key={key} />;
    if (node.type !== "text") return nodeText(node);
    return (node.marks ?? []).reduceRight<ReactNode>((child, mark, position) => withMark(mark, child, `${key}-${position}`, ctx), node.text ?? "");
  });
}

const ALIGN: Record<string, string> = { left: "text-left", center: "text-center", right: "text-right", justify: "text-justify" };

const CALLOUT: Record<string, { box: string; icon: typeof Info }> = {
  info: { box: "border-info/30 bg-info-tint", icon: Info },
  tip: { box: "border-teal/30 bg-teal-tint", icon: Lightbulb },
  warning: { box: "border-warning/30 bg-warning-tint", icon: CircleAlert },
  success: { box: "border-success/30 bg-success-tint", icon: CircleCheck },
};

const FIGURE_ALIGN: Record<string, string> = {
  left: "mr-auto",
  center: "mx-auto",
  right: "ml-auto",
  wide: "mx-auto desktop:-mx-12 desktop:max-w-[calc(100%+6rem)]",
  full: "mx-auto",
};

function Image({ src, alt, className, sizes }: { src: string; alt: string; className?: string; sizes?: string }) {
  if (!isSafeImageSrc(src)) return null;
  // eslint-disable-next-line @next/next/no-img-element -- CMS media URLs from the backend CDN; dimensions vary
  return <img src={src} alt={alt} loading="lazy" decoding="async" sizes={sizes} className={cn("h-auto w-full bg-surface-subtle object-cover", className)} />;
}

function galleryItems(value: JsonValue | undefined): { src: string; alt: string; caption: string }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => (item && typeof item === "object" && !Array.isArray(item) && typeof item.src === "string" ? [{ src: item.src, alt: typeof item.alt === "string" ? item.alt : "", caption: typeof item.caption === "string" ? item.caption : "" }] : []));
}

function block(node: RichNode, ctx: RenderContext, key: string): ReactNode {
  const children = () => (node.content ?? []).map((child, index) => block(child, ctx, `${key}-${index}`));
  const align = ALIGN[str(node, "textAlign")];
  switch (node.type) {
    case "paragraph":
      return <p key={key} className={align}>{inline(node.content, ctx, key)}</p>;
    case "heading": {
      const heading = ctx.headings[ctx.headingIndex.value++];
      const level = Math.min(6, Math.max(1, num(node, "level", 2)));
      const Tag = `h${level}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
      const size = level <= 1 ? "text-display" : level === 2 ? "text-h2 mt-4" : level === 3 ? "text-h3 mt-2" : "text-[16px] font-semibold";
      return <Tag key={key} id={heading?.id} className={cn("scroll-mt-24 text-ink", size, align)}>{inline(node.content, ctx, key)}</Tag>;
    }
    case "bulletList":
      return <ul key={key} className="list-disc pl-6 [&_li]:mt-1">{children()}</ul>;
    case "orderedList":
      return <ol key={key} start={num(node, "start", 1)} className="list-decimal pl-6 [&_li]:mt-1">{children()}</ol>;
    case "listItem":
      return <li key={key} className="[&>p]:m-0">{children()}</li>;
    case "blockquote":
      return <blockquote key={key} className="flex flex-col gap-3 border-l-4 border-primary pl-4 italic text-ink">{children()}</blockquote>;
    case "codeBlock":
      return (
        <pre key={key} className="overflow-x-auto rounded-tile bg-ink px-4 py-3 text-[14px] leading-6 text-white">
          <code data-language={str(node, "language") || undefined}>{nodeText(node)}</code>
        </pre>
      );
    case "horizontalRule":
      return <hr key={key} className="my-2 border-border" />;
    case "table":
      return (
        <div key={key} className="overflow-x-auto rounded-tile border border-border">
          <table className="w-full border-collapse text-left text-[15px]">
            <tbody>{children()}</tbody>
          </table>
        </div>
      );
    case "tableRow":
      return <tr key={key} className="border-b border-border last:border-b-0">{children()}</tr>;
    case "tableHeader":
    case "tableCell": {
      const Tag = node.type === "tableHeader" ? "th" : "td";
      return (
        <Tag key={key} colSpan={num(node, "colspan", 1)} rowSpan={num(node, "rowspan", 1)} className={cn("min-w-[120px] px-3 py-2 align-top [&>p]:m-0", Tag === "th" && "bg-surface-subtle font-semibold text-ink")}>
          {children()}
        </Tag>
      );
    }
    case "callout": {
      const tone = CALLOUT[str(node, "tone", "info")] ?? CALLOUT.info!;
      const Icon = tone.icon;
      return (
        <aside key={key} className={cn("flex gap-3 rounded-tile border px-4 py-3 text-ink", tone.box)}>
          <Icon className="mt-1 size-5 shrink-0" aria-hidden="true" />
          <div className="flex min-w-0 flex-col gap-2">{children()}</div>
        </aside>
      );
    }
    case "figure": {
      const width = Math.min(100, Math.max(20, num(node, "width", 100)));
      const position = str(node, "align", "center");
      const caption = str(node, "caption");
      const full = position === "full" || position === "wide";
      return (
        <figure key={key} className={cn("my-2", FIGURE_ALIGN[position] ?? "mx-auto")} style={full ? undefined : { width: `${width}%` }}>
          <Image src={str(node, "src")} alt={str(node, "alt")} className="rounded-card" />
          {caption ? <figcaption className="mt-2 text-center text-small text-ink-subtle">{caption}</figcaption> : null}
        </figure>
      );
    }
    case "gallery": {
      const items = galleryItems(node.attrs?.images);
      const layout = str(node, "layout", "grid3");
      const caption = str(node, "caption");
      if (!items.length) return null;
      return (
        <figure key={key} className="my-2">
          <ul className={cn("grid gap-2", layout === "grid2" ? "grid-cols-2" : layout === "mosaic" ? "grid-cols-2 sm:grid-cols-3 [&>li:first-child]:col-span-2 [&>li:first-child]:row-span-2" : "grid-cols-2 sm:grid-cols-3")}>
            {items.map((item, index) => (
              <li key={`${item.src}-${index}`} className="overflow-hidden rounded-tile">
                <Image src={item.src} alt={item.alt} className="aspect-[4/3] h-full" />
                {item.caption ? <span className="mt-1 block text-caption text-ink-subtle">{item.caption}</span> : null}
              </li>
            ))}
          </ul>
          {caption ? <figcaption className="mt-2 text-center text-small text-ink-subtle">{caption}</figcaption> : null}
        </figure>
      );
    }
    case "mediaText":
      return (
        <section key={key} className={cn("grid items-center gap-5 sm:grid-cols-2", str(node, "imageSide") === "right" && "sm:[&>div:first-child]:order-2")}>
          <div>
            <Image src={str(node, "src")} alt={str(node, "alt")} className="rounded-card" />
          </div>
          <div className="flex min-w-0 flex-col gap-3">{children()}</div>
        </section>
      );
    case "youtube": {
      const id = youtubeId(str(node, "src"));
      if (!id) return null;
      return (
        <div key={key} className="aspect-video overflow-hidden rounded-card bg-ink">
          <iframe
            src={youtubeEmbedUrl(id, num(node, "start", 0))}
            title={ctx.labels.video}
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
            className="size-full border-0"
          />
        </div>
      );
    }
    case "tableOfContents": {
      const items = ctx.headings.filter((heading) => heading.level >= 2 && heading.level <= 3);
      if (!items.length) return null;
      return (
        <nav key={key} aria-label={ctx.labels.tableOfContents} className="rounded-tile border border-border bg-surface-subtle px-5 py-4 not-italic">
          <p className="text-small font-semibold uppercase tracking-wide text-ink-subtle">{ctx.labels.tableOfContents}</p>
          <ol className="mt-2 grid gap-1 text-[15px]">
            {items.map((heading) => (
              <li key={heading.id} className={heading.level === 3 ? "pl-4" : undefined}>
                <a href={`#${heading.id}`} className="text-ink-secondary underline-offset-2 hover:text-primary-strong hover:underline">{heading.text}</a>
              </li>
            ))}
          </ol>
        </nav>
      );
    }
    default: {
      const text = nodeText(node).trim();
      return text ? <p key={key}>{text}</p> : null;
    }
  }
}

export function RichContent({ document, resolveHref = (href) => href, labels = DEFAULT_LABELS, className }: { document: ContentDocument; resolveHref?: (href: string) => string; labels?: RichContentLabels; className?: string }) {
  const ctx: RenderContext = { resolveHref, headings: headingsOf(document), headingIndex: { value: 0 }, labels };
  return (
    <div className={cn("flex flex-col gap-5 text-[17px] leading-[1.75] text-ink-secondary [overflow-wrap:anywhere]", className)}>
      {(document.doc.content ?? []).map((node, index) => block(node, ctx, `b${index}`))}
    </div>
  );
}
