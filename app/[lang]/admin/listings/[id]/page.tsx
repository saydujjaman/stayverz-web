import { Eye, EyeOff } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { ActionButton } from "@/components/admin/action-button";
import { DetailList, NoAccess, NotFoundPanel, PageHeader, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { requestListingChangesAction, setListingStatusAction, setVisibilityAction } from "@/features/admin/actions";
import { AuditList } from "@/features/admin/components/audit-list";
import { AvailabilityCalendar } from "@/features/admin/components/availability-calendar";
import { ListingForm } from "@/features/admin/components/listing-form";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, formatDateTime, todayInDhaka } from "@/lib/admin/format";
import type { DetailPageProps } from "@/lib/admin/page";
import { firstDayOfMonth, lastDayOfMonth, monthOf } from "@/lib/dates/iso-date";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.listings.detail") };
}

async function ListingPage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("listings.view");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const api = adminApi();
  const listing = await api.listings.get(id);
  const { t, format, language } = await getI18n();
  if (!listing) return <NotFoundPanel />;
  const can = (permission: Parameters<typeof hasPermission>[1]) => hasPermission(staff.permissions, permission);
  const today = todayInDhaka();
  const month = monthOf(today);
  const [availability, reservations, activity] = await Promise.all([
    api.listings.availability(id, firstDayOfMonth(month), lastDayOfMonth(month)),
    can("reservations.view") ? api.reservations.list({ page: 1, pageSize: 6, listingId: id }) : null,
    can("audit.view") ? api.audit.list({ page: 1, pageSize: 6, q: id }) : null,
  ]);
  const moderation = can("listings.moderate") ? (
    <>
      {listing.status === "pending" || listing.status === "rejected" || listing.status === "draft" ? (
        <ActionButton action={setListingStatusAction.bind(null, id, "approved")} label={t("admin.listings.approve")} confirmTitle={t("admin.listings.approveTitle", { title: listing.title })} variant="primary" successMessage={t("admin.listings.moderated")} />
      ) : null}
      {listing.status === "pending" ? (
        <ActionButton action={requestListingChangesAction.bind(null, id)} label={t("admin.listings.requestChanges")} confirmTitle={t("admin.listings.requestChangesTitle")} confirmBody={t("admin.listings.requestChangesBody")} reason="required" variant="secondary" successMessage={t("admin.listings.moderated")} />
      ) : null}
      {listing.status === "pending" ? (
        <ActionButton action={setListingStatusAction.bind(null, id, "rejected")} label={t("admin.listings.reject")} confirmTitle={t("admin.listings.rejectTitle")} confirmBody={t("admin.listings.rejectBody")} reason="required" variant="danger" successMessage={t("admin.listings.moderated")} />
      ) : null}
      {listing.status === "approved" ? (
        <ActionButton action={setListingStatusAction.bind(null, id, "suspended")} label={t("admin.listings.suspend")} confirmTitle={t("admin.listings.suspendTitle")} confirmBody={t("admin.listings.suspendBody")} reason="required" variant="danger" successMessage={t("admin.listings.moderated")} />
      ) : null}
      {listing.status === "suspended" ? (
        <ActionButton action={setListingStatusAction.bind(null, id, "approved")} label={t("admin.listings.reinstate")} confirmTitle={t("admin.listings.approveTitle", { title: listing.title })} reason="required" variant="primary" successMessage={t("admin.listings.moderated")} />
      ) : null}
    </>
  ) : null;
  return (
    <>
      <PageHeader
        back={{ href: "/admin/listings", label: t("admin.nav.listings") }}
        title={listing.title}
        description={`${listing.area}, ${listing.city}`}
        actions={
          <>
            <StatusBadge status={listing.status} />
            <StatusBadge status={listing.visibility} />
            {can("listings.manage") && listing.status === "approved" ? (
              <ActionButton
                action={setVisibilityAction.bind(null, id, listing.visibility === "listed" ? "unlisted" : "listed")}
                label={t(listing.visibility === "listed" ? "admin.listings.unlist" : "admin.listings.list")}
                icon={listing.visibility === "listed" ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                confirmTitle={t(listing.visibility === "listed" ? "admin.listings.unlistTitle" : "admin.listings.listTitle")}
                successMessage={t("admin.listings.visibilityChanged")}
              />
            ) : null}
            {moderation}
            <ButtonLink href={`/admin/calendar?q=${encodeURIComponent(listing.title)}`} variant="secondary" size="sm">{t("admin.listingCards.calendar")}</ButtonLink>
            {can("reservations.create") && listing.status === "approved" && listing.visibility === "listed" ? (
              <ButtonLink href={`/admin/reservations/new?listing=${id}`} size="sm">{t("admin.booking.bookForGuest")}</ButtonLink>
            ) : null}
          </>
        }
      />

      <div className="mb-6 rounded-tile border border-teal/20 bg-teal-tint px-4 py-3 text-small text-teal-strong">
        {t("admin.listings.ownershipNote", { host: listing.hostName })}{" "}
        {listing.lastEditedBy ? t("admin.listings.lastEditedBy", { name: listing.lastEditedBy.name, when: formatDateTime(listing.updatedAt, language.dateLocale) }) : null}
      </div>

      <div className="grid gap-6 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-6">
          {can("listings.manage") ? (
            <div id="edit" className="scroll-mt-24">
            <ListingForm listingId={id} initial={{ title: listing.title, city: listing.city, area: listing.area, category: listing.category, nightlyPrice: listing.nightlyPrice, weekendPrice: listing.weekendPrice, cleaningFee: listing.cleaningFee, guests: listing.guests, bedrooms: listing.bedrooms, beds: listing.beds, baths: listing.baths, minNights: listing.minNights, instantBook: listing.instantBook, amenities: listing.amenities, photos: listing.photos, description: listing.description }} />
            </div>
          ) : (
            <Panel title={t("admin.listings.basics")}>
              <DetailList items={[{ label: t("admin.listings.nightlyPrice"), value: format.money(listing.nightlyPrice) }, { label: t("admin.listings.weekendPrice"), value: format.money(listing.weekendPrice) }, { label: t("admin.listings.guests"), value: format.number(listing.guests) }, { label: t("admin.listings.description"), value: listing.description }]} />
            </Panel>
          )}
        </div>
        <div className="grid content-start gap-6">
          <Panel title={t("admin.listings.summary")}>
            <DetailList
              columns={1}
              items={[
                { label: t("admin.common.host"), value: <TextLink href={`/admin/users/${listing.hostId}`}>{listing.hostName}</TextLink> },
                { label: t("admin.listings.rating"), value: listing.rating ? `${format.number(listing.rating)} ★ · ${t("admin.listings.reviews", { count: format.number(listing.reviewsCount) })}` : "—" },
                { label: t("admin.listings.createdOn"), value: format.date(dayOf(listing.createdAt), "dayMonthYear") },
                { label: t("admin.listings.listingId"), value: <code className="text-small">{listing.id}</code> },
              ]}
            />
          </Panel>
          <Panel title={t("admin.calendar.title")} description={t("admin.calendar.help")}>
            <AvailabilityCalendar listingId={id} month={month} initial={availability} today={today} editable={can("listings.manage")} />
          </Panel>
          {reservations ? (
            <Panel title={t("admin.nav.reservations")} actions={<TextLink href={`/admin/reservations?listing=${id}`}>{t("admin.actions.viewAll")}</TextLink>} flush>
              {reservations.items.length === 0 ? <p className="px-5 py-6 text-small text-ink-subtle">{t("admin.users.noBookings")}</p> : (
                <ul className="divide-y divide-border">
                  {reservations.items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <TextLink href={`/admin/reservations/${item.id}`}>{item.code}</TextLink>
                        <p className="text-caption text-ink-subtle">{item.guestName} · {format.date(item.checkIn, "dayMonth")} – {format.date(item.checkOut, "dayMonth")}</p>
                      </div>
                      <StatusBadge status={item.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          ) : null}
          {activity ? (
            <Panel title={t("admin.users.activity")} flush>
              <AuditList entries={activity.items} />
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}

export default adminPage(ListingPage);
