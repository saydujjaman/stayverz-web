import type { ReactNode } from "react";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import { HostPage } from "@/components/host/page";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils/cn";

/*
 * Loading layouts for each host section. They reuse the real page column,
 * card sizes and gaps so content replaces them without moving the layout.
 */

async function LoadingPage({ label, children }: { label: MessageKey; children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <HostPage>
      <div role="status" aria-live="polite">
        <span className="sr-only">{t(label)}</span>
        {children}
      </div>
    </HostPage>
  );
}

function HeaderSkeleton({ back = false, actions = 0, subtitle = true }: { back?: boolean; actions?: number; subtitle?: boolean }) {
  return (
    <div className="mb-6 desktop:mb-7">
      {back ? <Skeleton className="mb-4 h-4 w-28 desktop:mb-5" /> : null}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Skeleton className="my-1 h-6 w-48 max-w-full desktop:h-7 desktop:w-64" />
          {subtitle ? <Skeleton className="mt-3 h-4 w-80 max-w-full" /> : null}
        </div>
        {actions > 0 ? (
          <div className="flex shrink-0 gap-2">
            {Array.from({ length: actions }, (_, index) => (
              <Skeleton key={index} shape="block" className="size-9 rounded-sm" />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AssistantSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-card bg-teal-tint p-4", className)}>
      <span className="block h-3 w-24 rounded-full bg-teal/15" />
      <span className="mt-3 block h-3.5 w-3/4 rounded-full bg-teal/10" />
      <span className="mt-2 block h-3.5 w-1/2 rounded-full bg-teal/10" />
    </div>
  );
}

function SectionTitleSkeleton({ action = false }: { action?: boolean }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <Skeleton className="h-4 w-36" />
      {action ? <Skeleton className="h-3.5 w-16" /> : null}
    </div>
  );
}

function StatsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 desktop:grid-cols-3 desktop:gap-4 wide:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-tile border border-border bg-surface px-4 py-[17px]">
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="mt-3 h-6 w-24" />
          <Skeleton className="mt-2.5 h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

type Lead = "icon" | "avatar" | "thumbnail" | "none";

function RowsSkeleton({ count = 3, lead = "icon", trailing = true }: { count?: number; lead?: Lead; trailing?: boolean }) {
  return (
    <div className="rounded-tile border border-border bg-surface px-4 py-[2px]">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={cn("flex min-h-[65px] items-center gap-3 py-3", index > 0 && "border-t border-border")}>
          {lead === "icon" ? <Skeleton shape="block" className="size-9 shrink-0 rounded-sm" /> : null}
          {lead === "avatar" ? <Skeleton shape="circle" className="size-9 shrink-0" /> : null}
          {lead === "thumbnail" ? <Skeleton shape="block" className="h-12 w-16 shrink-0 rounded-sm desktop:h-14 desktop:w-20" /> : null}
          <div className="min-w-0 flex-1">
            <Skeleton className="h-3.5 w-2/5 min-w-28" />
            <Skeleton className="mt-2 h-3 w-3/5 min-w-36" />
          </div>
          {trailing ? <Skeleton className="h-3.5 w-14 shrink-0" /> : null}
        </div>
      ))}
    </div>
  );
}

function Section({ children, action = false }: { children: ReactNode; action?: boolean }) {
  return (
    <div className="mt-8 desktop:mt-9">
      <SectionTitleSkeleton action={action} />
      {children}
    </div>
  );
}

function SegmentsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="mt-6 inline-flex max-w-full gap-1 overflow-hidden rounded-control bg-surface-subtle p-1">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={cn("block h-8 w-20 shrink-0 rounded-sm", index === 0 && "bg-surface")} />
      ))}
    </div>
  );
}

/** 02.1 Today: greeting, assistant note, stat tiles and booking lists. */
export function TodaySkeleton() {
  return (
    <LoadingPage label="loading.today">
      <HeaderSkeleton />
      <AssistantSkeleton />
      <div className="mt-6">
        <StatsSkeleton />
      </div>
      <Section action>
        <RowsSkeleton count={3} lead="avatar" />
      </Section>
      <Section action>
        <RowsSkeleton count={2} lead="avatar" />
      </Section>
    </LoadingPage>
  );
}

/** 03.1 Calendar: month title, arrows, the seven-column grid and its legend. */
export function CalendarSkeleton() {
  return (
    <LoadingPage label="loading.calendar">
      <HeaderSkeleton actions={2} />
      <AssistantSkeleton className="mb-7" />
      <div className="overflow-hidden rounded-tile border border-border bg-surface">
        <div className="grid grid-cols-7 border-b border-border">
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index} className="px-2 py-2.5 desktop:px-3">
              <Skeleton className="h-3 w-7" />
            </span>
          ))}
        </div>
        {Array.from({ length: 5 }, (_, week) => (
          <div key={week} className={cn("grid grid-cols-7", week > 0 && "border-t border-border")}>
            {Array.from({ length: 7 }, (_, day) => (
              <span key={day} className={cn("block h-16 px-1.5 py-1.5 desktop:h-24 desktop:px-3 desktop:py-3", day > 0 && "border-l border-border")}>
                <Skeleton className="h-3 w-4 desktop:h-3.5 desktop:w-5" />
                <Skeleton className="mt-2 h-2.5 w-8 desktop:mt-3 desktop:h-3 desktop:w-16" />
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
        {["w-16", "w-16", "w-36"].map((width, index) => (
          <span key={index} className="flex items-center gap-2">
            <Skeleton shape="block" className="size-3.5 rounded-[3px]" />
            <Skeleton className={cn("h-3", width)} />
          </span>
        ))}
      </div>
      <Skeleton shape="block" className="mt-6 h-[45px] rounded-control" />
    </LoadingPage>
  );
}

/** 06.1 Messages: conversation list beside the chat; the list alone below 900 px. */
export function MessagesSkeleton() {
  return (
    <LoadingPage label="loading.messages">
      <HeaderSkeleton />
      <AssistantSkeleton />
      <Skeleton shape="block" className="mt-6 h-[45px] rounded-control" />
      <div className="mt-6 overflow-hidden rounded-tile border border-border bg-surface desktop:grid desktop:grid-cols-[300px_minmax(0,1fr)]">
        <div className="border-border desktop:border-r">
          <div className="p-3">
            <Skeleton shape="block" className="h-9 rounded-sm" />
          </div>
          <div className="pb-2">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex gap-3 px-3 py-2.5">
                <Skeleton shape="circle" className="size-9 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-3 w-10" />
                  </div>
                  <Skeleton className="mt-2 h-3 w-full" />
                  <Skeleton className="mt-1.5 h-3 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="hidden min-h-[320px] flex-col p-4 desktop:flex desktop:px-5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-2 h-3 w-52" />
          <div className="mt-5 flex flex-1 flex-col gap-3">
            <Skeleton shape="block" className="h-11 w-3/5" />
            <Skeleton shape="block" className="ml-auto h-11 w-1/2" />
            <Skeleton shape="block" className="h-16 w-2/3" />
          </div>
          <Skeleton shape="block" className="mt-3 h-12" />
        </div>
      </div>
    </LoadingPage>
  );
}

/** 04.1 Listings: tabs, then each place with its photo and details. */
export function ListingsSkeleton() {
  return (
    <LoadingPage label="loading.listings">
      <HeaderSkeleton actions={1} />
      <SegmentsSkeleton count={3} />
      <Section>
        <RowsSkeleton count={4} lead="thumbnail" />
      </Section>
    </LoadingPage>
  );
}

/** 05.1 Reservations: status filters and guest rows. */
export function ReservationsSkeleton() {
  return (
    <LoadingPage label="loading.reservations">
      <HeaderSkeleton />
      <SegmentsSkeleton count={4} />
      <Section>
        <RowsSkeleton count={5} lead="avatar" />
      </Section>
    </LoadingPage>
  );
}

/** 07.1 Earnings: balance tiles, payouts and statements. */
export function EarningsSkeleton() {
  return (
    <LoadingPage label="loading.earnings">
      <HeaderSkeleton />
      <SegmentsSkeleton count={4} />
      <div className="mt-6">
        <StatsSkeleton count={3} />
      </div>
      <Section action>
        <RowsSkeleton count={4} lead="none" />
      </Section>
    </LoadingPage>
  );
}

/** 08.1 Account: profile card and settings rows. */
export function AccountSkeleton() {
  return (
    <LoadingPage label="loading.account">
      <HeaderSkeleton />
      <div className="flex items-center gap-4 rounded-tile border border-border bg-surface p-4">
        <Skeleton shape="circle" className="size-14 shrink-0" />
        <div className="min-w-0 flex-1">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-2 h-3 w-56 max-w-full" />
        </div>
      </div>
      <Section>
        <RowsSkeleton count={5} lead="icon" trailing={false} />
      </Section>
    </LoadingPage>
  );
}

/** Notifications list (the bell's full page below 900 px). */
export function NotificationsSkeleton() {
  return (
    <LoadingPage label="loading.notifications">
      <HeaderSkeleton subtitle={false} />
      <RowsSkeleton count={5} lead="icon" trailing={false} />
    </LoadingPage>
  );
}

/** Detail and form screens: back link, title, a few rows and fields. */
export function DetailSkeleton() {
  return (
    <LoadingPage label="loading.generic">
      <HeaderSkeleton back />
      <RowsSkeleton count={3} lead="icon" />
      <Section>
        <div className="grid gap-3 desktop:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="rounded-control border border-border bg-surface px-4 py-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-2.5 h-4 w-2/3" />
            </div>
          ))}
        </div>
      </Section>
      <div className="mt-8 flex justify-end gap-3">
        <Skeleton shape="block" className="h-[42px] w-24 rounded-control" />
        <Skeleton shape="block" className="h-[42px] w-32 rounded-control" />
      </div>
    </LoadingPage>
  );
}
