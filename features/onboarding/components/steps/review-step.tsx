"use client";

import { CircleAlert, Clock, Globe, ImageIcon, ShieldCheck, Wallet, Zap } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/client";
import { priceOf } from "@/lib/onboarding/pricing";
import type { OnboardingAssistant, OnboardingStep } from "@/types/onboarding";
import { useOnboarding } from "../onboarding-context";
import { StepFrame } from "../step-frame";
import { CheckCircle, CountBadge, StatusPill } from "../ui";

const defaultIcons = { booking: Zap, time: Clock, rules: ShieldCheck, extras: Wallet } as const;

/** S6 Review and publish. */
export function ReviewStep({ assistant }: { assistant: OnboardingAssistant }) {
  const { draft, values, errors, goTo } = useOnboarding();
  const { t, format } = useI18n();
  const n = format.number;
  const count = (name: string) => values.counters.find((item) => item.name === name)?.value ?? 0;
  const photos = draft.photos.rooms.reduce((total, room) => total + room.photos.length, 0);
  const base = draft.pricing.categories[0];
  const price = base ? priceOf(values, base.id) : 0;
  const discountsOn = values.discounts.filter((item) => item.enabled).length;
  const typeLabel = draft.place.homeTypes.find((item) => item.value === values.placeType)?.label ?? t("reviewStep.placeFallback");
  const hotelType = draft.hotel.propertyTypes.find((item) => item.value === values.hotel.propertyType)?.label ?? t("reviewStep.hotelFallback");
  const generator = draft.amenities.generator.options.find((item) => item.value === values.generatorCover);
  const rooms = values.roomTypes.reduce((total, room) => total + room.rooms, 0);
  const amenityCount = values.amenities.length + values.customAmenities.length;
  const allDocuments = draft.verify.documents.every((item) => item.uploaded);
  const hotel = values.kind === "hotel";
  const title = hotel ? values.hotel.name : values.title;

  const sections: { step: OnboardingStep; title: string; summary: string }[] = [
    {
      step: "place",
      title: t("reviewStep.place"),
      summary: hotel
        ? `${hotelType} · ${values.area} · ${t("reviewStep.roomsLine", { types: n(values.roomTypes.length), rooms: n(rooms) })}`
        : `${typeLabel} · ${values.area} · ${t("reviewStep.homeShort", { guests: n(count("guests")), bedrooms: n(count("bedrooms")) })}`,
    },
    {
      step: "amenities",
      title: t("reviewStep.amenities"),
      summary: [t("reviewStep.amenityCount", { count: n(amenityCount) }), generator ? t("reviewStep.generator", { value: generator.label.toLowerCase() }) : null].filter(Boolean).join(" · "),
    },
    { step: "photos", title: t("photosStep.title"), summary: `${t("photosStep.count", { count: n(photos) })} · ${values.title.trim() && values.description.trim() ? t("reviewStep.textReady") : t("reviewStep.textMissing")}` },
    { step: "pricing", title: t("pricingStep.title"), summary: t("reviewStep.priceSummary", { price: format.money(price), count: n(discountsOn) }) },
    { step: "verify", title: t("verifyStep.title"), summary: allDocuments ? t("reviewStep.documentsDone") : t("reviewStep.documentsMissing") },
  ];

  const { score, scoreLabel, scoreNote, task, defaults } = draft.review;

  return (
    <StepFrame
      step="review"
      title={t("reviewStep.title")}
      subtitle={t("reviewStep.subtitle")}
      assistant={assistant}
      footerNote={t("reviewStep.terms")}
    >
      <div className="grid gap-6 wide:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="flex flex-col gap-5 rounded-card border border-border bg-surface p-4 sm:flex-row desktop:p-5">
            <div className="flex h-44 shrink-0 flex-col items-center justify-center gap-1.5 rounded-tile bg-border/80 text-small text-ink-secondary sm:h-[232px] sm:w-[232px]">
              <ImageIcon className="size-[18px]" aria-hidden="true" />
              {t("reviewStep.cover", { name: draft.photos.rooms.find((room) => room.photos.some((item) => item.cover))?.name.toLowerCase() ?? t("reviewStep.addPhoto") })}
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <h2 className="text-[18px] font-semibold leading-[26px] text-ink">{title}</h2>
              <p className="mt-1.5 text-body text-ink-subtle">{values.area}</p>
              <p className="mt-1.5 text-body text-ink-subtle">
                {hotel ? t("reviewStep.roomsLine", { types: n(values.roomTypes.length), rooms: n(rooms) }) : t("reviewStep.homeLine", { guests: n(count("guests")), bedrooms: n(count("bedrooms")), bathrooms: n(count("bathrooms")) })}
              </p>
              <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-4">
                <p>
                  <span className="block text-[20px] font-bold text-ink">{format.money(price)}</span>
                  <span className="text-[14px] text-ink-subtle">{t("reviewStep.aNight")}</span>
                </p>
                <button type="button" onClick={() => goTo("photos")} className="h-10 rounded-control border border-border px-4 text-[14px] font-semibold text-ink hover:bg-surface-subtle">
                  {t("reviewStep.preview")}
                </button>
              </div>
            </div>
          </section>
          <ul className="rounded-card border border-border bg-surface px-4 py-1 desktop:px-5">
            {sections.map((section, index) => (
              <li key={section.step} className={index > 0 ? "border-t border-border" : undefined}>
                <div className="flex items-center gap-3.5 py-3.5">
                  {errors[section.step] ? <CircleAlert className="size-6 shrink-0 text-danger" aria-hidden="true" /> : <CheckCircle />}
                  <span className="min-w-0 flex-1">
                    <span className="block text-body text-ink">{section.title}</span>
                    <span className={errors[section.step] ? "block text-small text-danger" : "block text-small text-ink-subtle"}>{errors[section.step] ?? section.summary}</span>
                  </span>
                  <button type="button" onClick={() => goTo(section.step)} className="shrink-0 text-body font-semibold text-primary hover:text-primary-strong">
                    {t("reviewStep.edit")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-6">
          <section className="rounded-card bg-surface-subtle p-4">
            <div className="flex items-center gap-2">
              <h2 className="text-[16px] font-semibold text-ink">{t("reviewStep.score")}</h2>
              <StatusPill tone="success">{scoreLabel}</StatusPill>
              <p className="ml-auto">
                <span className="text-[26px] font-bold text-success">{n(score)}</span>
                <span className="text-[14px] text-ink-subtle">{t("reviewStep.outOf", { max: n(100) })}</span>
              </p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-label={t("reviewStep.score")} aria-valuenow={score} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-teal" style={{ width: `${score}%` }} />
            </div>
            <p className="mt-3 text-[14px] text-ink-subtle">{scoreNote}</p>
            {task ? (
              <div className="mt-3 flex items-center gap-3 rounded-tile bg-surface p-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-primary-tint text-primary" aria-hidden="true">
                  <Globe className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] text-ink">{task.title}</span>
                  <span className="block text-small font-semibold text-primary">{task.points}</span>
                </span>
                <button type="button" onClick={() => goTo(task.step)} className="h-10 shrink-0 rounded-control border border-border px-5 text-[14px] font-semibold text-ink hover:bg-surface-subtle">
                  {t("reviewStep.check")}
                </button>
              </div>
            ) : null}
          </section>
          <section className="rounded-card border border-border bg-surface p-4 desktop:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-h3 text-ink">{t("reviewStep.defaults")}</h2>
              <CountBadge>{t("reviewStep.optional")}</CountBadge>
            </div>
            <p className="mt-2 text-[14px] text-ink-subtle">{t("reviewStep.defaultsNote")}</p>
            <ul className="mt-4 space-y-4">
              {defaults.map((item) => {
                const Icon = defaultIcons[item.icon];
                return (
                  <li key={item.id} className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-surface-subtle text-ink-secondary" aria-hidden="true">
                      <Icon className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-body text-ink">{item.title}</span>
                      <span className="block text-small text-ink-subtle">{item.value}</span>
                    </span>
                    <Link href={item.href} className="shrink-0 text-body font-semibold text-primary hover:text-primary-strong">
                      {t("reviewStep.change")}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
      <p className="mt-6 text-small text-ink-subtle desktop:hidden">{t("reviewStep.terms")}</p>
    </StepFrame>
  );
}
