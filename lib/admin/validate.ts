import { isAdminPermission, type AdminPermission } from "@/config/admin-permissions";
import { isIsoDate, toIsoDate } from "@/lib/dates/iso-date";
import type {
  RoleTemplateInput,
  ConfigCounter,
  ConfigDiscount,
  ConfigLocation,
  ConfigOption,
  CustomField,
  ListingConfigInput,
  AdminAccountInput,
  BlogAuthor,
  BlogCategory,
  BlogPostInput,
  CommissionSettings,
  CouponInput,
  ListingInput,
  OfferInput,
  PlatformSettings,
  SettingsSection,
  ThemeSettings,
  UserInput,
  UserPatch,
} from "@/types/admin";
import { migrateDocument, validateDocument } from "@/lib/content/schema";
import type { ContentDocument } from "@/types/cms";
import { SLUG_PATTERN } from "./format";

/*
 * Server-side checks for admin form input. Server actions receive untrusted
 * values from the browser, so every field is checked here even though the
 * forms validate too. Messages are dictionary keys under admin.validation.
 */

export type ValidationKey =
  | "required"
  | "referralCode"
  | "email"
  | "phone"
  | "image"
  | "number"
  | "range"
  | "date"
  | "dateOrder"
  | "slug"
  | "code"
  | "url"
  | "tooLong"
  | "color"
  | "choice"
  | "document";

export type Validated<T> = { ok: true; value: T } | { ok: false; errors: Record<string, ValidationKey> };

type Errors = Record<string, ValidationKey>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

class Reader {
  readonly errors: Errors = {};
  constructor(private readonly source: Record<string, unknown>) {}

  text(field: string, { required = true, max = 200 }: { required?: boolean; max?: number } = {}): string {
    const value = this.source[field];
    const text = typeof value === "string" ? value.trim() : "";
    if (required && !text) this.errors[field] = "required";
    else if (text.length > max) this.errors[field] = "tooLong";
    return text;
  }

  number(field: string, min: number, max: number, { integer = true }: { integer?: boolean } = {}): number {
    const value = this.source[field];
    const number = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
    if (!Number.isFinite(number) || (integer && !Number.isInteger(number))) this.errors[field] = "number";
    else if (number < min || number > max) this.errors[field] = "range";
    return Number.isFinite(number) ? number : min;
  }

  optionalNumber(field: string, min: number, max: number): number | null {
    const value = this.source[field];
    if (value === null || value === undefined || value === "") return null;
    return this.number(field, min, max);
  }

  boolean(field: string): boolean {
    return this.source[field] === true;
  }

  choice<const T extends string>(field: string, options: readonly T[]): T {
    const value = this.source[field];
    const found = options.find((option) => option === value);
    if (!found) this.errors[field] = "choice";
    return found ?? options[0]!;
  }

  date(field: string) {
    const value = this.source[field];
    if (typeof value !== "string" || !isIsoDate(value)) {
      this.errors[field] = "date";
      return toIsoDate("2000-01-01");
    }
    return toIsoDate(value);
  }

  list(field: string, max = 50, itemMax = 80): string[] {
    const value = this.source[field];
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean))].slice(0, max).map((item) => item.slice(0, itemMax));
  }

  url(field: string, { required = false }: { required?: boolean } = {}): string {
    const text = this.text(field, { required, max: 500 });
    if (text && !/^(https:\/\/|\/(?!\/))/.test(text)) this.errors[field] = "url";
    return text;
  }

  done<T>(value: T): Validated<T> {
    return Object.keys(this.errors).length ? { ok: false, errors: this.errors } : { ok: true, value };
  }
}

function reader(input: unknown): Reader {
  return new Reader(isRecord(input) ? input : {});
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PHONE = /^\+?[0-9]{10,15}$/;
const AVATAR = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/** Removes spaces, dashes and brackets so 01711-000000 and 01711 000 000 compare equal. */
export function normalizePhone(phone: string): string {
  return phone.replace(/[\s()-]/g, "");
}

export function validateUserInput(input: unknown): Validated<UserInput> {
  const r = reader(input);
  const role = r.choice("role", ["host", "co_host", "guest"] as const);
  const value: UserInput = {
    name: r.text("name", { max: 80 }),
    email: r.text("email", { max: 120 }).toLowerCase(),
    phone: normalizePhone(r.text("phone", { required: role === "guest", max: 20 })),
    role,
    city: r.text("city", { max: 60 }),
    address: r.text("address", { required: false, max: 160 }),
    status: isRecord(input) && input.status !== undefined ? r.choice("status", ["invited", "active"] as const) : "invited",
    verification: role === "guest" ? "unverified" : isRecord(input) && input.verification !== undefined ? r.choice("verification", ["unverified", "pending", "verified"] as const) : "unverified",
    adminNotes: r.text("adminNotes", { required: false, max: 1000 }),
    avatarUrl: r.text("avatarUrl", { required: false, max: 280_000 }),
    referralCode: r.text("referralCode", { required: false, max: 16 }).toUpperCase(),
  };
  if (value.name && value.name.length < 2) r.errors.name = "required";
  if (value.email && !EMAIL.test(value.email)) r.errors.email = "email";
  if (value.phone && !PHONE.test(value.phone)) r.errors.phone = "phone";
  if (value.avatarUrl && !AVATAR.test(value.avatarUrl)) r.errors.avatarUrl = "image";
  if (value.referralCode && !/^[A-Z0-9]{4,16}$/.test(value.referralCode)) r.errors.referralCode = "referralCode";
  return r.done(value);
}

export function validateUserPatch(input: unknown): Validated<UserPatch> {
  const r = reader(input);
  const value = { name: r.text("name", { max: 80 }), phone: normalizePhone(r.text("phone", { required: false, max: 20 })), city: r.text("city", { max: 60 }), address: r.text("address", { required: false, max: 160 }) };
  if (value.phone && !PHONE.test(value.phone)) r.errors.phone = "phone";
  return r.done(value);
}

export function validateListingInput(input: unknown): Validated<ListingInput> {
  const r = reader(input);
  const source = isRecord(input) ? input : {};
  const photos = Array.isArray(source.photos)
    ? source.photos
        .filter(isRecord)
        .map((photo) => ({ url: typeof photo.url === "string" ? photo.url.trim() : "", caption: typeof photo.caption === "string" ? photo.caption.trim().slice(0, 120) : "" }))
        .filter((photo) => photo.url)
        .slice(0, 30)
    : [];
  if (photos.some((photo) => !/^(https:\/\/|\/(?!\/))/.test(photo.url))) r.errors.photos = "url";
  return r.done({
    title: r.text("title", { max: 90 }),
    city: r.text("city", { max: 60 }),
    area: r.text("area", { max: 60 }),
    category: r.text("category", { max: 40 }),
    nightlyPrice: r.number("nightlyPrice", 500, 500_000),
    weekendPrice: r.number("weekendPrice", 500, 500_000),
    cleaningFee: r.number("cleaningFee", 0, 50_000),
    guests: r.number("guests", 1, 30),
    bedrooms: r.number("bedrooms", 0, 20),
    beds: r.number("beds", 1, 40),
    baths: r.number("baths", 0, 20),
    minNights: r.number("minNights", 1, 60),
    instantBook: r.boolean("instantBook"),
    amenities: r.list("amenities", 40, 40),
    photos,
    description: r.text("description", { max: 4000 }),
  });
}

export function validateCouponInput(input: unknown): Validated<CouponInput> {
  const r = reader(input);
  const source = isRecord(input) ? input : {};
  const restrictions = isRecord(source.restrictions) ? source.restrictions : {};
  const sub = new Reader(restrictions);
  const type = r.choice("type", ["percent", "fixed"] as const);
  const value: CouponInput = {
    code: r.text("code", { max: 24 }).toUpperCase(),
    description: r.text("description", { required: false, max: 200 }),
    type,
    value: type === "percent" ? r.number("value", 1, 100) : r.number("value", 1, 100_000),
    maxDiscount: r.optionalNumber("maxDiscount", 1, 100_000),
    minBookingAmount: r.number("minBookingAmount", 0, 1_000_000),
    startsAt: r.date("startsAt"),
    expiresAt: r.date("expiresAt"),
    usageLimit: r.optionalNumber("usageLimit", 1, 1_000_000),
    perUserLimit: r.number("perUserLimit", 1, 100),
    firstBookingOnly: r.boolean("firstBookingOnly"),
    restrictions: { listingIds: sub.list("listingIds", 200), categories: sub.list("categories", 20), hostIds: sub.list("hostIds", 200) },
    active: r.boolean("active"),
  };
  if (value.code && !/^[A-Z0-9_-]{3,24}$/.test(value.code)) r.errors.code = "code";
  if (!r.errors.startsAt && !r.errors.expiresAt && value.expiresAt < value.startsAt) r.errors.expiresAt = "dateOrder";
  return r.done(value);
}

export function validateOfferInput(input: unknown): Validated<OfferInput> {
  const r = reader(input);
  const discountType = r.choice("discountType", ["percent", "fixed"] as const);
  const value: OfferInput = {
    title: r.text("title", { max: 90 }),
    description: r.text("description", { max: 400 }),
    bannerUrl: r.url("bannerUrl"),
    discountType,
    discountValue: discountType === "percent" ? r.number("discountValue", 1, 100) : r.number("discountValue", 1, 100_000),
    audience: r.choice("audience", ["all", "new_guests", "returning_guests"] as const),
    listingIds: r.list("listingIds", 200),
    categories: r.list("categories", 20),
    startsAt: r.date("startsAt"),
    endsAt: r.date("endsAt"),
    featured: r.boolean("featured"),
    enabled: r.boolean("enabled"),
  };
  if (!r.errors.startsAt && !r.errors.endsAt && value.endsAt < value.startsAt) r.errors.endsAt = "dateOrder";
  return r.done(value);
}

export function validateBlogPostInput(input: unknown): Validated<BlogPostInput> {
  const r = reader(input);
  const source = isRecord(input) ? input : {};
  const seoSource = isRecord(source.seo) ? source.seo : {};
  const seo = new Reader(seoSource);
  const image = isRecord(source.featuredImage) ? source.featuredImage : null;
  const imageReader = new Reader(image ?? {});
  const mediaId = image && typeof image.mediaId === "string" && /^[\w.-]{1,80}$/.test(image.mediaId) ? image.mediaId : null;
  const featuredImage = image ? { url: imageReader.url("url", { required: true }), alt: imageReader.text("alt", { max: 160 }), mediaId } : null;
  // Package 2: the rich document is the body; legacy Markdown stays accepted for articles not yet migrated.
  let document: ContentDocument | null = null;
  let documentProblem = false;
  if (source.document !== null && source.document !== undefined) {
    const checked = validateDocument(migrateDocument(source.document));
    if (checked.ok) document = checked.value;
    else documentProblem = true;
  }
  const value: BlogPostInput = {
    locale: r.choice("locale", ["en", "bn"] as const),
    translationKey: r.text("translationKey", { max: 80 }),
    title: r.text("title", { max: 140 }),
    slug: r.text("slug", { max: 90 }),
    excerpt: r.text("excerpt", { required: false, max: 300 }),
    content: r.text("content", { required: source.document === null || source.document === undefined, max: 60_000 }),
    document,
    featured: r.boolean("featured"),
    featuredImage,
    categoryId: r.text("categoryId", { max: 40 }),
    tags: r.list("tags", 20, 40),
    authorId: r.text("authorId", { max: 40 }),
    relatedIds: r.list("relatedIds", 6),
    seo: {
      metaTitle: seo.text("metaTitle", { required: false, max: 120 }),
      metaDescription: seo.text("metaDescription", { required: false, max: 320 }),
      focusKeyword: seo.text("focusKeyword", { required: false, max: 80 }),
      keywords: seo.list("keywords", 15, 80),
      canonicalUrl: seo.url("canonicalUrl"),
      ogTitle: seo.text("ogTitle", { required: false, max: 120 }),
      ogDescription: seo.text("ogDescription", { required: false, max: 320 }),
      ogImage: seo.url("ogImage"),
      robotsIndex: seo.boolean("robotsIndex"),
      robotsFollow: seo.boolean("robotsFollow"),
      schemaType: seo.choice("schemaType", ["BlogPosting", "Article", "NewsArticle"] as const),
      breadcrumbs: seo.boolean("breadcrumbs"),
    },
  };
  if (value.slug && !SLUG_PATTERN.test(value.slug)) r.errors.slug = "slug";
  if (documentProblem) r.errors.document = "document";
  for (const [key, problem] of Object.entries(seo.errors)) r.errors[`seo.${key}`] = problem;
  for (const [key, problem] of Object.entries(imageReader.errors)) r.errors[`featuredImage.${key}`] = problem;
  return r.done(value);
}

export function validateCategory(input: unknown): Validated<BlogCategory> {
  const r = reader(input);
  const source = isRecord(input) ? input : {};
  const names = new Reader(isRecord(source.name) ? source.name : {});
  const value: BlogCategory = { id: r.text("id", { required: false, max: 40 }), slug: r.text("slug", { max: 60 }), name: { en: names.text("en", { max: 60 }), bn: names.text("bn", { max: 60 }) } };
  if (value.slug && !SLUG_PATTERN.test(value.slug)) r.errors.slug = "slug";
  for (const [key, problem] of Object.entries(names.errors)) r.errors[`name.${key}`] = problem;
  return r.done(value);
}

export function validateAuthor(input: unknown): Validated<BlogAuthor> {
  const r = reader(input);
  return r.done({ id: r.text("id", { required: false, max: 40 }), name: r.text("name", { max: 80 }), bio: r.text("bio", { required: false, max: 400 }) });
}

export function validateCommission(input: unknown): Validated<CommissionSettings> {
  const r = reader(input);
  return r.done({
    hostCommissionRate: r.number("hostCommissionRate", 0, 0.5, { integer: false }),
    guestServiceFeeRate: r.number("guestServiceFeeRate", 0, 0.5, { integer: false }),
    cancellationChargeRate: r.number("cancellationChargeRate", 0, 1, { integer: false }),
    payoutDelayDays: r.number("payoutDelayDays", 0, 30),
  });
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validateSettings<S extends SettingsSection>(section: S, input: unknown): Validated<PlatformSettings[S]> {
  const r = reader(input);
  let value: PlatformSettings[SettingsSection];
  switch (section) {
    case "commission":
      return validateCommission(input) as Validated<PlatformSettings[S]>;
    case "booking": {
      const booking = { minNights: r.number("minNights", 1, 60), maxNights: r.number("maxNights", 1, 365), advanceNoticeDays: r.number("advanceNoticeDays", 0, 30), checkInTime: r.text("checkInTime", { max: 5 }), checkOutTime: r.text("checkOutTime", { max: 5 }), instantBookDefault: r.boolean("instantBookDefault") };
      if (!TIME.test(booking.checkInTime)) r.errors.checkInTime = "date";
      if (!TIME.test(booking.checkOutTime)) r.errors.checkOutTime = "date";
      if (booking.maxNights < booking.minNights) r.errors.maxNights = "range";
      value = booking;
      break;
    }
    case "cancellation":
      value = { policy: r.choice("policy", ["flexible", "moderate", "strict"] as const), fullRefundHours: r.number("fullRefundHours", 0, 720), partialRefundRate: r.number("partialRefundRate", 0, 1, { integer: false }) };
      break;
    case "coupons":
      value = { allowStacking: r.boolean("allowStacking"), maxDiscountRate: r.number("maxDiscountRate", 0, 1, { integer: false }), defaultPerUserLimit: r.number("defaultPerUserLimit", 1, 100) };
      break;
    case "notifications":
      value = { emailOnBooking: r.boolean("emailOnBooking"), smsOnBooking: r.boolean("smsOnBooking"), payoutAlerts: r.boolean("payoutAlerts"), adminDailyDigest: r.boolean("adminDailyDigest") };
      break;
    case "blog":
      value = { postsPerPage: r.number("postsPerPage", 3, 48), titleSuffix: r.text("titleSuffix", { max: 60 }), defaultOgImage: r.url("defaultOgImage"), defaultRobotsIndex: r.boolean("defaultRobotsIndex") };
      break;
    case "security":
      value = { requireTwoFactor: r.boolean("requireTwoFactor"), sessionTimeoutMinutes: r.number("sessionTimeoutMinutes", 5, 1440), documentLinkMinutes: r.number("documentLinkMinutes", 1, 60) };
      break;
    default:
      return { ok: false, errors: { section: "choice" } };
  }
  return r.done(value) as Validated<PlatformSettings[S]>;
}

export function validateTheme(input: unknown): Validated<ThemeSettings> {
  const r = reader(input);
  const value = { primary: r.text("primary", { max: 7 }).toLowerCase(), accent: r.text("accent", { max: 7 }).toLowerCase() };
  for (const key of ["primary", "accent"] as const) if (!/^#[0-9a-f]{6}$/.test(value[key])) r.errors[key] = "color";
  return r.done(value);
}

export function validateAdminInput(input: unknown): Validated<AdminAccountInput> {
  const r = reader(input);
  const source = isRecord(input) ? input : {};
  const permissions = Array.isArray(source.permissions) ? source.permissions.filter(isAdminPermission) : [];
  const templateId = typeof source.templateId === "string" && /^[a-z0-9_]{1,40}$/i.test(source.templateId) ? source.templateId : null;
  const value = { name: r.text("name", { max: 80 }), email: r.text("email", { max: 120 }).toLowerCase(), permissions, templateId };
  if (value.email && !EMAIL.test(value.email)) r.errors.email = "email";
  return r.done(value);
}

export function validateRoleTemplate(input: unknown): Validated<RoleTemplateInput> {
  const r = reader(input);
  const source = isRecord(input) ? input : {};
  const value = {
    name: r.text("name", { max: 60 }),
    nameBn: r.text("nameBn", { max: 60, required: false }),
    description: r.text("description", { max: 240, required: false }),
    permissions: permissionsFrom(source.permissions),
  };
  if (value.permissions.length === 0) r.errors.permissions = "required";
  return r.done(value);
}

export function permissionsFrom(input: unknown): AdminPermission[] {
  return Array.isArray(input) ? [...new Set(input.filter(isAdminPermission))] : [];
}

const VALUE_KEY = /^[a-z0-9_]{1,40}$/;

/** Validates the whole listing configuration. Errors are keyed by path, e.g. `amenityGroups.0.options.2.label`. */
export function validateListingConfig(input: unknown): Validated<ListingConfigInput> {
  const errors: Errors = {};
  const source = isRecord(input) ? input : {};
  const records = (value: unknown, max: number) => (Array.isArray(value) ? value.filter(isRecord).slice(0, max) : []);
  const sub = (prefix: string, record: Record<string, unknown>) => {
    const r = new Reader(record);
    return {
      r,
      flush: () => {
        for (const [field, key] of Object.entries(r.errors)) errors[`${prefix}.${field}`] = key;
      },
    };
  };
  const options = (prefix: string, value: unknown): ConfigOption[] => {
    const list = records(value, 60).map((record, index) => {
      const { r, flush } = sub(`${prefix}.${index}`, record);
      const option = { value: r.text("value", { max: 40 }), label: r.text("label", { max: 80 }), enabled: r.boolean("enabled") };
      if (option.value && !VALUE_KEY.test(option.value)) r.errors.value = "slug";
      flush();
      return option;
    });
    const seen = new Set<string>();
    list.forEach((option, index) => {
      if (seen.has(option.value)) errors[`${prefix}.${index}.value`] = "choice";
      seen.add(option.value);
    });
    return list;
  };

  const counters = records(source.counters, 4).map((record, index): ConfigCounter => {
    const { r, flush } = sub(`counters.${index}`, record);
    const counter = { name: r.choice("name", ["guests", "bedrooms", "beds", "bathrooms"] as const), label: r.text("label", { max: 40 }), hint: r.text("hint", { required: false, max: 80 }), min: r.number("min", 0, 100), max: r.number("max", 1, 500) };
    if (counter.max < counter.min) r.errors.max = "range";
    flush();
    return counter;
  });

  const amenityGroups = records(source.amenityGroups, 12).map((record, index) => {
    const { r, flush } = sub(`amenityGroups.${index}`, record);
    const group = { id: r.text("id", { max: 40 }), title: r.text("title", { max: 60 }), options: options(`amenityGroups.${index}.options`, record.options) };
    if (group.id && !VALUE_KEY.test(group.id)) r.errors.id = "slug";
    flush();
    return group;
  });

  const pricingSource = isRecord(source.pricing) ? source.pricing : {};
  const pricing = sub("pricing", pricingSource);
  const discounts = records(pricingSource.discounts, 12).map((record, index): ConfigDiscount => {
    const { r, flush } = sub(`pricing.discounts.${index}`, record);
    const discount = {
      id: r.text("id", { max: 40 }),
      title: r.text("title", { max: 60 }),
      description: r.text("description", { required: false, max: 120 }),
      percent: r.number("percent", 1, 90),
      minNights: r.optionalNumber("minNights", 1, 365),
      enabledByDefault: r.boolean("enabledByDefault"),
      available: r.boolean("available"),
    };
    if (discount.id && !VALUE_KEY.test(discount.id)) r.errors.id = "slug";
    flush();
    return discount;
  });
  const minPrice = pricing.r.number("minPrice", 0, 1_000_000);
  const maxPrice = pricing.r.number("maxPrice", 1, 10_000_000);
  if (maxPrice <= minPrice) pricing.r.errors.maxPrice = "range";
  pricing.flush();

  const media = sub("media", isRecord(source.media) ? source.media : {});
  const mediaValue = {
    minPhotos: media.r.number("minPhotos", 1, 50),
    maxPhotos: media.r.number("maxPhotos", 1, 200),
    maxFileMb: media.r.number("maxFileMb", 1, 50),
    titleMax: media.r.number("titleMax", 20, 200),
    descriptionMax: media.r.number("descriptionMax", 100, 5000),
  };
  if (mediaValue.maxPhotos < mediaValue.minPhotos) media.r.errors.maxPhotos = "range";
  media.flush();

  const locations = records(source.locations, 80).map((record, index): ConfigLocation => {
    const { r, flush } = sub(`locations.${index}`, record);
    const location = { district: r.text("district", { max: 60 }), areas: r.list("areas", 60, 60), enabled: r.boolean("enabled") };
    flush();
    return location;
  });

  const customFields = records(source.customFields, 30).map((record, index): CustomField => {
    const { r, flush } = sub(`customFields.${index}`, record);
    const field = {
      id: r.text("id", { max: 40 }),
      label: r.text("label", { max: 120 }),
      help: r.text("help", { required: false, max: 200 }),
      type: r.choice("type", ["text", "number", "select", "boolean"] as const),
      step: r.choice("step", ["place", "amenities", "photos", "pricing"] as const),
      required: r.boolean("required"),
      options: r.list("options", 20, 60),
      enabled: r.boolean("enabled"),
    };
    if (field.id && !VALUE_KEY.test(field.id)) r.errors.id = "slug";
    if (field.type === "select" && field.options.length < 2) r.errors.options = "required";
    flush();
    return field;
  });

  const value: ListingConfigInput = {
    homeTypes: options("homeTypes", source.homeTypes),
    propertyTypes: options("propertyTypes", source.propertyTypes),
    counters,
    amenityGroups,
    houseRules: options("houseRules", source.houseRules),
    pricing: { minPrice, maxPrice, discounts },
    media: mediaValue,
    locations,
    customFields,
  };
  if (!value.homeTypes.some((option) => option.enabled)) errors.homeTypes = "required";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}
