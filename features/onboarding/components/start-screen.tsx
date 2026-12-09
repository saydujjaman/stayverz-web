"use client";

import { MessageCircle, ShieldCheck, Wallet } from "lucide-react";
import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { OnboardingAssistant as AssistantView, OnboardingStart } from "@/types/onboarding";
import { startListingAction } from "../actions";
import { OnboardingAssistant } from "./onboarding-assistant";

const HOLD_MS = 5000;
const VISIT_KEY = "stayverz.onboarding.startImage";
const trustIcons = { wallet: Wallet, shield: ShieldCheck, chat: MessageCircle } as const;

function subscribeMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Where this visit starts: the image after the one the last visit started on. */
function firstImage(count: number): number {
  try {
    const last = Number(window.localStorage.getItem(VISIT_KEY) ?? "-1");
    const next = Number.isInteger(last) ? (last + 1) % count : 0;
    window.localStorage.setItem(VISIT_KEY, String(next));
    return next;
  } catch {
    return 0;
  }
}

/**
 * The S00 image slot (DEV NOTE · S00 Welcome image): 5 s per image, 0.8 s fade,
 * pause on hover and focus, dots open an image, reduced motion shows only the first.
 */
function Carousel({ images }: { images: OnboardingStart["images"] }) {
  const t = useT();
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);
  const [index, setIndex] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState<ReadonlySet<number>>(new Set());
  const usable = images.map((_, position) => position).filter((position) => !failed.has(position));
  const current = reduced ? 0 : (index ?? 0);

  useEffect(() => {
    if (reduced || images.length < 2) return;
    const start = window.setTimeout(() => setIndex((value) => value ?? firstImage(images.length)), 0);
    return () => window.clearTimeout(start);
  }, [reduced, images.length]);

  useEffect(() => {
    if (reduced || paused || usable.length < 2) return;
    const timer = window.setTimeout(() => {
      const position = usable.indexOf(current);
      setIndex(usable[(position + 1) % usable.length] ?? 0);
    }, HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [current, paused, reduced, usable]);

  return (
    <div
      className="relative aspect-[704/600] overflow-hidden rounded-[20px] bg-border desktop:aspect-auto desktop:h-full desktop:rounded-[28px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {images.map((image, position) =>
        image.src && !failed.has(position) ? (
          <Image
            key={image.src}
            src={image.src}
            alt={position === current ? image.alt : ""}
            aria-hidden={position === current ? undefined : true}
            fill
            sizes="(min-width: 900px) 50vw, 100vw"
            priority={position === 0}
            loading={position === 0 ? undefined : "lazy"}
            onError={() => setFailed((value) => new Set([...value, position]))}
            className={cn("object-cover transition-opacity duration-[800ms] ease-in-out", position === current ? "opacity-100" : "opacity-0")}
          />
        ) : null,
      )}
      {usable.length > 1 && !reduced ? (
        <div className="absolute bottom-8 left-8 flex items-center gap-2">
          {usable.map((position) => (
            <button
              key={position}
              type="button"
              aria-label={t("onboarding.showImage", { n: position + 1, total: images.length })}
              aria-current={position === current ? "true" : undefined}
              onClick={() => setIndex(position)}
              className={cn("h-2 rounded-full bg-surface transition-all", position === current ? "w-7" : "w-2 opacity-60")}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** S00 Start: the earnings promise, three trust points and the image slot. */
export function StartScreen({ start, assistant }: { start: OnboardingStart; assistant: AssistantView }) {
  const t = useT();
  return (
    <div className="grid gap-6 px-4 pb-28 pt-2 desktop:min-h-[calc(100dvh-4rem)] desktop:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] desktop:gap-16 desktop:px-8 desktop:pb-8 desktop:pt-8">
      <div className="desktop:order-2 desktop:max-h-[895px]">
        <Carousel images={start.images} />
      </div>
      <div className="flex flex-col justify-center desktop:order-1 wide:pl-12">
        <h1 className="text-[34px] font-bold leading-[40px] tracking-[-0.03em] text-ink desktop:text-[48px] desktop:leading-[58px]">{start.estimate}</h1>
        <p className="mt-4 max-w-[540px] text-[16px] leading-7 text-ink-subtle desktop:mt-6 desktop:text-[18px]">{start.example}</p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5 desktop:mt-10">
          <form action={startListingAction}>
            <button type="submit" className="h-[60px] w-full rounded-control bg-primary px-12 text-[18px] font-semibold text-primary-foreground transition-colors hover:bg-primary-strong sm:w-auto">
              {t("onboarding.startListing")}
            </button>
          </form>
          <p className="text-center text-[16px] text-ink-subtle sm:text-left">{t("onboarding.freeToList")}</p>
        </div>
        <ul className="mt-8 grid grid-cols-1 gap-5 border-t border-border pt-8 sm:grid-cols-3 desktop:mt-14 desktop:max-w-[544px]">
          {start.trust.map((item) => {
            const Icon = trustIcons[item.icon];
            return (
              <li key={item.title} className="flex items-center gap-3 sm:block">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-tile bg-teal-tint text-teal" aria-hidden="true">
                  <Icon className="size-[18px]" />
                </span>
                <span className="sm:mt-4 sm:block">
                  <span className="block text-[16px] font-semibold text-ink">{item.title}</span>
                  <span className="block text-[14px] text-ink-subtle">{item.text}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <OnboardingAssistant step="start" view={assistant} className="bottom-6 desktop:bottom-10 desktop:right-12" />
    </div>
  );
}
