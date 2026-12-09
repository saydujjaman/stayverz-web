"use client";

import { Check, TrendingUp } from "lucide-react";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { exampleQuote, nightlyQuote, priceOf } from "@/lib/onboarding/pricing";
import { cn } from "@/lib/utils/cn";
import type { OnboardingAssistant } from "@/types/onboarding";
import { useOnboarding } from "../onboarding-context";
import { StepFrame } from "../step-frame";
import { CountBadge, FieldError } from "../ui";

function digits(value: string): number {
  const cleaned = value.replace(/[^\d]/g, "").slice(0, 7);
  return cleaned ? Number(cleaned) : 0;
}

/** S4 Price and discounts. Categories, fees and discount rules come from the backend. */
export function PricingStep({ assistant }: { assistant: OnboardingAssistant }) {
  const { draft, values, update, errors } = useOnboarding();
  const { t, format } = useI18n();
  const { categories, discounts, hostFeeRate, guestFeeRate, market, estimateNights, highlightedNights, example } = draft.pricing;
  const [nights, setNights] = useState(highlightedNights);
  const base = categories[0];
  const basePrice = base ? priceOf(values, base.id) : 0;
  const quote = nightlyQuote(basePrice, hostFeeRate, guestFeeRate);
  const sample = exampleQuote(draft, values);
  const enabled = (id: string) => values.discounts.find((item) => item.id === id)?.enabled ?? false;
  const onCount = discounts.filter((item) => enabled(item.id)).length;
  const marker = market.max > market.min ? Math.min(100, Math.max(0, ((basePrice - market.min) / (market.max - market.min)) * 100)) : 50;
  const verdict = basePrice < market.min ? t("pricingStep.below") : basePrice > market.max ? t("pricingStep.above") : t("pricingStep.middle");

  const setPrice = (id: string, price: number) => update({ prices: values.prices.map((item) => (item.id === id ? { id, price } : item)) });
  const setDiscount = (id: string, value: boolean) =>
    update({ discounts: values.discounts.some((item) => item.id === id) ? values.discounts.map((item) => (item.id === id ? { id, enabled: value } : item)) : [...values.discounts, { id, enabled: value }] });

  return (
    <StepFrame step="pricing" title={t("pricingStep.title")} subtitle={t("pricingStep.subtitle")} assistant={assistant}>
      <div className="grid gap-6 wide:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <div>
            <div className="grid grid-cols-2 gap-3">
              {categories.map((category) => {
                const price = priceOf(values, category.id);
                return (
                  <label key={category.id} className={cn("block rounded-tile border bg-surface px-4 py-4 focus-within:border-primary desktop:px-5", errors[category.id] ? "border-danger" : "border-border")}>
                    <span className="block text-small text-ink-subtle">{category.label}</span>
                    <span className="mt-1 flex items-baseline gap-1.5 text-[24px] font-bold tracking-[-0.02em] text-ink desktop:text-[28px]">
                      {t("pricingStep.currency")}
                      <input
                        inputMode="numeric"
                        value={price ? price.toLocaleString("en-IN") : ""}
                        onChange={(event) => setPrice(category.id, digits(event.target.value))}
                        aria-label={category.label}
                        className="w-full min-w-0 bg-transparent outline-none"
                      />
                    </span>
                    <FieldError message={errors[category.id]} />
                  </label>
                );
              })}
            </div>
            <div className="mt-3 rounded-tile bg-teal-tint px-4 py-3">
              <p className="flex items-start gap-2 text-[14px] leading-5 text-teal-strong">
                <TrendingUp className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {`${market.text} ${verdict}`}
              </p>
              <div className="relative mt-3 h-1.5 rounded-full bg-surface" aria-hidden="true">
                <span className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal" style={{ left: `${marker}%` }} />
              </div>
            </div>
          </div>

          <div className="rounded-card border border-border bg-surface px-4 py-4 desktop:px-6 desktop:py-5">
            <dl className="text-body">
              <div className="flex justify-between gap-3 py-2.5">
                <dt className="text-ink-secondary">{t("pricingStep.yourPrice", { label: base?.shortLabel.replace(/s$/, "") ?? t("pricingStep.nightly") })}</dt>
                <dd className="text-ink">{format.money(basePrice)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-border py-2.5">
                <dt className="text-ink-secondary">{t("pricingStep.hostFee", { rate: format.percent(hostFeeRate) })}</dt>
                <dd className="text-ink">{`− ${format.money(quote.fee)}`}</dd>
              </div>
              <div className="flex justify-between gap-3 pt-3.5">
                <dt className="font-semibold text-ink">{t("pricingStep.youGet")}</dt>
                <dd className="text-[16px] font-bold text-success">{format.money(quote.youGet)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-small text-ink-subtle">{t("pricingStep.guestsPay", { amount: format.money(quote.guestPays), rate: format.percent(guestFeeRate) })}</p>
          </div>

          <div className="rounded-card bg-teal-tint p-4 desktop:p-6">
            <p className="text-body font-medium text-teal-strong">{t("pricingStep.monthLooks")}</p>
            <p className="mt-1 text-[32px] font-bold leading-10 tracking-[-0.03em] text-teal-strong desktop:text-[40px] desktop:leading-[48px]">
              {format.money(quote.youGet * nights)}
            </p>
            <p className="mt-1 text-[14px] text-ink-secondary">{t("pricingStep.afterFee", { rate: format.percent(hostFeeRate) })}</p>
            <div className="mt-5 grid grid-cols-3 gap-2 desktop:gap-3" role="radiogroup" aria-label={t("pricingStep.nightsInMonth")}>
              {estimateNights.map((count) => (
                <button
                  key={count}
                  type="button"
                  role="radio"
                  aria-checked={nights === count}
                  onClick={() => setNights(count)}
                  className={cn("rounded-tile border-2 bg-surface px-3 py-3 text-left desktop:px-4", nights === count ? "border-teal" : "border-surface")}
                >
                  <span className="block text-small text-ink-subtle">{t("pricingStep.nightsCount", { count: format.number(count) })}</span>
                  <span className="block truncate text-[14px] font-semibold text-ink desktop:text-[16px]">{format.money(quote.youGet * count)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <section className="self-start rounded-card border border-border bg-surface p-4 desktop:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-h3 text-ink">{t("pricingStep.discounts")}</h2>
            <CountBadge>{t("pricingStep.onCount", { count: format.number(onCount) })}</CountBadge>
          </div>
          <p className="mt-1 text-[14px] text-ink-subtle">{t("pricingStep.discountRule")}</p>
          <ul className="mt-4">
            {discounts.map((discount) => {
              const on = enabled(discount.id);
              return (
                <li key={discount.id}>
                  <label className="flex cursor-pointer items-center gap-3.5 py-3.5">
                    <span className="flex h-9 w-[52px] shrink-0 items-center justify-center rounded-sm border border-border text-[14px] font-semibold text-ink">{`${discount.percent}%`}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-body text-ink">{discount.title}</span>
                      <span className="block text-small text-ink-subtle">{discount.description}</span>
                    </span>
                    <input type="checkbox" checked={on} onChange={(event) => setDiscount(discount.id, event.target.checked)} className="peer sr-only" />
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-[22px] shrink-0 items-center justify-center rounded-[5px] border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-primary",
                        on ? "border-primary bg-primary text-primary-foreground" : "border-ink-disabled bg-surface",
                      )}
                    >
                      {on ? <Check className="size-3.5" strokeWidth={3} /> : null}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 rounded-tile bg-surface-subtle p-4">
            <p className="text-body font-semibold text-ink">{example.label}</p>
            <dl className="mt-2 space-y-1.5 text-[14px]">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-secondary">
                  {example.nights.map((item) => `${format.number(item.count)} ${categories.find((category) => category.id === item.categoryId)?.shortLabel ?? t("pricingStep.nights")}`).join(" + ")}
                </dt>
                <dd className="text-ink">{format.money(sample.gross)}</dd>
              </div>
              {sample.discount ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-secondary">{`${sample.discount.title} ${format.percent(sample.discount.percent / 100)}`}</dt>
                  <dd className="text-ink">{`− ${format.money(sample.off)}`}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-3 font-semibold">
                <dt className="text-ink">{t("pricingStep.afterDiscount")}</dt>
                <dd className="text-ink">{format.money(sample.net)}</dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </StepFrame>
  );
}
