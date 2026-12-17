"use client";

/*
 * File: components/admin/admin-nav.tsx — the admin sidebar (desktop rail and mobile drawer).
 *
 * Web Sprint 17 (redesign): groups as in the design, items that open to show their sub-pages (Bookings,
 * Messages, Finance & invoices …; an item opens by itself when one of its pages is open), and a small number next
 * to items where work waits (Verification, Listings, Messages, StayCare, Approvals; from the server: `counts`).
 * Links may carry a filter in the address (Verification = /admin/users?verification=pending): such a link is the
 * current one only when the address has that filter, so Users and Verification are never both highlighted.
 * The menu itself is config/admin-navigation.ts.
 */
import { ChevronDown, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ADMIN_NAVIGATION, type AdminNavItem } from "@/config/admin-navigation";
import { hasPermission, type AdminPermission } from "@/config/admin-permissions";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { NavCountKey } from "@/services/stayverz/nav";

export type NavCounts = Partial<Record<NavCountKey, number | null>>;

/** Does this link point at the current page? Path match, plus every filter the link carries. */
function matches(pathname: string, params: URLSearchParams, href: string): boolean {
  const [path, query] = href.split("?");
  if (pathname !== path && !pathname.startsWith(`${path}/`)) return false;
  if (!query) return true;
  return [...new URLSearchParams(query)].every(([k, v]) => params.get(k) === v);
}

/** How specific a link is: longer paths and filters win (Finance overview vs Finance › Payouts; Users vs Verification). */
const weight = (href: string) => href.split("?")[0].length + (href.includes("?") ? 1000 : 0);

/** The one current link among all the menu's links (the most specific that matches), or null. */
function currentHref(pathname: string, params: URLSearchParams, all: string[]): string | null {
  return all.filter((href) => matches(pathname, params, href)).sort((a, b) => weight(b) - weight(a))[0] ?? null;
}

/** A small number of waiting items ("99+" above 99); nothing when there is nothing to do. */
function CountBadge({ value, compact }: { value: number | null | undefined; compact?: boolean }) {
  if (!value) return null;
  if (compact) return <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary" />;
  return <span className="ml-auto shrink-0 rounded-full bg-primary-tint px-1.5 py-px text-[11px] font-semibold tabular-nums text-primary-strong">{value > 99 ? "99+" : value}</span>;
}

export function AdminNavList({ permissions, counts = {}, onNavigate }: { permissions: AdminPermission[]; counts?: NavCounts; onNavigate?: () => void }) {
  const t = useT();
  const pathname = usePathname();
  const params = useSearchParams();
  // parents opened or closed by hand; otherwise a parent is open when one of its pages is the current one
  const [manual, setManual] = useState<Record<string, boolean>>({});

  const visibleChildren = (item: AdminNavItem) => (item.children ?? []).filter((c) => hasPermission(permissions, c.permission));
  const all = ADMIN_NAVIGATION.flatMap((g) => g.items.flatMap((i) => [i.href, ...visibleChildren(i).map((c) => c.href)]));
  const current = currentHref(pathname, new URLSearchParams(params.toString()), all);

  const linkClass = (active: boolean) =>
    cn(
      "relative flex h-9 items-center gap-3 rounded-sm px-3 text-[13.5px] font-medium transition-colors group-data-[nav=collapsed]/shell:justify-center group-data-[nav=collapsed]/shell:px-0",
      active
        ? "bg-primary-tint/70 text-primary-strong group-data-[nav=collapsed]/shell:bg-surface"
        : "text-ink-secondary hover:bg-surface/70 hover:text-ink",
    );

  return (
    <nav aria-label={t("admin.nav.label")} className="flex flex-col gap-4">
      {ADMIN_NAVIGATION.map((group, index) => {
        const items = group.items.filter((item) => hasPermission(permissions, item.permission));
        if (items.length === 0) return null;
        return (
          <div key={group.label ?? `top-${index}`}>
            {group.label ? (
              <>
                <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase leading-4 tracking-[0.09em] text-ink-disabled group-data-[nav=collapsed]/shell:sr-only">{t(group.label)}</p>
                <span aria-hidden="true" className="mx-auto mb-2 hidden h-px w-6 bg-border group-data-[nav=collapsed]/shell:block" />
              </>
            ) : null}
            <ul className="flex flex-col gap-px">
              {items.map((item) => {
                const children = visibleChildren(item);
                const count = item.count ? counts[item.count] : null;
                const childActive = children.some((c) => c.href === current);
                const active = item.href === current && !children.length;
                const icon = <item.icon className={cn("size-[17px] shrink-0", active || childActive ? "text-primary" : "text-ink-subtle")} strokeWidth={1.85} aria-hidden="true" />;

                if (!children.length) {
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        title={t(item.label)}
                        // tour mark for the get-started tour; only on the sidebar copy
                        data-tour={onNavigate ? undefined : item.tour}
                        className={linkClass(active)}
                      >
                        {icon}
                        <span className="truncate group-data-[nav=collapsed]/shell:sr-only">{t(item.label)}</span>
                        <span className="contents group-data-[nav=collapsed]/shell:hidden"><CountBadge value={count} /></span>
                        <span className="hidden group-data-[nav=collapsed]/shell:contents"><CountBadge value={count} compact /></span>
                      </Link>
                    </li>
                  );
                }

                // an item with sub-pages: a button that opens them (on the icon rail: a link to the first page)
                const open = manual[item.href] ?? childActive;
                const listId = `nav-${item.href.replace(/[^a-z0-9]+/gi, "-")}`;
                return (
                  <li key={item.href}>
                    <Link href={item.href} onClick={onNavigate} title={t(item.label)} className={cn(linkClass(childActive), "hidden group-data-[nav=collapsed]/shell:flex")}>
                      {icon}
                      <span className="sr-only">{t(item.label)}</span>
                      <CountBadge value={count} compact />
                    </Link>
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={listId}
                      data-tour={onNavigate ? undefined : item.tour}
                      onClick={() => setManual((m) => ({ ...m, [item.href]: !open }))}
                      className={cn(linkClass(false), "w-full text-left group-data-[nav=collapsed]/shell:hidden", childActive && "text-ink")}
                    >
                      {icon}
                      <span className="truncate">{t(item.label)}</span>
                      <CountBadge value={count} />
                      <ChevronDown className={cn("size-4 shrink-0 text-ink-subtle transition-transform", !count && "ml-auto", open && "rotate-180")} aria-hidden="true" />
                    </button>
                    {open ? (
                      <ul id={listId} className="mb-1 ml-[22px] mt-px flex flex-col gap-px border-l border-border/80 pl-2 group-data-[nav=collapsed]/shell:hidden">
                        {children.map((c) => {
                          const on = c.href === current;
                          return (
                            <li key={c.href}>
                              <Link href={c.href} onClick={onNavigate} aria-current={on ? "page" : undefined} className={cn("flex h-8 items-center rounded-sm px-2.5 text-[13px] transition-colors", on ? "bg-primary-tint/70 font-semibold text-primary-strong" : "text-ink-secondary hover:bg-surface/70 hover:text-ink")}>
                                <span className="truncate">{t(c.label)}</span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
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
export function AdminMobileNav({ permissions, counts, footer }: { permissions: AdminPermission[]; counts?: NavCounts; footer: React.ReactNode }) {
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
              <AdminNavList permissions={permissions} counts={counts} onNavigate={() => setOpen(false)} />
            </div>
            <div className="border-t border-border/70 p-3 pb-safe">{footer}</div>
          </div>
        </div>
      ) : null}
    </>
  );
}
