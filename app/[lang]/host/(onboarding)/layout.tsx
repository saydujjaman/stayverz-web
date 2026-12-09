import { Suspense, type ReactNode } from "react";
import { BrandLoader } from "@/components/shared/brand-loader";
import { HostGate } from "@/features/host/components/host-gate";

/** Add a place runs full screen, with its own header instead of the dashboard frame. */
export default function HostOnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<BrandLoader />}>
      <HostGate>{children}</HostGate>
    </Suspense>
  );
}
