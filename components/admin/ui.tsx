import { ArrowDownRight, ArrowLeft, ArrowUpRight, Inbox, Lock, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, type BadgeTone } from "./badge";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import type en from "@/messages/en.json";
import { cn } from "@/lib/utils/cn";

export function PageHeader({ title, description, actions, back, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string }; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 desktop:mb-7 desktop:flex-row desktop:items-end desktop:justify-between">
      <div className="min-w-0">
        {back ? (
          <Link href={back.href} className="group mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-subtle transition-colors hover:text-ink">
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
            {back.label}
          </Link>
        ) : null}
        {eyebrow ? <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-subtle">{eyebrow}</p> : null}
        <h1 className="text-[22px] font-semibold leading-8 tracking-[-0.022em] text-ink desktop:text-[26px] desktop:leading-9">{title}</h1>
        {description ? <p className="mt-1.5 max-w-3xl text-[14px] leading-[22px] text-ink-subtle">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ title, description, actions, children, className, flush = false }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={cn("rounded-card border border-border/80 bg-surface shadow-card", className)}>
      {title || actions ? (
        <div className={cn("flex flex-wrap items-start justify-between gap-3 px-5 pt-4", flush ? "border-b border-border/70 pb-3.5" : "pb-0")}>
          <div className="min-w-0">
            {title ? <h2 className="text-[15px] font-semibold leading-6 tracking-[-0.01em] text-ink">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-[13px] leading-5 text-ink-subtle">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2 text-[13px]">{actions}</div> : null}
        </div>
      ) : null}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function DetailList({ items, columns = 2 }: { items: { label: ReactNode; value: ReactNode }[]; columns?: 1 | 2 | 3 }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-4", columns === 2 && "sm:grid-cols-2", columns === 3 && "sm:grid-cols-2 wide:grid-cols-3")}>
      {items.map((item, index) => (
        <div key={index} className="min-w-0">
          <dt className="text-[12px] font-medium text-ink-subtle">{item.label}</dt>
          <dd className="mt-0.5 break-words text-[14px] leading-5 text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function EmptyState({ title, description, action, icon: Icon = Inbox }: { title: string; description?: string; action?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="relative flex size-12 items-center justify-center rounded-tile border border-border/80 bg-gradient-to-b from-surface to-surface-subtle text-ink-subtle shadow-card ring-[6px] ring-surface-subtle/70" aria-hidden="true">
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <p className="mt-4 text-[15px] font-semibold text-ink">{title}</p>
      {description ? <p className="mt-1 max-w-md text-small text-ink-subtle">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export async function NoAccess() {
  const { t } = await getI18n();
  return (
    <div className="rounded-card border border-border/80 bg-surface shadow-card">
      <div className="flex flex-col items-center px-6 py-16 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-warning-tint text-warning" aria-hidden="true">
          <Lock className="size-5" />
        </span>
        <h1 className="mt-4 text-h3">{t("admin.noAccess.title")}</h1>
        <p className="mt-1 max-w-md text-small text-ink-subtle">{t("admin.noAccess.body")}</p>
      </div>
    </div>
  );
}

export async function NotFoundPanel() {
  const { t } = await getI18n();
  return <EmptyState title={t("admin.notFound.title")} description={t("admin.notFound.body")} />;
}

const STATUS_TONES: Record<string, BadgeTone> = {
  active: "success",
  approved: "success",
  verified: "success",
  confirmed: "success",
  completed: "success",
  succeeded: "success",
  paid: "success",
  processed: "success",
  published: "success",
  resolved: "success",
  listed: "teal",
  enabled: "success",
  pending: "warning",
  in_review: "warning",
  credited: "success",
  withdrawn: "neutral",
  invited: "warning",
  processing: "teal",
  requested: "warning",
  scheduled: "teal",
  open: "primary",
  flagged: "warning",
  partially_refunded: "warning",
  draft: "neutral",
  unpublished: "warning",
  unlisted: "neutral",
  unverified: "neutral",
  inactive: "neutral",
  closed: "neutral",
  archived: "neutral",
  disabled: "neutral",
  expired: "neutral",
  exhausted: "neutral",
  refunded: "neutral",
  reversed: "neutral",
  blocked: "danger",
  suspended: "danger",
  rejected: "danger",
  cancelled: "danger",
  declined: "danger",
  failed: "danger",
  // web Sprint 5: the Stayverz API's booking, payment, refund and earning words
  pending_payment: "warning",
  on_hold_verification: "warning",
  in_progress: "teal",
  review_closed: "success",
  no_show: "danger",
  unpaid: "warning",
  refund_pending: "warning",
  partly_refunded: "warning",
  manual_required: "danger",
  awaiting_payment: "warning",
  applied: "success",
  available: "teal",
  in_payout: "teal",
  // web Sprint 6: payout steps
  initiated: "warning",
  recommended: "teal",
  sent_back: "warning",
};

export type StatusKey = keyof (typeof en)["admin"]["status"];

export function statusKey(status: string): MessageKey {
  return `admin.status.${status as StatusKey}`;
}

export async function StatusBadge({ status }: { status: string }) {
  const { t } = await getI18n();
  return <Badge tone={STATUS_TONES[status] ?? "neutral"}>{t(statusKey(status))}</Badge>;
}

export function statusTone(status: string): BadgeTone {
  return STATUS_TONES[status] ?? "neutral";
}

type Tone = "neutral" | "warning" | "success" | "danger";

const NOTE_TONE: Record<Tone, string> = { neutral: "text-ink-subtle", warning: "text-warning", success: "text-success", danger: "text-danger" };
const ICON_TONE: Record<Tone, string> = {
  neutral: "bg-gradient-to-b from-surface to-surface-subtle text-ink-secondary ring-1 ring-inset ring-border/80",
  warning: "bg-gradient-to-b from-warning-tint/60 to-warning-tint text-warning ring-1 ring-inset ring-warning/10",
  success: "bg-gradient-to-b from-success-tint/60 to-success-tint text-success ring-1 ring-inset ring-success/10",
  danger: "bg-gradient-to-b from-danger-tint/60 to-danger-tint text-danger ring-1 ring-inset ring-danger/10",
};

/** Change against a previous period: an arrow, the figure and its comparison label. */
export function Delta({ value, label, invert = false }: { value: number; label?: ReactNode; invert?: boolean }) {
  const up = value >= 0;
  const good = invert ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-[12px] leading-4">
      <span className={cn("inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tabular-nums", good ? "bg-success-tint text-success" : "bg-danger-tint text-danger")}>
        <Icon className="size-3" strokeWidth={2.25} aria-hidden="true" />
        {Math.abs(value).toFixed(1)}%
      </span>
      {label ? <span className="text-ink-subtle">{label}</span> : null}
    </span>
  );
}

export function MetricCard({ label, value, note, tone = "neutral", href, icon: Icon, delta }: { label: string; value: ReactNode; note?: ReactNode; tone?: Tone; href?: string; icon?: LucideIcon; delta?: ReactNode }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium leading-5 text-ink-subtle">{label}</p>
        {Icon ? (
          <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-sm", ICON_TONE[tone])} aria-hidden="true">
            <Icon className="size-4" strokeWidth={1.9} />
          </span>
        ) : null}
      </div>
      <p className={cn("animate-rise text-[18px] font-semibold leading-7 tracking-[-0.02em] tabular-nums text-ink sm:whitespace-nowrap sm:text-[22px] desktop:leading-8 min-[1400px]:text-[26px]", Icon ? "mt-1" : "mt-1.5")}>{value}</p>
      {delta ? <div className="mt-2">{delta}</div> : null}
      {note ? <p className={cn("mt-1.5 text-[12px] leading-[18px]", NOTE_TONE[tone])}>{note}</p> : null}
    </>
  );
  const classes = "group relative block overflow-hidden rounded-tile border border-border/80 bg-surface bg-[linear-gradient(180deg,var(--color-surface)_55%,color-mix(in_srgb,var(--color-surface-subtle)_55%,transparent))] px-4 py-4 shadow-card desktop:px-5";
  return href ? (
    <Link href={href} className={cn(classes, "admin-lift hover:border-border-strong")}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}

export function MetricGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 desktop:grid-cols-3 desktop:gap-4 wide:grid-cols-4">{children}</div>;
}

/** Section heading inside a page: a title, optional help and a trailing link or action. */
export function SectionTitle({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold leading-6 tracking-[-0.01em] text-ink">{title}</h2>
        {description ? <p className="text-[13px] leading-5 text-ink-subtle">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0 text-[13px]">{action}</div> : null}
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium text-ink underline-offset-4 transition-colors hover:text-primary-strong hover:underline">
      {children}
    </Link>
  );
}
