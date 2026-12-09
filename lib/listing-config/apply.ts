import type { ConfigOption, ListingConfig } from "@/types/admin";
import type { DraftCustomField, DraftValues, ListingDraft } from "@/types/onboarding";

/*
 * The one place that turns the admin listing configuration into what the
 * Host Journey offers. Used by the mock onboarding adapter for every draft it
 * returns, and by the admin Live Preview, so both show the same options.
 *
 * Rules (docs/ADMIN_API_CONTRACT.md, "Listing configuration"):
 *  - Options are matched by their stable `value`, never by label.
 *  - A disabled option is not offered for new choices, but a value a draft
 *    already holds stays listed so it remains readable and can be kept.
 *  - Saved draft values are never rewritten by a configuration change.
 */

/** Enabled options, plus disabled ones the draft already uses. */
export function selectable(options: readonly ConfigOption[], kept: readonly string[]): { value: string; label: string }[] {
  return options.filter((option) => option.enabled || kept.includes(option.value)).map(({ value, label }) => ({ value, label }));
}

/** Values the host newly picked that the configuration does not offer (disabled or unknown). */
export function unavailableChoices(options: readonly ConfigOption[], next: readonly string[], previous: readonly string[]): string[] {
  return next.filter((value) => !previous.includes(value) && !options.some((option) => option.value === value && option.enabled));
}

export function customFieldsFor(config: ListingConfig, values: DraftValues): DraftCustomField[] {
  return config.customFields
    .filter((field) => field.enabled || values.custom.some((answer) => answer.id === field.id && answer.value !== ""))
    .map(({ id, label, help, type, step, required, options, enabled }) => ({ id, label, help, type, step, required: required && enabled, options }));
}

/** New-draft defaults that come from the configuration (discounts on by default). */
export function defaultValuesFrom(config: ListingConfig, values: DraftValues): DraftValues {
  const firstHome = config.homeTypes.find((option) => option.enabled)?.value ?? values.placeType;
  const firstProperty = config.propertyTypes.find((option) => option.enabled)?.value ?? values.hotel.propertyType;
  const amenityValues = config.amenityGroups.flatMap((group) => group.options.filter((option) => option.enabled).map((option) => option.value));
  return {
    ...values,
    placeType: config.homeTypes.some((option) => option.enabled && option.value === values.placeType) ? values.placeType : firstHome,
    hotel: { ...values.hotel, propertyType: config.propertyTypes.some((option) => option.enabled && option.value === values.hotel.propertyType) ? values.hotel.propertyType : firstProperty },
    amenities: values.amenities.filter((value) => amenityValues.includes(value)),
    discounts: config.pricing.discounts.filter((discount) => discount.available).map((discount) => ({ id: discount.id, enabled: discount.enabledByDefault })),
    custom: [],
  };
}

/** The draft with every configurable option list, limit and question taken from the configuration. */
export function applyListingConfig(draft: ListingDraft, config: ListingConfig): ListingDraft {
  const { values } = draft;
  const keptDiscounts = values.discounts.filter((item) => item.enabled).map((item) => item.id);
  const rules = config.houseRules.filter((rule) => rule.enabled).map((rule) => rule.label);
  return {
    ...draft,
    customFields: customFieldsFor(config, values),
    place: {
      homeTypes: selectable(config.homeTypes, [values.placeType]),
      counters: config.counters.map((counter) => ({ ...counter })),
    },
    hotel: { ...draft.hotel, propertyTypes: selectable(config.propertyTypes, [values.hotel.propertyType]) },
    amenities: {
      ...draft.amenities,
      groups: config.amenityGroups
        .map((group) => ({ id: group.id, title: group.title, options: selectable(group.options, values.amenities) }))
        .filter((group) => group.options.length > 0),
    },
    photos: { ...draft.photos, titleMax: config.media.titleMax, descriptionMax: config.media.descriptionMax },
    pricing: {
      ...draft.pricing,
      minPrice: config.pricing.minPrice,
      maxPrice: config.pricing.maxPrice,
      discounts: config.pricing.discounts
        .filter((discount) => discount.available || keptDiscounts.includes(discount.id))
        .map((discount) => ({
          id: discount.id,
          percent: discount.percent,
          title: discount.title,
          description: discount.description,
          minNights: discount.minNights,
          enabled: values.discounts.find((item) => item.id === discount.id)?.enabled ?? discount.enabledByDefault,
        })),
    },
    review: {
      ...draft.review,
      defaults: draft.review.defaults.map((item) => (item.id === "rules" && rules.length > 0 ? { ...item, value: rules.join(" · ") } : item)),
    },
  };
}

/** Why a save must be refused: a newly chosen option the configuration does not offer. Null when fine. */
export function configProblem(config: ListingConfig, previous: DraftValues, next: DraftValues): string | null {
  if (next.placeType !== previous.placeType && unavailableChoices(config.homeTypes, [next.placeType], []).length > 0) return "placeType";
  if (next.hotel.propertyType !== previous.hotel.propertyType && unavailableChoices(config.propertyTypes, [next.hotel.propertyType], []).length > 0) return "propertyType";
  if (unavailableChoices(config.amenityGroups.flatMap((group) => group.options), next.amenities, previous.amenities).length > 0) return "amenities";
  const offered = config.pricing.discounts.filter((discount) => discount.available).map((discount) => discount.id);
  const before = previous.discounts.filter((item) => item.enabled).map((item) => item.id);
  if (next.discounts.some((item) => item.enabled && !offered.includes(item.id) && !before.includes(item.id))) return "discounts";
  for (const answer of next.custom) {
    const field = config.customFields.find((item) => item.id === answer.id);
    const changed = previous.custom.find((item) => item.id === answer.id)?.value !== answer.value;
    if (!changed || answer.value === "") continue;
    if (!field || !field.enabled) return `custom.${answer.id}`;
    if (field.type === "select" && !field.options.includes(answer.value)) return `custom.${answer.id}`;
    if (field.type === "number" && !Number.isFinite(Number(answer.value))) return `custom.${answer.id}`;
  }
  return null;
}
