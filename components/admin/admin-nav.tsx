"use client";

import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ADMIN_NAVIGATION } from "@/config/admin-navigation";
import { hasPermission, type AdminPermission } from "@/config/admin-permissions";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";

function isActive(pathname: string, href: string, all: string[]): boolean {
  if (pathname !== href && !pathname.startsWith(`${href}/`)) return false;
  // The most specific item wins (Finance overview vs Finance › Payouts).
  return !all.some((other) => other !== href && other.startsWith(`${href}/`) && (pathname === other || pathname.startsWith(`${other}/`)));
}

export function AdminNavList({ permissions, onNavigate }: { permissions: AdminPermission[]; onNavigate?: () => void }) {
  const t = useT();
  const pathname = usePathname();
  const all = ADMIN_NAVIGATION.flatMap((group) => group.items.map((item) => item.href));
  return (
    <nav aria-label={t("admin.nav.label")} className="flex flex-col gap-4">
      {ADMIN_NAVIGATION.map((group) => {
        const items = group.items.filter((item) => hasPermission(permissions, item.permission));
        if (items.length === 0) return null;
        return (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase leading-4 tracking-[0.09em] text-ink-disabled group-data-[nav=collapsed]/shell:sr-only">{t(group.label)}</p>
            <span aria-hidden="true" className="mx-auto mb-2 hidden h-px w-6 bg-border group-data-[nav=collapsed]/shell:block" />
            <ul className="flex flex-col gap-px">
              {items.map((item) => {
                const active = isActive(pathname, item.href, all);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      title={t(item.label)}
                      // tour mark for the get-started tour (config/admin-navigation.ts); only on the sidebar copy
                      data-tour={onNavigate ? undefined : item.tour}
                      className={cn(
                        "relative flex h-9 items-center gap-3 rounded-sm px-3 text-[13.5px] font-medium transition-colors group-data-[nav=collapsed]/shell:justify-center group-data-[nav=collapsed]/shell:px-0",
                        active
                          ? "bg-surface text-ink shadow-card ring-1 ring-border/80 before:absolute before:-left-3 before:top-2 before:bottom-2 before:w-[3px] before:rounded-r-full before:bg-primary group-data-[nav=collapsed]/shell:before:hidden"
                          : "text-ink-secondary hover:bg-surface/70 hover:text-ink",
                      )}
                    >
                      <item.icon className={cn("size-[17px] shrink-0", active ? "text-primary" : "text-ink-subtle")} strokeWidth={1.85} aria-hidden="true" />
                      <span className="truncate group-data-[nav=collapsed]/shell:sr-only">{t(item.label)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

const NAV_COOKIE = "sv_admin_nav";

/** Desktop only: collapses the sidebar to an icon rail. The choice is kept in a cookie so the server renders it without a flash. */
export function SidebarToggle({ initialCollapsed }: { initialCollapsed: boolean }) {
  const t = useT();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    const root = document.getElementById("admin-sidebar");
    if (root) root.dataset.nav = next ? "collapsed" : "expanded";
    document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
  };
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={collapsed}
      aria-label={collapsed ? t("admin.nav.expand") : t("admin.nav.collapse")}
      title={collapsed ? t("admin.nav.expand") : t("admin.nav.collapse")}
      className="hidden size-9 shrink-0 items-center justify-center rounded-sm text-ink-subtle transition-colors hover:bg-surface-subtle hover:text-ink desktop:flex"
    >
      <Icon className="size-[18px]" strokeWidth={1.85} aria-hidden="true" />
    </button>
  );
}

/** Below 900 px the sidebar opens as a drawer from the menu button. */
export function AdminMobileNav({ permissions, footer }: { permissions: AdminPermission[]; footer: React.ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex size-10 items-center justify-center rounded-sm hover:bg-surface-subtle desktop:hidden" aria-label={t("admin.nav.open")} aria-expanded={open}>
        <Menu className="size-5" aria-hidden="true" />
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 desktop:hidden" role="dialog" aria-modal="true" aria-label={t("admin.nav.label")}>
          <button type="button" className="absolute inset-0 bg-overlay animate-fade-in" onClick={() => setOpen(false)} aria-label={t("admin.nav.close")} />
          <div className="absolute inset-y-0 left-0 flex w-[min(300px,86vw)] animate-fade-in flex-col bg-[var(--admin-canvas)] shadow-modal">
            <div className="flex h-14 items-center justify-between border-b border-border/70 px-4">
              <span className="text-[15px] font-semibold tracking-[-0.01em]">{t("admin.consoleName")}</span>
              <button type="button" onClick={() => setOpen(false)} className="flex size-9 items-center justify-center rounded-sm hover:bg-surface-subtle" aria-label={t("admin.nav.close")}>
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              <AdminNavList permissions={permissions} onNavigate={() => setOpen(false)} />
            </div>
            <div className="border-t border-border/70 p-3 pb-safe">{footer}</div>
          </div>
        </div>
      ) : null}
    </>
  );
}
