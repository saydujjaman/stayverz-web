import { Suspense, type ReactNode } from "react";
import { HostShell } from "@/components/layouts/host-shell";
import { BrandLoader } from "@/components/shared/brand-loader";
import { HostAssistantPanel } from "@/features/assistant/components/host-assistant-panel";
import { HostAvatar } from "@/features/host/components/host-avatar";
import { HostGate } from "@/features/host/components/host-gate";
import { HostNotifications } from "@/features/notifications/components/host-notifications";

/** The dashboard frame: top bar, mobile tabs, bell, avatar and Assistant. */
export default function HostDashboardLayout({ children }: { children: ReactNode }) {
  return (
    <HostShell
      bell={
        <Suspense fallback={<span aria-hidden="true" className="block size-9" />}>
          <HostNotifications />
        </Suspense>
      }
      avatar={
        <Suspense fallback={<span aria-hidden="true" className="block size-9 rounded-full bg-surface-subtle" />}>
          <HostAvatar />
        </Suspense>
      }
      assistantPanel={
        <Suspense fallback={null}>
          <HostAssistantPanel />
        </Suspense>
      }
    >
      <Suspense fallback={<BrandLoader />}>
        <HostGate>{children}</HostGate>
      </Suspense>
    </HostShell>
  );
}
