import { Search, ShieldCheck } from "lucide-react";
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
import type { AdminProfile } from "@/types/admin";
import { AdminMobileNav, AdminNavList, SidebarToggle } from "./admin-nav";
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
          <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-ink">{t("admin.consoleName")}</p>
          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2.5">
            <GlobalSearch />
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
            <Suspense fallback={null}>
              <RoleChip />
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

async function AdminSidebar() {
  const [staff, cookieStore] = await Promise.all([requireStaff(), cookies()]);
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
        <AdminNavList permissions={staff.permissions} />
      </div>
      <div className="border-t border-border/70 p-3">
        <StaffFooter staff={staff} />
      </div>
    </aside>
  );
}

async function MobileNav() {
  const staff = await requireStaff();
  return <AdminMobileNav permissions={staff.permissions} footer={<StaffFooter staff={staff} />} />;
}

async function RoleChip() {
  const [staff, { t }] = await Promise.all([requireStaff(), getI18n()]);
  return <span className="hidden items-center rounded-full bg-surface px-2.5 py-1 text-[12px] font-medium text-ink-secondary ring-1 ring-inset ring-border wide:inline-flex">{t(ROLE_LABEL[staff.role])}</span>;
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
