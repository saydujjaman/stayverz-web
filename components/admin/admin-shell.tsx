import { CheckCircle2, Search, ShieldCheck } from "lucide-react";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Logo } from "@/components/shared/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { ADMIN_HOME } from "@/config/admin-navigation";
import { ROLE_LABEL } from "@/config/roles";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { HelpCenter } from "@/features/help/components/help-center";
import { isLiveArea, isMockData } from "@/lib/api/admin";
import { requireStaff } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { initialsOf } from "@/lib/format/text";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";
import { navStatus } from "@/services/stayverz/nav";
import type { AdminProfile } from "@/types/admin";
import { AdminMobileNav, AdminNavList, SidebarToggle, type NavCounts } from "./admin-nav";
import { GlobalSearch } from "./global-search";

const SIDEBAR_CLASS =
  "group/shell peer/nav fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-border/70 bg-[var(--admin-canvas)] transition-[width] duration-200 data-[nav=collapsed]:w-[72px] desktop:flex";

/*
 * Admin chrome: persistent sidebar from 900 px (collapsible to an icon rail), top bar with a drawer below.
 *
 * The frame and the page slot ({children}) render without waiting for the
 * session: Next.js keeps this layout mounted between admin pages, so the slot
 * has to sit outside any request-time work or no navigation could show the
 * next page's loading state. Only the parts that depend on the signed-in staff
 * member (navigation by permission, identity, role) stream in behind their own
 * boundaries, and each of them still runs the full staff and 2FA gate.
 * Every admin page runs that gate itself too (staffWith / requireStaff).
 *
 * Web Sprint 17 (redesign): the sidebar shows how much waits next to some items (counts) and the top bar shows
 * the search (⌘K / Ctrl K), the system status ("All systems normal") and the signed-in person's initials. Counts
 * and status come from one call per page (services/stayverz/nav.ts, GET /v1/admin/dashboard/nav) and stream in
 * behind their own boundaries, so a slow or failed call never holds up the page.
 */
export async function AdminShell({ children }: { children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <div className="admin-ui min-h-dvh">
      <a href="#main-content" className="sr-only z-50 rounded-sm bg-surface px-4 py-2 text-body font-medium shadow-popover focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        {t("nav.skipToContent")}
      </a>
      <Suspense fallback={<SidebarPlaceholder />}>
        <AdminSidebar />
      </Suspense>

      <div className="transition-[padding] duration-200 desktop:pl-[260px] desktop:peer-data-[nav=collapsed]/nav:pl-[72px]">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border/70 bg-surface/85 px-3 backdrop-blur-md desktop:h-16 desktop:px-8">
          <Suspense fallback={<span aria-hidden="true" className="size-10 shrink-0 desktop:hidden" />}>
            <MobileNav />
          </Suspense>
          <Link href={ADMIN_HOME} className="desktop:hidden" aria-label={t("admin.nav.dashboard")}>
            <Image src="/brand/stayverz-mark.svg" alt="" width={26} height={26} unoptimized />
          </Link>
          {/* the console name only on small screens (the sidebar shows the logo on desktop) */}
          <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-ink desktop:hidden">{t("admin.consoleName")}</p>
          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2.5 desktop:ml-0">
            {/* the search: on the left on desktop, as in the design */}
            <div className="flex min-w-0 flex-1 justify-end desktop:justify-start">
              <GlobalSearch />
            </div>
            <Suspense fallback={null}>
              <SystemStatusPill />
            </Suspense>
            <Link href="/admin/search" className="flex size-9 items-center justify-center rounded-full text-ink-secondary hover:bg-surface-subtle sm:hidden" aria-label={t("admin.search.label")}>
              <Search className="size-5" aria-hidden="true" />
            </Link>
            {/* help on every page + guided tours (Stayverz API, config/live-areas.ts → help) */}
            {/* Suspense: the help button reads the page address, which is only known when the page is requested */}
            {isLiveArea("help") ? (
              <Suspense fallback={<span aria-hidden="true" className="size-9 shrink-0" />}>
                <HelpCenter />
              </Suspense>
            ) : null}
            {isMockData() ? (
              // all sample data, or (api mode in development) only the areas not moved to the API yet
              <span className="hidden items-center gap-1.5 rounded-full bg-warning-tint px-2.5 py-1 text-[12px] font-medium text-warning ring-1 ring-inset ring-warning/15 sm:inline-flex" title={t(isLiveArea("adminAccess") ? "admin.mock.explainHybrid" : "admin.mock.explain")}>
                <span className="size-1.5 rounded-full bg-warning" aria-hidden="true" />
                {t(isLiveArea("adminAccess") ? "admin.mock.badgeHybrid" : "admin.mock.badge")}
              </span>
            ) : null}
            <Suspense fallback={<span aria-hidden="true" className="size-8 shrink-0" />}>
              <Avatar />
            </Suspense>
          </div>
        </header>
        <main id="main-content" className="mx-auto w-full max-w-[1360px] px-4 py-5 pb-16 desktop:px-8 desktop:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Same footprint as the sidebar, shown while the session resolves on a full page load. */
function SidebarPlaceholder() {
  return (
    <aside aria-busy="true" data-nav="expanded" className={SIDEBAR_CLASS}>
      <div className="flex h-16 items-center px-5">
        <Logo href={ADMIN_HOME} priority />
      </div>
      <div className="flex flex-1 flex-col gap-3 px-6 pt-4">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-3" />
        ))}
      </div>
    </aside>
  );
}

/** The sidebar counts, when the dashboard area runs on the live API (no counts otherwise). */
async function navCounts(): Promise<NavCounts> {
  return isLiveArea("adminDashboard") ? (await navStatus()).counts : {};
}

async function AdminSidebar() {
  const [staff, cookieStore, counts] = await Promise.all([requireStaff(), cookies(), navCounts()]);
  const collapsed = cookieStore.get("sv_admin_nav")?.value === "collapsed";
  return (
    <aside id="admin-sidebar" data-nav={collapsed ? "collapsed" : "expanded"} className={SIDEBAR_CLASS}>
      <div className="flex h-16 items-center justify-between gap-2 px-5 group-data-[nav=collapsed]/shell:justify-center group-data-[nav=collapsed]/shell:px-0">
        <div className="min-w-0 group-data-[nav=collapsed]/shell:hidden">
          <Logo href={ADMIN_HOME} priority />
        </div>
        <SidebarToggle initialCollapsed={collapsed} />
      </div>
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-3 pb-6 pt-2 [scrollbar-width:thin]">
        <AdminNavList permissions={staff.permissions} counts={counts} />
      </div>
      <div className="border-t border-border/70 p-3">
        <StaffFooter staff={staff} />
      </div>
    </aside>
  );
}

async function MobileNav() {
  const [staff, counts] = await Promise.all([requireStaff(), navCounts()]);
  return <AdminMobileNav permissions={staff.permissions} counts={counts} footer={<StaffFooter staff={staff} />} />;
}

/**
 * "All systems normal" (green), "Some systems are slow" (amber) or "System problem" (red); hovering shows each
 * check (database, cache, background jobs, messages waiting to be sent). Only with the live API.
 */
async function SystemStatusPill() {
  if (!isLiveArea("adminDashboard")) return null;
  const [status, { t }] = await Promise.all([navStatus(), getI18n()]);
  if (status.status === "unknown") return null;
  const tone = status.status === "normal" ? "bg-success-tint text-success ring-success/20" : status.status === "degraded" ? "bg-warning-tint text-warning ring-warning/20" : "bg-danger-tint text-danger ring-danger/20";
  const dot = status.status === "normal" ? "bg-success" : status.status === "degraded" ? "bg-warning" : "bg-danger";
  const details = status.checks.map((c) => `${c.ok ? "✓" : "✗"} ${t(`admin.systemStatus.check.${c.name}` as MessageKey)}: ${c.detail}`).join("\n");
  return (
    <span role="status" title={details} className={cn("hidden shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium ring-1 ring-inset sm:inline-flex", tone)}>
      {status.status === "normal" ? <CheckCircle2 className="size-3.5" aria-hidden="true" /> : <span className={cn("size-1.5 rounded-full", dot)} aria-hidden="true" />}
      {t(`admin.systemStatus.${status.status}` as MessageKey)}
    </span>
  );
}

/** The signed-in person's initials (top right), linking to their security page. */
async function Avatar() {
  const [staff, { t }] = await Promise.all([requireStaff(), getI18n()]);
  return (
    <Link href="/admin/security" title={`${staff.name} · ${t(ROLE_LABEL[staff.role])}`} aria-label={t("admin.security.title")} className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-tint text-[11px] font-semibold tracking-wide text-primary-strong ring-1 ring-primary/15">
      {initialsOf(staff.name)}
    </Link>
  );
}

async function StaffFooter({ staff }: { staff: AdminProfile }) {
  const { t } = await getI18n();
  const role = t(ROLE_LABEL[staff.role]);
  return (
    <div className="flex flex-col gap-2">
      <Link href="/admin/security" title={t("admin.security.title")} className="flex items-center justify-between gap-2 rounded-tile p-2 transition-colors hover:bg-surface group-data-[nav=collapsed]/shell:justify-center group-data-[nav=collapsed]/shell:p-1">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-[12px] font-semibold tracking-wide text-white ring-2 ring-surface">
            {initialsOf(staff.name)}
          </span>
          <div className="min-w-0 group-data-[nav=collapsed]/shell:sr-only">
            <p className="truncate text-[13px] font-semibold leading-5 text-ink">{staff.name}</p>
            <p className="truncate text-[12px] leading-4 text-ink-subtle">{role}</p>
          </div>
        </div>
        <ShieldCheck className="size-4 shrink-0 text-ink-subtle group-data-[nav=collapsed]/shell:hidden" strokeWidth={1.85} aria-label={t("admin.security.title")} />
      </Link>
      <div className="group-data-[nav=collapsed]/shell:hidden">
        <SignOutButton variant="secondary" className="[&_button]:h-9 [&_button]:w-full [&_button]:text-[13px]" />
      </div>
    </div>
  );
}
