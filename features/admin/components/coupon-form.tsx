"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckboxField, FormSection, SelectField, TextareaField, Toggle } from "@/components/admin/form-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useT } from "@/lib/i18n/client";
import type { CouponInput, OfferInput } from "@/types/admin";
import { saveCouponAction, saveOfferAction } from "../actions";
import { CATEGORY_KEYS } from "./listing-options";

type Option = { id: string; name: string };

function MultiPick({ label, options, value, onChange }: { label: string; options: Option[]; value: string[]; onChange: (value: string[]) => void }) {
  const t = useT();
  return (
    <fieldset>
      <legend className="mb-1.5 text-small font-semibold text-ink">{label}</legend>
      <div className="max-h-44 overflow-y-auto rounded-sm border border-border p-3">
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((option) => (
            <CheckboxField key={option.id} label={option.name} checked={value.includes(option.id)} onChange={(checked) => onChange(checked ? [...value, option.id] : value.filter((item) => item !== option.id))} />
          ))}
        </div>
      </div>
      <p className="mt-1.5 text-caption text-ink-subtle">{value.length ? t("admin.coupons.selectedCount", { count: value.length }) : t("admin.coupons.noneMeansAll")}</p>
    </fieldset>
  );
}

export function CouponForm({ couponId, initial, listings, hosts }: { couponId: string | null; initial: CouponInput; listings: Option[]; hosts: Option[] }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [values, setValues] = useState(initial);
  const { run, pending, error, fieldErrors } = useAction(saveCouponAction);
  const set = <K extends keyof CouponInput>(key: K, value: CouponInput[K]) => setValues((current) => ({ ...current, [key]: value }));
  const categories = CATEGORY_KEYS.map((id) => ({ id, name: t(`admin.category.${id}`) }));
  return (
    <form
      className="grid gap-6"
      onSubmit={async (event) => {
        event.preventDefault();
        const outcome = await run(couponId, values);
        if (outcome.ok) {
          notify({ tone: "success", message: t("admin.coupons.saved") });
          router.push(`/admin/coupons/${outcome.data.id}`);
          router.refresh();
        }
      }}
    >
      <FormSection title={t("admin.coupons.details")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t("admin.coupons.code")} value={values.code} onChange={(event) => set("code", event.target.value.toUpperCase().replace(/\s+/g, ""))} error={fieldErrors.code} helper={t("admin.coupons.codeHelp")} maxLength={24} />
          <SelectField label={t("admin.coupons.discountType")} value={values.type} onChange={(event) => set("type", event.target.value === "fixed" ? "fixed" : "percent")} options={[{ value: "percent", label: t("admin.coupons.percent") }, { value: "fixed", label: t("admin.coupons.fixed") }]} />
          <Input label={values.type === "percent" ? t("admin.coupons.percentValue") : t("admin.coupons.fixedValue")} type="number" min={1} value={String(values.value)} onChange={(event) => set("value", Number(event.target.value))} error={fieldErrors.value} />
          <Input label={t("admin.coupons.maxDiscount")} type="number" min={1} value={values.maxDiscount === null ? "" : String(values.maxDiscount)} onChange={(event) => set("maxDiscount", event.target.value ? Number(event.target.value) : null)} error={fieldErrors.maxDiscount} helper={t("admin.coupons.optional")} />
          <Input label={t("admin.coupons.minBooking")} type="number" min={0} value={String(values.minBookingAmount)} onChange={(event) => set("minBookingAmount", Number(event.target.value))} error={fieldErrors.minBookingAmount} />
        </div>
        <TextareaField ai="promo" label={t("admin.coupons.description")} value={values.description} onChange={(event) => set("description", event.target.value)} rows={2} error={fieldErrors.description} />
      </FormSection>
      <FormSection title={t("admin.coupons.limits")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t("admin.coupons.startsAt")} type="date" value={values.startsAt} onChange={(event) => set("startsAt", event.target.value as CouponInput["startsAt"])} error={fieldErrors.startsAt} />
          <Input label={t("admin.coupons.expiresAt")} type="date" value={values.expiresAt} onChange={(event) => set("expiresAt", event.target.value as CouponInput["expiresAt"])} error={fieldErrors.expiresAt} />
          <Input label={t("admin.coupons.usageLimit")} type="number" min={1} value={values.usageLimit === null ? "" : String(values.usageLimit)} onChange={(event) => set("usageLimit", event.target.value ? Number(event.target.value) : null)} helper={t("admin.coupons.unlimitedHelp")} error={fieldErrors.usageLimit} />
          <Input label={t("admin.coupons.perUserLimit")} type="number" min={1} value={String(values.perUserLimit)} onChange={(event) => set("perUserLimit", Number(event.target.value))} error={fieldErrors.perUserLimit} />
        </div>
        <Toggle label={t("admin.coupons.firstBookingOnly")} description={t("admin.coupons.firstBookingHelp")} checked={values.firstBookingOnly} onChange={(value) => set("firstBookingOnly", value)} />
        <Toggle label={t("admin.coupons.active")} checked={values.active} onChange={(value) => set("active", value)} />
      </FormSection>
      <FormSection title={t("admin.coupons.restrictions")} description={t("admin.coupons.restrictionsHelp")}>
        <MultiPick label={t("admin.listings.category")} options={categories} value={values.restrictions.categories} onChange={(value) => set("restrictions", { ...values.restrictions, categories: value })} />
        <MultiPick label={t("admin.nav.listings")} options={listings} value={values.restrictions.listingIds} onChange={(value) => set("restrictions", { ...values.restrictions, listingIds: value })} />
        <MultiPick label={t("admin.users.hosts")} options={hosts} value={values.restrictions.hostIds} onChange={(value) => set("restrictions", { ...values.restrictions, hostIds: value })} />
      </FormSection>
      {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
      <div>
        <Button type="submit" loading={pending}>{couponId ? t("admin.actions.saveChanges") : t("admin.coupons.create")}</Button>
      </div>
    </form>
  );
}

export function OfferForm({ offerId, initial, listings }: { offerId: string | null; initial: OfferInput; listings: Option[] }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [values, setValues] = useState(initial);
  const { run, pending, error, fieldErrors } = useAction(saveOfferAction);
  const set = <K extends keyof OfferInput>(key: K, value: OfferInput[K]) => setValues((current) => ({ ...current, [key]: value }));
  const categories = CATEGORY_KEYS.map((id) => ({ id, name: t(`admin.category.${id}`) }));
  return (
    <form
      className="grid gap-6"
      onSubmit={async (event) => {
        event.preventDefault();
        const outcome = await run(offerId, values);
        if (outcome.ok) {
          notify({ tone: "success", message: t("admin.offers.saved") });
          router.push(`/admin/offers/${outcome.data.id}`);
          router.refresh();
        }
      }}
    >
      <FormSection title={t("admin.offers.content")}>
        <Input label={t("admin.offers.offerTitle")} value={values.title} onChange={(event) => set("title", event.target.value)} error={fieldErrors.title} maxLength={90} />
        <TextareaField ai="promo" label={t("admin.coupons.description")} value={values.description} onChange={(event) => set("description", event.target.value)} rows={3} error={fieldErrors.description} />
        <Input label={t("admin.offers.banner")} value={values.bannerUrl} onChange={(event) => set("bannerUrl", event.target.value)} error={fieldErrors.bannerUrl} placeholder="https://" helper={t("admin.offers.bannerHelp")} />
        {values.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin-provided banner URL preview
          <img src={values.bannerUrl} alt="" className="aspect-[3/1] w-full rounded-tile bg-surface-subtle object-cover" />
        ) : null}
      </FormSection>
      <FormSection title={t("admin.offers.discount")}>
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label={t("admin.coupons.discountType")} value={values.discountType} onChange={(event) => set("discountType", event.target.value === "fixed" ? "fixed" : "percent")} options={[{ value: "percent", label: t("admin.coupons.percent") }, { value: "fixed", label: t("admin.coupons.fixed") }]} />
          <Input label={values.discountType === "percent" ? t("admin.coupons.percentValue") : t("admin.coupons.fixedValue")} type="number" min={1} value={String(values.discountValue)} onChange={(event) => set("discountValue", Number(event.target.value))} error={fieldErrors.discountValue} />
          <SelectField label={t("admin.offers.audience")} value={values.audience} onChange={(event) => set("audience", (["all", "new_guests", "returning_guests"] as const).find((item) => item === event.target.value) ?? "all")} options={(["all", "new_guests", "returning_guests"] as const).map((value) => ({ value, label: t(`admin.offers.audienceOption.${value}`) }))} />
          <Input label={t("admin.coupons.startsAt")} type="date" value={values.startsAt} onChange={(event) => set("startsAt", event.target.value as OfferInput["startsAt"])} error={fieldErrors.startsAt} />
          <Input label={t("admin.offers.endsAt")} type="date" value={values.endsAt} onChange={(event) => set("endsAt", event.target.value as OfferInput["endsAt"])} error={fieldErrors.endsAt} />
        </div>
        <Toggle label={t("admin.offers.featured")} description={t("admin.offers.featuredHelp")} checked={values.featured} onChange={(value) => set("featured", value)} />
        <Toggle label={t("admin.offers.enabled")} checked={values.enabled} onChange={(value) => set("enabled", value)} />
      </FormSection>
      <FormSection title={t("admin.coupons.restrictions")} description={t("admin.coupons.restrictionsHelp")}>
        <MultiPick label={t("admin.listings.category")} options={categories} value={values.categories} onChange={(value) => set("categories", value)} />
        <MultiPick label={t("admin.nav.listings")} options={listings} value={values.listingIds} onChange={(value) => set("listingIds", value)} />
      </FormSection>
      {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
      <div>
        <Button type="submit" loading={pending}>{offerId ? t("admin.actions.saveChanges") : t("admin.offers.create")}</Button>
      </div>
    </form>
  );
}
