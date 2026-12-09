"use client";

import { Mail, Search } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { PublicBranding } from "@/types/branding";

/*
 * Live previews of the branding draft: how the header, footer, browser tab,
 * home-screen icon, splash screen and email header will look. They render
 * the draft in the console only; nothing here touches the public site.
 */

/* eslint-disable @next/next/no-img-element -- previews of uploaded brand files at their real size */

function Frame({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <figure className={cn("grid content-start gap-2", className)}>
      <figcaption className="text-caption font-medium text-ink-subtle">{label}</figcaption>
      {children}
    </figure>
  );
}

export function BrandPreviews({ brand }: { brand: PublicBranding }) {
  const t = useT();
  const button = (label: string) => (
    <span className="inline-flex h-9 items-center rounded-control px-4 text-small font-semibold text-white" style={{ background: brand.colors.primary }}>{label}</span>
  );
  return (
    <div className="@container grid gap-6">
      <Frame label={t("branding.preview.desktopHeader")}>
        <div className="flex h-16 items-center gap-6 rounded-tile border border-border bg-white px-5">
          <img src={brand.logo} alt={brand.displayName} className="h-7 w-auto max-w-[180px] object-contain object-left" />
          <span className="hidden flex-1 items-center gap-2 rounded-full border border-border px-4 py-2 text-small text-ink-subtle @2xl:flex"><Search className="size-4" aria-hidden="true" />{t("branding.preview.search")}</span>
          <span className="ml-auto hidden text-small font-medium @md:inline" style={{ color: brand.colors.primary }}>{t("branding.preview.becomeHost")}</span>
          {button(t("branding.preview.signIn"))}
        </div>
      </Frame>
      <div className="grid gap-6 @xl:grid-cols-[220px_minmax(0,1fr)]">
        <Frame label={t("branding.preview.mobileHeader")}>
          <div className="overflow-hidden rounded-[22px] border-4 border-ink/80 bg-white">
            <div className="flex h-12 items-center justify-between border-b border-border px-3">
              <img src={brand.logoCompact} alt="" className="size-7 object-contain" />
              <span className="text-small font-semibold text-ink">{brand.shortName}</span>
              <span className="size-7 rounded-full" style={{ background: brand.colors.secondary }} aria-hidden="true" />
            </div>
            <div className="grid gap-2 p-3">
              <span className="h-20 rounded-tile bg-surface-subtle" aria-hidden="true" />
              <span className="inline-flex h-9 items-center justify-center rounded-control text-small font-semibold text-white" style={{ background: brand.colors.primary }}>{t("branding.preview.book")}</span>
              <span className="inline-flex w-fit rounded-[5px] px-2 py-0.5 text-caption font-medium text-white" style={{ background: brand.colors.accent }}>{t("admin.status.verified")}</span>
            </div>
          </div>
        </Frame>
        <Frame label={t("branding.preview.footer")}>
          <div className="grid gap-4 rounded-tile bg-[#171717] p-5 text-white">
            <img src={brand.logoReversed} alt={brand.displayName} className="h-7 w-auto max-w-[180px] object-contain object-left" />
            <div className="grid grid-cols-3 gap-3 text-caption text-white/70">
              <span>{t("branding.preview.about")}</span>
              <span>{t("branding.preview.help")}</span>
              <span>{t("branding.preview.terms")}</span>
            </div>
            <p className="text-caption text-white/60">© 2026 {brand.displayName}</p>
          </div>
        </Frame>
      </div>
      <div className="grid gap-6 @lg:grid-cols-3">
        <Frame label={t("branding.preview.browserTab")}>
          <div className="rounded-tile bg-[#dee1e6] px-2 pt-2">
            <div className="flex h-9 max-w-[220px] items-center gap-2 rounded-t-[10px] bg-white px-3">
              <img src={brand.favicon.url} alt="" className="size-4 object-contain" />
              <span className="truncate text-caption text-ink">{brand.displayName}</span>
            </div>
          </div>
        </Frame>
        <Frame label={t("branding.preview.homeScreen")}>
          <div className="grid h-[104px] place-items-center rounded-tile bg-gradient-to-br from-[#2b3a55] to-[#55607a]">
            <span className="grid justify-items-center gap-1">
              <img src={brand.pwaIcon.url} alt="" className="size-14 rounded-[14px] object-cover shadow-card" />
              <span className="max-w-[90px] truncate text-caption text-white">{brand.shortName}</span>
            </span>
          </div>
        </Frame>
        <Frame label={t("branding.preview.splash")}>
          <div className="grid h-[104px] place-items-center rounded-tile border border-border bg-white">
            <img src={brand.splashLogo} alt="" className="h-8 w-auto max-w-[70%] object-contain" />
          </div>
        </Frame>
      </div>
      <Frame label={t("branding.preview.email")}>
        <div className="overflow-hidden rounded-tile border border-border bg-[#f4f5f6]">
          <div className="flex items-center gap-2 border-b border-border bg-white px-4 py-2 text-caption text-ink-subtle"><Mail className="size-3.5" aria-hidden="true" />{t("branding.preview.emailFrom", { name: brand.displayName })}</div>
          <div className="mx-auto my-4 max-w-[480px] rounded-tile bg-white">
            <div className="border-b-4 px-6 py-4" style={{ borderColor: brand.colors.primary }}>
              <img src={brand.email.logo} alt={brand.displayName} className="h-7 w-auto object-contain" />
            </div>
            <div className="grid gap-3 px-6 py-5 text-small text-ink-secondary">
              <p className="font-semibold text-ink">{t("branding.preview.emailTitle")}</p>
              <p>{t("branding.preview.emailBody")}</p>
              {button(t("branding.preview.emailButton"))}
            </div>
          </div>
        </div>
      </Frame>
    </div>
  );
}
