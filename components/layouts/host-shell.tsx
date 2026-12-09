import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getI18n } from "@/lib/i18n/server";
import { Logo } from "@/components/shared/logo";
import { HOST_HOME } from "@/config/navigation";
import { AssistantAwareContent } from "@/features/assistant/components/assistant-panel";
import { AssistantButton } from "@/features/assistant/components/assistant-button";
import {
  ActiveDesktopNav,
  ActiveMobileTabs,
  ActiveMobileTitle,
  DesktopNav,
  MobileTabs,
  MobileTitle,
} from "./host-nav-links";

interface HostShellProps {
  avatar: ReactNode;
  bell: ReactNode;
  assistantPanel: ReactNode;
  children: ReactNode;
}

/** Host chrome from handoff 02.1: desktop top bar; below 900 px a compact top bar and a bottom tab bar. */
export async function HostShell({ avatar, bell, assistantPanel, children }: HostShellProps) {
  const { t } = await getI18n();
  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-sm bg-surface px-4 py-2 text-body font-medium shadow-popover focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {t("nav.skipToContent")}
      </a>

      <header className="sticky top-0 z-30 border-b border-border bg-surface desktop:border-b-0">
        <div className="relative flex h-14 items-center gap-3 px-4 desktop:h-header desktop:px-10">
          <div className="hidden desktop:block">
            <Logo href={HOST_HOME} priority />
          </div>
          <Link href={HOST_HOME} className="desktop:hidden" aria-label={t("nav.today")}>
            <Image src="/brand/stayverz-mark.svg" alt="" width={26} height={26} unoptimized />
          </Link>
          <Suspense fallback={<MobileTitle title="nav.hosting" />}>
            <ActiveMobileTitle />
          </Suspense>

          <div className="hidden min-w-0 flex-1 justify-center desktop:flex wide:absolute wide:left-[calc(50%-320px)] wide:top-1/2 wide:-translate-y-1/2">
            <Suspense fallback={<DesktopNav activeHref={null} />}>
              <ActiveDesktopNav />
            </Suspense>
          </div>

          <div className="ml-auto flex items-center gap-2 desktop:gap-0">
            <AssistantButton />
            <span className="ml-4 hidden text-body font-semibold text-ink wide:inline">{t("nav.switchToTravelling")}</span>
            <span className="desktop:ml-4">{bell}</span>
            <span className="ml-4 hidden desktop:block">{avatar}</span>
          </div>
        </div>
      </header>

      <main id="main-content" className="pb-[calc(var(--spacing-bottom-nav)+env(safe-area-inset-bottom)+24px)] desktop:pb-16">
        <AssistantAwareContent>{children}</AssistantAwareContent>
      </main>
      {assistantPanel}

      <nav aria-label={t("nav.hosting")} className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-safe desktop:hidden">
        <Suspense fallback={<MobileTabs activeHref={null} />}>
          <ActiveMobileTabs />
        </Suspense>
      </nav>
    </div>
  );
}
