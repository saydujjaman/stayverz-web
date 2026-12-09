import type { AuditActor } from "./admin";
import type { ContentLocale } from "./cms";

/*
 * Promo banners and placements (Documentation Package 3,
 * docs/backend/admin_doc_3/). Banners are marketing creatives; placements
 * are the named slots on the public site that show them.
 */

/** What an editor sets. `scheduled` and `expired` are derived from the dates. */
export type PromoState = "draft" | "published" | "archived";

/** Shown in lists: the stored state combined with the start and end dates. */
export type PromoStatus = "draft" | "scheduled" | "published" | "expired" | "archived";

export const PROMO_STATUSES: readonly PromoStatus[] = ["draft", "scheduled", "published", "expired", "archived"];

export type PromoDevice = "desktop" | "mobile";

export type PromoAudience = "everyone" | "guests" | "hosts" | "signed_out" | "new_guests";

export const PROMO_AUDIENCES: readonly PromoAudience[] = ["everyone", "guests", "hosts", "signed_out", "new_guests"];

/** A banner image: a content-media id and its URL (never base64). */
export interface PromoImage {
  mediaId: string | null;
  url: string;
  width: number;
  height: number;
}

export interface PromoBannerInput {
  /** Staff-only name, e.g. "Eid 2027 – homepage hero". */
  internalName: string;
  title: string;
  subtitle: string;
  desktopImage: PromoImage | null;
  /** Falls back to the desktop image when null. */
  mobileImage: PromoImage | null;
  alt: string;
  ctaLabel: string;
  /** Site path (/stays/coxs-bazar) or https URL. */
  ctaUrl: string;
  locale: ContentLocale;
  /** ISO date-time; null = from publication. */
  startsAt: string | null;
  /** ISO date-time; null = no end. */
  endsAt: string | null;
  /** 0–100; higher shows first in priority placements. */
  priority: number;
  /** Tie-breaker within the same priority (lower first). */
  displayOrder: number;
  /** Placement keys this banner may appear in. */
  placements: string[];
  audience: PromoAudience;
  /** Optional district slug (e.g. coxs-bazar) to target destination pages; empty = everywhere. */
  location: string;
  /** Optional campaign code for grouping analytics, e.g. eid-2027. */
  campaign: string;
}

export interface PromoBanner extends PromoBannerInput {
  id: string;
  state: PromoState;
  status: PromoStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
  updatedBy: AuditActor | null;
  publishedAt: string | null;
  publishedBy: AuditActor | null;
}

export type PlacementMode = "priority" | "rotation";

export interface PromoPlacementInput {
  /** Unique, stable key used by the public site, e.g. homepage_hero. */
  key: string;
  name: string;
  description: string;
  /** Where it appears, e.g. "Homepage, below the search box". */
  location: string;
  devices: PromoDevice[];
  desktopWidth: number;
  desktopHeight: number;
  mobileWidth: number;
  mobileHeight: number;
  /** How many banners may be active at once. */
  maxActive: number;
  mode: PlacementMode;
  /** Seconds per banner when rotating. */
  rotationSeconds: number;
  active: boolean;
}

export interface PromoPlacement extends PromoPlacementInput {
  id: string;
  /** Banners currently live in this placement. */
  liveCount: number;
  updatedAt: string;
  updatedBy: AuditActor | null;
}

/** What the public site receives for one placement: live banners only, already ordered. */
export interface PublicPromoSlot {
  placement: Pick<PromoPlacement, "key" | "devices" | "desktopWidth" | "desktopHeight" | "mobileWidth" | "mobileHeight" | "mode" | "rotationSeconds">;
  banners: PublicPromoBanner[];
}

export interface PublicPromoBanner {
  id: string;
  title: string;
  subtitle: string;
  desktopImage: PromoImage;
  mobileImage: PromoImage | null;
  alt: string;
  ctaLabel: string;
  ctaUrl: string;
  campaign: string;
}

export type PromoEventType = "impression" | "click";

/** One tracking event from the public site. */
export interface PromoEvent {
  type: PromoEventType;
  bannerId: string;
  placement: string;
  /** Random id per browser session (no personal data). */
  sessionId: string;
  device: PromoDevice;
  locale: ContentLocale;
  at: string;
}

export interface PromoStatsRow {
  key: string;
  label: string;
  impressions: number;
  clicks: number;
  /** clicks / impressions, 0–1. */
  ctr: number;
}

export interface PromoAnalytics {
  from: string;
  to: string;
  totals: { impressions: number; clicks: number; ctr: number };
  byBanner: PromoStatsRow[];
  byPlacement: PromoStatsRow[];
  byCampaign: PromoStatsRow[];
  daily: { date: string; impressions: number; clicks: number }[];
}

export interface PromoAnalyticsQuery {
  from: string;
  to: string;
  placement?: string;
  campaign?: string;
  bannerId?: string;
}
