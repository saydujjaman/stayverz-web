"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/shared/logo";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";

export const HELP_PHONE = "tel:+8809678123456";

/** The Add a place header: logo, page name in the middle, one action on the right. */
export function OnboardingHeader({ title, action, bordered = false }: { title: ReactNode; action: ReactNode; bordered?: boolean }) {
  const t = useT();
  return (
    <header
      className={cn(
        "sticky top-0 z-30 grid h-16 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 bg-surface px-4 desktop:px-8",
        bordered && "border-b border-border",
      )}
    >
      <Logo href="/host/dashboard" className="hidden desktop:inline-flex" />
      <Link href="/host/dashboard" className="desktop:hidden" aria-label={t("onboarding.stayverzHosting")}>
        <Image src="/brand/stayverz-mark.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <p className="truncate text-center text-[14px] font-semibold text-ink">{title}</p>
      <div className="flex justify-end">{action}</div>
    </header>
  );
}

export const headerButton =
  "inline-flex h-10 items-center justify-center rounded-control border border-border bg-surface px-3 text-[14px] font-semibold text-ink transition-colors hover:bg-surface-subtle desktop:px-5 desktop:text-[16px]";

export function HelpButton() {
  const t = useT();
  return (
    <a href={HELP_PHONE} className={headerButton}>
      {t("onboarding.help")}
    </a>
  );
}
