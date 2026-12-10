/*
 * File: app/[lang]/admin/reservations/[id]/page.tsx — one booking (/admin/reservations/:id).
 *
 * Why: staff open a booking to see the stay, the people and the money, and to act on it.
 *
 * Data: with Reservations live (web Sprint 5) the Stayverz API — GET /v1/admin/bookings/:id, rendered by
 * features/admin/components/live-booking-page.tsx with change-dates and cancel dialogs that preview the money
 * first. With sample data the original page (confirm / decline / cancel and the sample payment buttons).
 * Needs reservations.view; acting needs reservations.manage (API: bookings.read / bookings.manage).
 */
import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/action-button";
import { DetailList, NoAccess, NotFoundPanel, PageHeader, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { setReservationStatusAction } from "@/features/admin/actions";
import { setReservationPaymentAction } from "@/features/admin/booking-actions";
import { adminApi, getLiveBooking, isLiveArea } from "@/lib/api/admin";
import { LiveBookingPage } from "@/features/admin/components/live-booking-page";
import { staffWith } from "@/lib/auth/admin";
import { formatDateTime } from "@/lib/admin/format";
import type { DetailPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.reservations.detail") };
}

async function ReservationPage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("reservations.view");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const canManage = hasPermission(staff.permissions, "reservations.manage");
  if (isLiveArea("reservations")) {
    const [i18n, booking] = await Promise.all([getI18n(), getLiveBooking(id)]);
    return booking ? <LiveBookingPage booking={booking} i18n={i18n} canManage={canManage} /> : <NotFoundPanel />;
  }
  const [{ t, format, language }, item] = await Promise.all([getI18n(), adminApi().reservations.get(id)]);
  if (!item) return <NotFoundPanel />;
  const canPay = hasPermission(staff.permissions, "finance.manage");
  const payMoves: ("paid" | "failed" | "refunded")[] = item.paymentStatus === "pending" ? ["paid", "failed"] : item.paymentStatus === "failed" ? ["paid"] : item.paymentStatus === "paid" ? ["refunded"] : [];
  const payLabel = { paid: t("admin.booking.markPaid"), failed: t("admin.booking.markFailed"), refunded: t("admin.booking.markRefunded") };
  return (
    <>
      <PageHeader
        back={{ href: "/admin/reservations", label: t("admin.nav.reservations") }}
        title={item.code}
        description={item.listingTitle}
        actions={
          <>
            <StatusBadge status={item.status} />
            {canManage && item.status === "pending" ? (
              <>
                <ActionButton action={setReservationStatusAction.bind(null, item.id, "confirmed")} label={t("admin.reservations.confirm")} confirmTitle={t("admin.reservations.confirmTitle")} variant="primary" successMessage={t("admin.reservations.updated")} />
                <ActionButton action={setReservationStatusAction.bind(null, item.id, "declined")} label={t("admin.reservations.decline")} confirmTitle={t("admin.reservations.declineTitle")} reason="required" variant="danger" successMessage={t("admin.reservations.updated")} />
              </>
            ) : null}
            {canManage && item.status === "confirmed" ? (
              <ActionButton action={setReservationStatusAction.bind(null, item.id, "cancelled")} label={t("admin.reservations.cancel")} confirmTitle={t("admin.reservations.cancelTitle", { code: item.code })} confirmBody={t("admin.reservations.cancelBody")} reason="required" variant="danger" successMessage={t("admin.reservations.updated")} />
            ) : null}
          </>
        }
      />
      <div className="grid gap-6 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-6">
          <Panel title={t("admin.reservations.stay")}>
            <DetailList
              items={[
                { label: t("admin.reservations.checkIn"), value: format.date(item.checkIn, "long") },
                { label: t("admin.reservations.checkOut"), value: format.date(item.checkOut, "long") },
                { label: t("admin.reservations.nights"), value: format.number(item.nights) },
                { label: t("admin.listings.guests"), value: format.number(item.guests) },
                { label: t("admin.reservations.listing"), value: <TextLink href={`/admin/listings/${item.listingId}`}>{item.listingTitle}</TextLink> },
                { label: t("admin.reservations.booked"), value: formatDateTime(item.createdAt, language.dateLocale) },
              ]}
            />
          </Panel>
          <Panel title={t("admin.reservations.people")}>
            <DetailList
              items={[
                { label: t("admin.common.guest"), value: <TextLink href={`/admin/users/${item.guestId}`}>{item.guestName}</TextLink> },
                { label: t("admin.common.host"), value: <TextLink href={`/admin/users/${item.hostId}`}>{item.hostName}</TextLink> },
                ...(item.adults !== undefined ? [{ label: t("admin.booking.party"), value: t("admin.booking.peopleLine", { adults: format.number(item.adults), children: format.number(item.children ?? 0) }) }] : []),
                ...(item.specialRequests ? [{ label: t("admin.booking.specialRequests"), value: item.specialRequests }] : []),
                ...(item.createdBy ? [{ label: t("admin.booking.createdBy"), value: <TextLink href={`/admin/admins/${item.createdBy.id}`}>{item.createdBy.name}</TextLink> }] : []),
                ...(item.createdReason ? [{ label: t("admin.audit.reason"), value: item.createdReason }] : []),
              ]}
            />
          </Panel>
        </div>
        <Panel title={t("admin.reservations.payment")} actions={<StatusBadge status={item.paymentStatus} />}>
          <dl className="grid gap-2 text-[14px]">
            {[
              [t("admin.reservations.subtotal"), format.money(item.subtotal)],
              [item.couponCode ? t("admin.reservations.discountWith", { code: item.couponCode }) : t("admin.reservations.discount"), item.discount ? `− ${format.money(item.discount)}` : "—"],
              [t("admin.finance.serviceFees"), format.money(item.serviceFee)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4"><dt className="text-ink-secondary">{label}</dt><dd className="tabular-nums">{value}</dd></div>
            ))}
            <div className="mt-1 flex justify-between gap-4 border-t border-border pt-3 font-semibold"><dt>{t("admin.reservations.guestPaid")}</dt><dd className="tabular-nums">{format.money(item.total)}</dd></div>
            <div className="flex justify-between gap-4 text-ink-secondary"><dt>{t("admin.finance.commission")}</dt><dd className="tabular-nums">{format.money(item.commission)}</dd></div>
            <div className="flex justify-between gap-4 text-ink-secondary"><dt>{t("admin.reservations.hostPayout")}</dt><dd className="tabular-nums">{format.money(item.hostPayout)}</dd></div>
            {item.paymentMethod ? <div className="flex justify-between gap-4 text-ink-secondary"><dt>{t("admin.finance.method")}</dt><dd>{t(`admin.method.${item.paymentMethod}`)}</dd></div> : null}
          </dl>
          {item.createdBy ? <p className="mt-3 rounded-control bg-warning-tint px-3 py-2 text-small text-warning">{t("admin.booking.mockPayment")}</p> : null}
          {canPay && item.createdBy && payMoves.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {payMoves.map((move) => (
                <ActionButton key={move} action={setReservationPaymentAction.bind(null, item.id, move)} label={payLabel[move]} confirmTitle={t("admin.booking.paymentTitle")} reason="required" variant={move === "paid" ? "primary" : "danger"} successMessage={t("admin.booking.paymentUpdated")} />
              ))}
            </div>
          ) : null}
          {item.paymentHistory && item.paymentHistory.length > 0 ? (
            <div className="mt-5 border-t border-border pt-4">
              <h3 className="text-small font-semibold text-ink">{t("admin.booking.payments")}</h3>
              <ol className="mt-2 grid gap-2">
                {item.paymentHistory.map((event) => (
                  <li key={`${event.at}-${event.status}`} className="flex flex-wrap items-center justify-between gap-2 text-small">
                    <StatusBadge status={event.status} />
                    <span className="text-ink-secondary">{`${event.by?.name ?? "—"} · ${formatDateTime(event.at, language.dateLocale)}`}</span>
                    {event.note ? <span className="w-full text-caption text-ink-subtle">{event.note}</span> : null}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </Panel>
      </div>
    </>
  );
}

export default adminPage(ReservationPage);
