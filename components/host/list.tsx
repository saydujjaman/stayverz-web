import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export function ListCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-tile border border-border bg-surface px-4 py-[2px]", className)}>{children}</div>;
}

interface ListRowProps {
  icon?: LucideIcon;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  href?: string;
  chevron?: boolean;
  divider?: boolean;
  className?: string;
}

/** Row with a 36 px icon tile, title, subtitle and a trailing action, badge or chevron. */
export function ListRow({ icon: Icon, title, subtitle, trailing, href, chevron = false, divider = false, className }: ListRowProps) {
  const content = (
    <>
      {Icon ? (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface-subtle text-ink-secondary" aria-hidden="true">
          <Icon className="size-[18px]" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-body leading-5 text-ink">{title}</span>
        {subtitle ? <span className="mt-0.5 block text-small leading-[18px] text-ink-subtle">{subtitle}</span> : null}
      </span>
      {trailing ? <span className="shrink-0">{trailing}</span> : null}
      {chevron ? <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden="true" /> : null}
    </>
  );
  const rowClass = cn("flex min-h-[65px] items-center gap-3 py-3", divider && "border-t border-border", className);
  if (href) {
    return (
      <Link href={href} className={cn(rowClass, "-mx-4 px-4 transition-colors hover:bg-surface-subtle")}>
        {content}
      </Link>
    );
  }
  return <div className={rowClass}>{content}</div>;
}

export function RowAction({ href, children, onClick, tone = "primary" }: { href?: string; children: ReactNode; onClick?: () => void; tone?: "primary" | "danger" }) {
  const className = cn("text-body font-semibold", tone === "danger" ? "text-danger" : "text-primary hover:text-primary-strong");
  if (href) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      {children}
    </button>
  );
}
