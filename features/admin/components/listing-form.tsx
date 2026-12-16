"use client";

import { ArrowUp, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckboxField, FormSection, SelectField, TextareaField, Toggle } from "@/components/admin/form-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAction } from "@/hooks/use-action";
import { useT } from "@/lib/i18n/client";
import type { ListingInput, ListingPhoto } from "@/types/admin";
import { createListingAction, updateListingAction } from "../actions";
import { AMENITY_KEYS, CATEGORY_KEYS } from "./listing-options";

export const EMPTY_LISTING: ListingInput = {
  title: "",
  city: "",
  area: "",
  category: "apartment",
  nightlyPrice: 3000,
  weekendPrice: 3600,
  cleaningFee: 500,
  guests: 2,
  bedrooms: 1,
  beds: 1,
  baths: 1,
  minNights: 1,
  instantBook: true,
  amenities: ["wifi"],
  photos: [],
  description: "",
};

/**
 * Listing details, pricing, facilities and photos, edited on the host's behalf.
 * The host keeps ownership; the audit log records the admin and the reason.
 */
export function ListingForm({ listingId, initial, hosts }: { listingId: string | null; initial: ListingInput; hosts?: { id: string; name: string }[] }) {
  const t = useT();
  const router = useRouter();
  const { notify } = useToast();
  const [values, setValues] = useState<ListingInput>(initial);
  const [hostId, setHostId] = useState(hosts?.[0]?.id ?? "");
  const [reason, setReason] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const create = useAction(createListingAction);
  const update = useAction(updateListingAction);
  const { pending, error, fieldErrors } = listingId ? update : create;

  const set = <K extends keyof ListingInput>(key: K, value: ListingInput[K]) => setValues((current) => ({ ...current, [key]: value }));
  const num = (key: "nightlyPrice" | "weekendPrice" | "cleaningFee" | "guests" | "bedrooms" | "beds" | "baths" | "minNights") => ({
    type: "number" as const,
    value: String(values[key]),
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => set(key, Number(event.target.value)),
    error: fieldErrors[key],
  });
  const photos = values.photos;
  const movePhoto = (index: number) => {
    if (index === 0) return;
    const next = [...photos];
    [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
    set("photos", next);
  };

  return (
    <form
      className="grid gap-6"
      onSubmit={async (event) => {
        event.preventDefault();
        if (listingId) {
          const outcome = await update.run(listingId, values, reason);
          if (outcome.ok) {
            setReason("");
            notify({ tone: "success", message: t("admin.listings.saved") });
            router.refresh();
          }
        } else {
          const outcome = await create.run(hostId, values);
          if (outcome.ok) {
            notify({ tone: "success", message: t("admin.listings.created") });
            router.push(`/admin/listings/${outcome.data.id}`);
          }
        }
      }}
    >
      {hosts ? (
        <FormSection title={t("admin.listings.owner")} description={t("admin.listings.ownerHelp")}>
          <SelectField label={t("admin.common.host")} value={hostId} onChange={(event) => setHostId(event.target.value)} options={hosts.map((host) => ({ value: host.id, label: host.name }))} />
        </FormSection>
      ) : null}

      <FormSection title={t("admin.listings.basics")}>
        <Input label={t("admin.listings.listingTitle")} value={values.title} onChange={(event) => set("title", event.target.value)} error={fieldErrors.title} maxLength={90} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label={t("admin.users.city")} value={values.city} onChange={(event) => set("city", event.target.value)} error={fieldErrors.city} />
          <Input label={t("admin.listings.area")} value={values.area} onChange={(event) => set("area", event.target.value)} error={fieldErrors.area} />
          <SelectField label={t("admin.listings.category")} value={values.category} onChange={(event) => set("category", event.target.value)} options={CATEGORY_KEYS.map((value) => ({ value, label: t(`admin.category.${value}`) }))} />
        </div>
        <TextareaField ai="listing" label={t("admin.listings.description")} value={values.description} onChange={(event) => set("description", event.target.value)} error={fieldErrors.description} rows={5} />
      </FormSection>

      <FormSection title={t("admin.listings.pricing")}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label={t("admin.listings.nightlyPrice")} min={500} {...num("nightlyPrice")} />
          <Input label={t("admin.listings.weekendPrice")} min={500} {...num("weekendPrice")} />
          <Input label={t("admin.listings.cleaningFee")} min={0} {...num("cleaningFee")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-5">
          <Input label={t("admin.listings.guests")} min={1} {...num("guests")} />
          <Input label={t("admin.listings.bedrooms")} min={0} {...num("bedrooms")} />
          <Input label={t("admin.listings.beds")} min={1} {...num("beds")} />
          <Input label={t("admin.listings.baths")} min={0} {...num("baths")} />
          <Input label={t("admin.listings.minNights")} min={1} {...num("minNights")} />
        </div>
        <Toggle label={t("admin.listings.instantBook")} description={t("admin.listings.instantBookHelp")} checked={values.instantBook} onChange={(value) => set("instantBook", value)} />
      </FormSection>

      <FormSection title={t("admin.listings.facilities")}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 wide:grid-cols-5">
          {AMENITY_KEYS.map((key) => (
            <CheckboxField
              key={key}
              label={t(`admin.amenity.${key}`)}
              checked={values.amenities.includes(key)}
              onChange={(checked) => set("amenities", checked ? [...values.amenities, key] : values.amenities.filter((item) => item !== key))}
            />
          ))}
        </div>
      </FormSection>

      <FormSection title={t("admin.listings.photos")} description={t("admin.listings.photosHelp")}>
        {photos.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 wide:grid-cols-4">
            {photos.map((photo: ListingPhoto, index) => (
              <li key={`${photo.url}-${index}`} className="overflow-hidden rounded-tile border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary host-provided URLs */}
                <img src={photo.url} alt={photo.caption || t("admin.listings.photoNumber", { number: index + 1 })} className="aspect-[4/3] w-full bg-surface-subtle object-cover" />
                <div className="flex items-center gap-1 p-2">
                  <input value={photo.caption} onChange={(event) => set("photos", photos.map((item, position) => (position === index ? { ...item, caption: event.target.value } : item)))} placeholder={t("admin.listings.caption")} aria-label={t("admin.listings.caption")} className="h-8 min-w-0 flex-1 rounded-sm border border-border px-2 text-caption" />
                  <button type="button" onClick={() => movePhoto(index)} disabled={index === 0} className="flex size-8 items-center justify-center rounded-sm text-ink-subtle hover:bg-surface-subtle disabled:opacity-40" aria-label={t("admin.listings.moveUp")}>
                    <ArrowUp className="size-4" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => set("photos", photos.filter((_, position) => position !== index))} className="flex size-8 items-center justify-center rounded-sm text-danger hover:bg-danger-tint" aria-label={t("admin.listings.removePhoto")}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-small text-ink-subtle">{t("admin.listings.noPhotos")}</p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Input label={t("admin.listings.photoUrl")} value={photoUrl} onChange={(event) => setPhotoUrl(event.target.value)} placeholder="https://" className="flex-1" error={fieldErrors.photos} />
          <Button
            variant="secondary"
            leadingIcon={<Plus className="size-4" aria-hidden="true" />}
            onClick={() => {
              if (!photoUrl.trim()) return;
              set("photos", [...photos, { url: photoUrl.trim(), caption: "" }]);
              setPhotoUrl("");
            }}
          >
            {t("admin.listings.addPhoto")}
          </Button>
        </div>
      </FormSection>

      <div className="sticky bottom-0 z-10 -mx-4 grid gap-3 border-t border-border bg-surface px-4 py-4 desktop:static desktop:mx-0 desktop:rounded-card desktop:border desktop:p-5">
        {listingId ? <Input label={t("admin.listings.changeReason")} value={reason} onChange={(event) => setReason(event.target.value)} helper={t("admin.listings.changeReasonHelp")} maxLength={500} /> : null}
        {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
        <div>
          <Button type="submit" loading={pending}>{listingId ? t("admin.actions.saveChanges") : t("admin.listings.createListing")}</Button>
        </div>
      </div>
    </form>
  );
}
