"use client";

import Image from "next/image";
import Link from "next/link";
import { useBranding } from "@/lib/branding/client";
import { cn } from "@/lib/utils/cn";

interface LogoProps {
  href?: string;
  className?: string;
  priority?: boolean;
  /** `reversed` for dark backgrounds, `compact` for the square mark. */
  variant?: "default" | "reversed" | "compact";
}

/**
 * The header lockup from the client's design (orange mark with the STAYVERZ
 * wordmark). The file comes from the published branding (Settings → Branding
 * & Identity); the Stayverz files are the defaults.
 */
export function Logo({ href = "/", className, priority = false, variant = "default" }: LogoProps) {
  const branding = useBranding();
  const src = variant === "reversed" ? branding.logoReversed : variant === "compact" ? branding.logoCompact : branding.logo;
  const compact = variant === "compact";
  return (
    <Link href={href} className={cn("inline-flex shrink-0 items-center rounded-md", className)}>
      <Image src={src} alt={branding.displayName} width={compact ? 28 : 125} height={28} priority={priority} unoptimized className={compact ? "size-7 object-contain" : "h-7 w-auto max-w-[180px] object-contain object-left"} />
    </Link>
  );
}
