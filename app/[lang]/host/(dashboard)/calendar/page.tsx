import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HostPage, PageHeader } from "@/components/host/page";
import { SuggestionCard } from "@/components/host/suggestion-card";
import { MonthGrid } from "@/features/calendar/components/month-grid";
import { withSession } from "@/lib/auth/session";
import { addMonths, isIsoMonth } from "@/lib/dates/iso-date";
import type { MessageKey } from "@/lib/i18n/translate";
import { getCalendarMonth } from "@/lib/api/calendar";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("calendar.title") };
}

function first(value: string | string[] | undefined): string | null {
  const item = Array.isArray(value) ? value[0] : value;
  return typeof item === "string" ? item : null;
}

const legend: { label: MessageKey; swatch: string }[] = [
  { label: "calendar.legendBooked", swatch: "bg-primary-tint border-primary-tint" },
  { label: "calendar.legendBlocked", swatch: "bg-surface-subtle border-border" },
  { label: "calendar.legendOpen", swatch: "bg-surface border-border" },
];

/** Handoff 03.1 Calendar: one listing, one month. */
export default async function CalendarPage({ searchParams }: PageProps<"/[lang]/host/calendar">) {
  const params = await searchParams;
  const listing = first(params.listing);
  const monthParam = first(params.month);
  const month = monthParam && isIsoMonth(monthParam) ? monthParam : null;
  const view = await withSession(() => getCalendarMonth(listing, month));
  if (!view) notFound();
  const { t, format } = await getI18n();

  const monthHref = (offset: number) => `/host/calendar?listing=${view.listingId}&month=${addMonths(view.month, offset)}`;
  const arrow = "flex size-9 items-center justify-center rounded-sm border border-border bg-surface text-ink transition-colors hover:bg-surface-subtle";

  return (
    <HostPage>
      <PageHeader
        title={format.month(view.month)}
        subtitle={t("calendar.subtitle", { listing: view.listingShortTitle })}
        actions={
          <>
            <Link href={monthHref(-1)} className={arrow} aria-label={t("calendar.previousMonth")}>
              <ChevronLeft className="size-4" />
            </Link>
            <Link href={monthHref(1)} className={arrow} aria-label={t("calendar.nextMonth")}>
              <ChevronRight className="size-4" />
            </Link>
          </>
        }
      />
      <SuggestionCard suggestion={view.assistant} className="mb-7" />
      <MonthGrid key={`${view.listingId}-${view.month}`} listingId={view.listingId} cells={view.cells} />
      <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2" aria-label={t("calendar.legend")}>
        {legend.map((item) => (
          <li key={item.label} className="flex items-center gap-2 text-[14px] text-ink-secondary">
            <span aria-hidden="true" className={`size-3.5 rounded-[3px] border ${item.swatch}`} />
            {t(item.label)}
          </li>
        ))}
      </ul>
      {view.sync ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-control border border-border bg-surface px-4 py-2.5">
          <p className="text-body text-ink-secondary">{view.sync.text}</p>
          <Link href={view.sync.link.href} className="text-body font-semibold text-primary hover:text-primary-strong">
            {view.sync.link.label}
          </Link>
        </div>
      ) : null}
    </HostPage>
  );
}
