"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { ContentLocale } from "@/types/cms";
import type { PromoDevice, PromoEventType, PublicPromoBanner, PublicPromoSlot } from "@/types/promo";

const MOBILE_QUERY = "(max-width: 899px)";
const SESSION_KEY = "stayverz.promo.session";
const ENDPOINT = "/promo/events";
const VISIBLE_MS = 1000;

interface QueuedEvent {
  type: PromoEventType;
  bannerId: string;
  placement: string;
  sessionId: string;
  device: PromoDevice;
  locale: ContentLocale;
}

const queue: QueuedEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function sessionId(): string {
  try {
    const stored = window.sessionStorage.getItem(SESSION_KEY);
    if (stored) return stored;
    const created = window.crypto.randomUUID();
    window.sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return "anonymous";
  }
}

function flush(): void {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
  if (!queue.length) return;
  const body = JSON.stringify({ events: queue.splice(0, queue.length) });
  const sent = typeof navigator.sendBeacon === "function" && navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }));
  if (!sent) void fetch(ENDPOINT, { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => undefined);
}

function track(event: Omit<QueuedEvent, "sessionId" | "device">, now = false): void {
  queue.push({ ...event, sessionId: sessionId(), device: window.matchMedia(MOBILE_QUERY).matches ? "mobile" : "desktop" });
  if (now || queue.length >= 20) flush();
  else if (!flushTimer) flushTimer = setTimeout(flush, 3000);
}

if (typeof window !== "undefined") window.addEventListener("pagehide", flush);

/**
 * Shows the live banners of one placement. Priority placements show the first
 * banner; rotation placements cycle (paused on hover/focus and for reduced
 * motion). An impression counts once the banner has been at least half visible
 * for a second; the server also de-duplicates per session.
 */
export function PromoCarousel({ slot, locale, priority, className }: { slot: PublicPromoSlot; locale: ContentLocale; priority: boolean; className?: string }) {
  const t = useT();
  const { placement, banners } = slot;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const root = useRef<HTMLElement>(null);
  const seen = useRef(new Set<string>());
  const rotating = placement.mode === "rotation" && banners.length > 1;
  const current = banners[index % banners.length];

  useEffect(() => {
    if (!rotating || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((value) => (value + 1) % banners.length), placement.rotationSeconds * 1000);
    return () => clearInterval(timer);
  }, [rotating, paused, banners.length, placement.rotationSeconds]);

  useEffect(() => {
    const element = root.current;
    if (!element || seen.current.has(current.id) || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && entry.intersectionRatio >= 0.5) {
          timer ??= setTimeout(() => {
            seen.current.add(current.id);
            track({ type: "impression", bannerId: current.id, placement: placement.key, locale });
            observer.disconnect();
          }, VISIBLE_MS);
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: [0, 0.5] },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [current.id, placement.key, locale]);

  const ratio = (width: number, height: number) => `${width} / ${height}`;
  const style = { "--promo-desktop": ratio(placement.desktopWidth, placement.desktopHeight), "--promo-mobile": ratio(placement.mobileWidth, placement.mobileHeight) } as CSSProperties;
  const devices = placement.devices;
  const visibility = devices.includes("desktop") && devices.includes("mobile") ? "" : devices.includes("desktop") ? "max-desktop:hidden" : "desktop:hidden";

  return (
    <section
      ref={root}
      aria-roledescription={rotating ? "carousel" : undefined}
      aria-label={t("promo.public.label")}
      className={cn("relative overflow-hidden rounded-card bg-surface-subtle [aspect-ratio:var(--promo-mobile)] desktop:[aspect-ratio:var(--promo-desktop)]", visibility, className)}
      style={style}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <BannerView key={current.id} banner={current} priority={priority && index === 0} onClick={() => track({ type: "click", bannerId: current.id, placement: placement.key, locale }, true)} />
      {rotating ? (
        <div className="absolute right-3 bottom-3 flex gap-1.5">
          <button type="button" className="grid size-8 place-items-center rounded-full bg-white/85 text-ink shadow-card" aria-label={t("promo.public.previous")} onClick={() => setIndex((value) => (value - 1 + banners.length) % banners.length)}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <button type="button" className="grid size-8 place-items-center rounded-full bg-white/85 text-ink shadow-card" aria-label={t("promo.public.next")} onClick={() => setIndex((value) => (value + 1) % banners.length)}>
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </section>
  );
}

function BannerView({ banner, priority, onClick }: { banner: PublicPromoBanner; priority: boolean; onClick: () => void }) {
  const external = banner.ctaUrl.startsWith("https://");
  const image = (
    <picture>
      {banner.mobileImage ? <source media={MOBILE_QUERY} srcSet={banner.mobileImage.url} /> : null}
      <img
        src={banner.desktopImage.url}
        alt={banner.title ? "" : banner.alt}
        width={banner.desktopImage.width || undefined}
        height={banner.desktopImage.height || undefined}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className="absolute inset-0 size-full object-cover"
      />
    </picture>
  );
  const text = banner.title ? (
    <div className="absolute inset-0 flex flex-col justify-end gap-1 bg-gradient-to-t from-black/60 via-black/20 to-transparent p-5 text-white desktop:p-8">
      <p className="text-[20px] leading-tight font-semibold desktop:text-[28px]">{banner.title}</p>
      {banner.subtitle ? <p className="max-w-xl text-small text-white/90 desktop:text-body">{banner.subtitle}</p> : null}
      {banner.ctaLabel ? <span className="mt-2 inline-flex w-fit rounded-control bg-white px-4 py-2 text-small font-semibold text-ink">{banner.ctaLabel}</span> : null}
    </div>
  ) : null;
  if (!banner.ctaUrl) {
    return (
      <div className="absolute inset-0">
        {image}
        {text}
      </div>
    );
  }
  return (
    <a href={banner.ctaUrl} onClick={onClick} className="absolute inset-0 block focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white" {...(external ? { target: "_blank", rel: "noopener sponsored" } : {})} aria-label={banner.title ? undefined : banner.alt || banner.ctaLabel || undefined}>
      {image}
      {text}
    </a>
  );
}
