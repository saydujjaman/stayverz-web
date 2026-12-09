import { CalendarDays, CalendarPlus, Eye, Images, Pencil, Receipt, Tag as TagIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/admin/action-button";
import { StatusBadge } from "@/components/admin/ui";
import { requestListingChangesAction, setListingStatusAction } from "@/features/admin/actions";
import { dayOf, placeOf } from "@/lib/admin/format";
import { initialsOf } from "@/lib/format/text";
import type { Formatter } from "@/lib/i18n/format";
import type { Translate } from "@/lib/i18n/translate";
import type { AdminListing } from "@/types/admin";
import { CATEGORY_KEYS } from "./listing-options";

export interface ListingCardPermissions {
  manage: boolean;
  moderate: boolean;
  book: boolean;
  reservations: boolean;
  /**
   * Listings come from the Stayverz API (web Sprint 3): a rejected listing is sent again by the host (no
   * "approve" here), and links into areas that still use sample data (calendar page) are left out.
   */
  live?: boolean;
}

/** Status shown on a card: approved but hidden reads as "Unlisted"; pending reads as "In review". */
function cardStatus(listing: AdminListing): string {
  if (listing.status === "approved" && listing.visibility === "unlisted") return "unlisted";
  if (listing.status === "pending") return "in_review";
  return listing.status;
}

function Photo({ src, alt, className }: { src: string | undefined; alt: string; className: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- host-provided listing photo URLs
    <img src={src} alt={alt} loading="lazy" className={`h-full w-full bg-surface-subtle object-cover ${className}`} />
  ) : (
    <div aria-hidden="true" className={`h-full w-full bg-surface-subtle ${className}`} />
  );
}

function IconLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border px-2.5 text-caption font-medium text-ink-secondary hover:border-border-strong hover:text-ink">
      {children}
      <span>{label}</span>
    </Link>
  );
}

/** Admin listing cards: one large cover on the left, two smaller photos on the right. */
export function ListingCards({ listings, can, t, format }: { listings: AdminListing[]; can: ListingCardPermissions; t: Translate; format: Formatter }) {
  return (
    <ul className="grid gap-4 desktop:grid-cols-2">
      {listings.map((listing) => {
        const [cover, second, third] = listing.photos;
        const category = CATEGORY_KEYS.some((key) => key === listing.category) ? t(`admin.category.${listing.category as (typeof CATEGORY_KEYS)[number]}`) : listing.category;
        const bookable = listing.status === "approved" && listing.visibility === "listed";
        return (
          <li key={listing.id} className="flex flex-col overflow-hidden rounded-card border border-border/80 bg-surface shadow-card">
            <Link href={`/admin/listings/${listing.id}`} className="relative grid aspect-[16/9] min-h-0 grid-cols-[2fr_1fr] grid-rows-[repeat(2,minmax(0,1fr))] gap-1 sm:aspect-[2/1]" aria-label={listing.title}>
              <div className="row-span-2 min-h-0 overflow-hidden">
                <Photo src={cover?.url} alt={cover?.caption || listing.title} className="" />
              </div>
              <div className="min-h-0 overflow-hidden">
                <Photo src={second?.url} alt={second?.caption ?? ""} className="" />
              </div>
              <div className="min-h-0 overflow-hidden">
                <Photo src={third?.url} alt={third?.caption ?? ""} className="" />
              </div>
              <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-ink/75 px-2 py-0.5 text-caption font-medium text-white">
                <Images className="size-3.5" aria-hidden="true" />
                {t("admin.listingCards.photoCount", { count: listing.photos.length })}
              </span>
              <span className="absolute left-2 top-2">
                <StatusBadge status={cardStatus(listing)} />
              </span>
            </Link>
            <div className="flex flex-1 flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/admin/listings/${listing.id}`} className="line-clamp-2 text-body font-semibold text-ink hover:underline">{listing.title}</Link>
                  <p className="mt-0.5 truncate text-small text-ink-secondary">{placeOf(listing) || t("admin.listings.noLocation")}</p>
                  <p className="text-caption text-ink-subtle">{category}</p>
                </div>
                <p className="shrink-0 text-right">
                  <span className="block text-body font-semibold text-ink">{format.money(listing.nightlyPrice)}</span>
                  <span className="text-caption text-ink-subtle">{t("admin.listingCards.perNight")}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-teal-tint text-caption font-semibold text-teal-strong">{initialsOf(listing.hostName)}</span>
                <Link href={`/admin/users/${listing.hostId}`} className="min-w-0 truncate text-small font-medium text-ink hover:underline">{listing.hostName}</Link>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-caption sm:grid-cols-4">
                <div><dt className="text-ink-subtle">{t("admin.listingCards.booked")}</dt><dd className="font-semibold text-ink tabular-nums">{format.number(listing.bookedCount ?? 0)}</dd></div>
                <div><dt className="text-ink-subtle">{t("admin.listingCards.totalReservations")}</dt><dd className="font-semibold text-ink tabular-nums">{format.number(listing.reservationCount ?? 0)}</dd></div>
                <div><dt className="text-ink-subtle">{t("admin.listingCards.created")}</dt><dd className="text-ink">{format.date(dayOf(listing.createdAt), "dayMonthYear")}</dd></div>
                <div><dt className="text-ink-subtle">{t("admin.common.updated")}</dt><dd className="text-ink">{format.date(dayOf(listing.updatedAt), "dayMonthYear")}</dd></div>
              </dl>
              <div className="mt-auto flex flex-wrap gap-1.5 border-t border-border pt-3">
                <IconLink href={`/admin/listings/${listing.id}`} label={t("admin.listingCards.view")}><Eye className="size-3.5" aria-hidden="true" /></IconLink>
                {can.manage ? <IconLink href={`/admin/listings/${listing.id}#edit`} label={t("admin.actions.edit")}><Pencil className="size-3.5" aria-hidden="true" /></IconLink> : null}
                {can.manage ? <IconLink href={`/admin/listings/${listing.id}#edit`} label={t("admin.listingCards.pricing")}><TagIcon className="size-3.5" aria-hidden="true" /></IconLink> : null}
                {can.live ? null : <IconLink href={`/admin/calendar?q=${encodeURIComponent(listing.title)}`} label={t("admin.listingCards.calendar")}><CalendarDays className="size-3.5" aria-hidden="true" /></IconLink>}
                {can.reservations ? <IconLink href={`/admin/reservations?listing=${listing.id}`} label={t("admin.listingCards.reservations")}><Receipt className="size-3.5" aria-hidden="true" /></IconLink> : null}
                {can.book && bookable ? <IconLink href={`/admin/reservations/new?listing=${listing.id}`} label={t("admin.booking.bookForGuest")}><CalendarPlus className="size-3.5" aria-hidden="true" /></IconLink> : null}
              </div>
              {can.moderate && listing.status !== "draft" ? (
                <div className="flex flex-wrap gap-1.5">
                  {listing.status === "pending" ? (
                    <>
                      <ActionButton action={setListingStatusAction.bind(null, listing.id, "approved")} label={t("admin.listings.approve")} confirmTitle={t("admin.listings.approveTitle", { title: listing.title })} variant="primary" successMessage={t("admin.listings.moderated")} />
                      <ActionButton action={requestListingChangesAction.bind(null, listing.id)} label={t("admin.listings.requestChanges")} confirmTitle={t("admin.listings.requestChangesTitle")} confirmBody={t("admin.listings.requestChangesBody")} reason="required" successMessage={t("admin.listings.moderated")} />
                      <ActionButton action={setListingStatusAction.bind(null, listing.id, "rejected")} label={t("admin.listings.reject")} confirmTitle={t("admin.listings.rejectTitle")} confirmBody={t("admin.listings.rejectBody")} reason="required" variant="danger" successMessage={t("admin.listings.moderated")} />
                    </>
                  ) : null}
                  {listing.status === "approved" ? (
                    <ActionButton action={setListingStatusAction.bind(null, listing.id, "suspended")} label={t("admin.listings.suspend")} confirmTitle={t("admin.listings.suspendTitle")} confirmBody={t("admin.listings.suspendBody")} reason="required" variant="danger" successMessage={t("admin.listings.moderated")} />
                  ) : null}
                  {listing.status === "suspended" || (listing.status === "rejected" && !can.live) ? (
                    <ActionButton action={setListingStatusAction.bind(null, listing.id, "approved")} label={t(listing.status === "suspended" ? "admin.listings.reinstate" : "admin.listings.approve")} confirmTitle={t("admin.listings.approveTitle", { title: listing.title })} reason="required" variant="primary" successMessage={t("admin.listings.moderated")} />
                  ) : null}
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
