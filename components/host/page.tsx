import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/** The handoff's 900 px content column with its 16 px mobile gutter. */
export function HostPage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-[932px] px-4 pt-5 desktop:pt-11", className)}>{children}</div>;
}

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, back, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 desktop:mb-7">
      {back ? (
        <Link
          href={back.href}
          className="mb-4 inline-flex items-center gap-1.5 text-[14px] leading-5 text-ink-subtle hover:text-ink desktop:mb-5"
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          {back.label}
        </Link>
      ) : null}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[24px] font-bold leading-[30px] tracking-[-0.02em] text-ink desktop:text-[28px] desktop:leading-[34px]">
            {title}
          </h1>
          {subtitle ? <p className="mt-1 text-body text-ink-subtle desktop:text-[16px] desktop:leading-6">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

interface SectionProps {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Section({ title, description, action, children, className }: SectionProps) {
  return (
    <section className={cn("mt-8 desktop:mt-9", className)}>
      <div className="mb-3 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[18px] font-semibold leading-6 text-ink">{title}</h2>
          {description ? <p className="mt-1.5 text-[14px] leading-5 text-ink-subtle">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function TextLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("text-body font-semibold text-primary hover:text-primary-strong", className)}>
      {children}
    </Link>
  );
}
