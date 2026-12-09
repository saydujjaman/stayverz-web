"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useToast } from "@/components/ui/toast";
import { useAdminSocket } from "@/hooks/use-admin-socket";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";

/**
 * Live moderation updates. With the backend connected, flagged and updated
 * conversations refresh the list as they happen. In mock mode there is no
 * realtime connection, which the badge says plainly; refresh by hand.
 */
export function LiveUpdates() {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [pending, startTransition] = useTransition();
  const refresh = () => startTransition(() => router.refresh());
  const { state, live } = useAdminSocket({
    "moderation:flagged": () => {
      notify({ tone: "info", message: t("admin.moderation.newFlag") });
      refresh();
    },
    "conversation:updated": () => refresh(),
  });
  const label = live ? t("admin.moderation.live") : state === "connecting" || state === "reconnecting" ? t("admin.moderation.connecting") : t("admin.moderation.liveOff");
  return (
    <div className="flex items-center gap-2">
      <span className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-caption font-medium", live ? "bg-success-tint text-success" : "bg-surface-subtle text-ink-secondary")} role="status">
        <span className={cn("size-2 rounded-full", live ? "bg-success-bright" : "bg-ink-disabled")} aria-hidden="true" />
        {label}
      </span>
      <button type="button" onClick={refresh} className="inline-flex h-8 items-center gap-1.5 rounded-sm px-2 text-small font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink" aria-busy={pending}>
        <RefreshCw className={cn("size-4", pending && "animate-spin")} aria-hidden="true" />
        {t("admin.moderation.refresh")}
      </button>
    </div>
  );
}
