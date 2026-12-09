"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeItem, hostMobileTabs, hostNavigation, mobilePageTitle } from "@/config/navigation";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils/cn";

/**
 * Pieces that depend on the current path. Each comes as a static version (the
 * Suspense fallback used while prerendering) and an `Active*` version that reads
 * the pathname, so only these small parts wait on routes with request-time params.
 */

export function DesktopNav({ activeHref }: { activeHref: string | null }) {
  const t = useT();
  return (
    <nav aria-label={t("nav.hosting")} className="hidden desktop:block">
      <ul className="flex items-center gap-[3px]">
        {hostNavigation.map((item) => {
          const active = item.href === activeHref;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-[35px] items-center rounded-sm border px-[15px] text-body leading-none transition-colors",
                  active
                    ? "border-primary bg-primary-tint text-primary-strong"
                    : "border-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink",
                )}
              >
                {t(item.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function ActiveDesktopNav() {
  return <DesktopNav activeHref={activeItem(hostNavigation, usePathname())?.href ?? null} />;
}

export function MobileTabs({ activeHref }: { activeHref: string | null }) {
  const t = useT();
  return (
    <ul className="mx-auto grid h-bottom-nav max-w-xl grid-cols-5">
      {hostMobileTabs.map((item) => {
        const active = item.href === activeHref;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className="flex h-full flex-col items-center justify-center gap-1"
            >
              <item.icon className={cn("size-[22px]", active ? "text-primary" : "text-ink-subtle")} aria-hidden="true" />
              <span className={cn("text-caption", active ? "font-semibold text-primary-strong" : "text-ink-subtle")}>
                {t(item.label)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function ActiveMobileTabs() {
  return <MobileTabs activeHref={activeItem(hostMobileTabs, usePathname())?.href ?? null} />;
}

export function MobileTitle({ title }: { title: MessageKey }) {
  const t = useT();
  return <p className="min-w-0 truncate text-h3 desktop:hidden">{t(title)}</p>;
}

export function ActiveMobileTitle() {
  return <MobileTitle title={mobilePageTitle(usePathname())} />;
}
