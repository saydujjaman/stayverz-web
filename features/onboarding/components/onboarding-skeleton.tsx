import { Skeleton } from "@/components/ui/skeleton";
import { getI18n } from "@/lib/i18n/server";

/** Loading layouts for Add a place, sized like the real screens. */

export async function StepSkeleton() {
  const { t } = await getI18n();
  return (
    <div role="status" aria-live="polite" className="px-4 pb-8 pt-6 desktop:px-10 desktop:pt-10">
      <span className="sr-only">{t("loading.step")}</span>
      <Skeleton className="h-6 w-36" />
      <Skeleton className="mt-4 h-8 w-64 max-w-full" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <div className="mt-8 grid gap-6 wide:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]">
        <Skeleton shape="block" className="h-72 rounded-card" />
        <Skeleton shape="block" className="h-72 rounded-card" />
      </div>
    </div>
  );
}

export async function OnboardingSkeleton() {
  const { t } = await getI18n();
  return (
    <div role="status" aria-live="polite" className="min-h-dvh bg-background">
      <span className="sr-only">{t("loading.generic")}</span>
      <div className="flex h-16 items-center justify-between px-4 desktop:px-8">
        <Skeleton className="h-7 w-7 desktop:w-32" />
        <Skeleton className="h-4 w-32" />
        <Skeleton shape="block" className="h-10 w-20 rounded-control" />
      </div>
      <div className="mx-auto max-w-[1200px] px-4 pt-8 desktop:px-8">
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="mt-4 h-4 w-96 max-w-full" />
        <div className="mt-8 grid gap-6 desktop:grid-cols-2">
          <Skeleton shape="block" className="h-64 rounded-card" />
          <Skeleton shape="block" className="h-64 rounded-card" />
        </div>
      </div>
    </div>
  );
}
