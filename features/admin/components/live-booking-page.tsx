/*
 * File: features/admin/components/live-booking-page.tsx — one booking on the Stayverz API (web Sprint 5).
 *
 * Why: when Reservations is live, /admin/reservations/[id] shows the booking as the API has it: the stay, both
 * people with their contacts, the money (price lines, payments, refunds, the host's earning), change requests,
 * open follow-ups and the full history. Staff with reservations.manage can change dates / guests and cancel (for
 * Stayverz, the guest or the host); both open a PreviewDialog that shows the API's figures before anything happens.
 *
 * Data: services/stayverz/bookings.ts (GET /v1/admin/bookings/:id). Actions: features/admin/booking-live-actions.ts.
 * Rendered by app/[lang]/admin/reservations/[id]/page.tsx; this is a server component.
 */
import { Ban, CalendarClock } from "lucide-react";
import type { ReactNode } from "react";
import { DetailList, PageHeader, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import { PreviewDialog } from "@/components/admin/preview-dialog";
import { cancelBookingAction, changeBookingAction, previewCancelAction, previewChangeAction } from "@/features/admin/booking-live-actions";
import { formatDateTime, placeOf, todayInDhaka } from "@/lib/admin/format";
import type { I18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import type { LiveBooking, LivePerson } from "@/services/stayverz/bookings";

/** "late_payment" → "Late payment" for API words that have no translation yet. */
const humanize = (value: string) => (value ? value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ") : "—");

export function LiveBookingPage({ booking: b, i18n, canManage }: { booking: LiveBooking; i18n: I18n; canManage: boolean }) {
  const { t, format, language } = i18n;
  const when = (iso: string | null) => (iso ? formatDateTime(iso, language.dateLocale) : "—");
  /** A translated word for an API value, or the value made readable. */
  const word = (prefix: string, value: string | null) => (value ? t(`${prefix}.${value}` as MessageKey) || humanize(value) : "—");
  const place = placeOf({ area: b.place.area, city: b.place.city || b.place.district });

  const personBlock = (p: LivePerson | null): ReactNode =>
    p ? (
      <div className="grid gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <TextLink href={`/admin/users/${p.id}`}>{p.displayName || "—"}</TextLink>
          {p.identityVerified ? <StatusBadge status="verified" /> : <StatusBadge status="unverified" />}
        </span>
        {p.email ? <a href={`mailto:${p.email}`} className="text-small text-ink-secondary hover:underline">{p.email}</a> : null}
        {p.phone ? <a href={`tel:${p.phone}`} className="text-small text-ink-secondary hover:underline">{p.phone}</a> : null}
      </div>
    ) : (
      "—"
    );

  const partyLine = [
    t("admin.bookings.guestsCount", { count: format.number(b.guests) }),
    b.party.children ? t("admin.bookings.childrenCount", { count: format.number(b.party.children) }) : null,
    b.party.infants ? t("admin.bookings.infantsCount", { count: format.number(b.party.infants) }) : null,
    b.party.pets ? t("admin.bookings.petsCount", { count: format.number(b.party.pets) }) : null,
  ].filter(Boolean).join(" · ");

  // the money lines a guest saw at checkout; zero lines are left out
  const priceLines: { label: string; value: number; minus?: boolean }[] = [
    { label: t("admin.bookings.nightsTotal", { count: format.number(b.nights) }), value: b.money.nightsTotal },
    { label: t("admin.bookings.cleaningFee"), value: b.money.cleaningFee },
    { label: t("admin.bookings.extraGuestFee"), value: b.money.extraGuestFee },
    { label: t("admin.bookings.extraFees"), value: b.money.extraFees },
    { label: t("admin.bookings.hostDiscount"), value: b.money.hostDiscount, minus: true },
  ].filter((line) => line.value !== 0);

  // change dialog: the current values as the starting point, no dates in the past
  const changeDialog = (
    <PreviewDialog
      label={t("admin.bookings.change")}
      title={t("admin.bookings.changeTitle", { code: b.code })}
      description={t("admin.bookings.changeHelp")}
      icon={<CalendarClock className="size-4" aria-hidden="true" />}
      fields={[
        { name: "checkIn", label: t("admin.reservations.checkIn"), type: "date", initial: b.checkIn, required: true, min: todayInDhaka() },
        { name: "checkOut", label: t("admin.reservations.checkOut"), type: "date", initial: b.checkOut, required: true, min: todayInDhaka() },
        { name: "guests", label: t("admin.listings.guests"), type: "number", initial: String(b.guests), required: true, min: 1, max: 500 },
      ]}
      preview={previewChangeAction.bind(null, b.id)}
      action={changeBookingAction.bind(null, b.id)}
      submitLabel={t("admin.bookings.changeSubmit")}
      successMessage={t("admin.bookings.changed")}
    />
  );
  const cancelDialog = (
    <PreviewDialog
      label={t("admin.reservations.cancel")}
      title={t("admin.reservations.cancelTitle", { code: b.code })}
      description={t("admin.bookings.cancelHelp")}
      icon={<Ban className="size-4" aria-hidden="true" />}
      variant="danger"
      submitVariant="danger"
      fields={[
        {
          name: "onBehalfOf",
          label: t("admin.bookings.onBehalfOf"),
          type: "select",
          initial: "stayverz",
          required: true,
          options: [
            { value: "stayverz", label: t("admin.bookings.forStayverz") },
            { value: "guest", label: t("admin.bookings.forGuest") },
            { value: "host", label: t("admin.bookings.forHost") },
          ],
        },
      ]}
      preview={previewCancelAction.bind(null, b.id)}
      action={cancelBookingAction.bind(null, b.id)}
      submitLabel={t("admin.bookings.cancelSubmit")}
      successMessage={t("admin.reservations.updated")}
    />
  );
  // why a change is not offered (shown under the header for staff who could otherwise change it)
  const changeBlocked = canManage && !b.staff.canChange && b.staff.changeBlockedBy && b.staff.changeBlockedBy !== "status" ? word("admin.bookings.blocked", b.staff.changeBlockedBy) : null;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/reservations", label: t("admin.nav.reservations") }}
        title={b.code}
        description={b.listing.hotelTitle ? `${b.listing.hotelTitle} · ${b.listing.title}` : b.listing.title}
        actions={
          <>
            <StatusBadge status={b.status} />
            {canManage && b.staff.canChange ? changeDialog : null}
            {canManage && b.staff.canCancel ? cancelDialog : null}
          </>
        }
      />

      {/* things that need someone: open follow-ups, a hold waiting for payment or an answer, an identity check */}
      {b.followUps.length || b.waitingForVerification || (b.status === "pending_payment" && b.holdExpiresAt) || (b.status === "requested" && b.requestExpiresAt) || changeBlocked ? (
        <div className="mb-6 grid gap-2">
          {b.followUps.map((f) => (
            <p key={f.id} className="rounded-control bg-warning-tint px-3 py-2 text-small text-warning">
              {word("admin.bookings.followUp", f.kind)}{f.note ? ` — ${f.note}` : ""} · {when(f.at)}
            </p>
          ))}
          {b.waitingForVerification ? <p className="rounded-control bg-warning-tint px-3 py-2 text-small text-warning">{t("admin.bookings.waitingVerification")}</p> : null}
          {b.status === "pending_payment" && b.holdExpiresAt ? <p className="rounded-control bg-surface-subtle px-3 py-2 text-small text-ink-secondary">{t("admin.bookings.holdUntil", { when: when(b.holdExpiresAt) })}</p> : null}
          {b.status === "requested" && b.requestExpiresAt ? <p className="rounded-control bg-surface-subtle px-3 py-2 text-small text-ink-secondary">{t("admin.bookings.requestUntil", { when: when(b.requestExpiresAt) })}</p> : null}
          {changeBlocked ? <p className="rounded-control bg-surface-subtle px-3 py-2 text-small text-ink-secondary">{changeBlocked}</p> : null}
        </div>
      ) : null}

      <div className="grid gap-6 wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-6">
          <Panel title={t("admin.reservations.stay")}>
            <DetailList
              items={[
                { label: t("admin.reservations.checkIn"), value: `${format.date(b.checkIn, "long")} · ${when(b.checkInAt)}` },
                { label: t("admin.reservations.checkOut"), value: `${format.date(b.checkOut, "long")} · ${when(b.checkOutAt)}` },
                { label: t("admin.reservations.nights"), value: format.number(b.nights) },
                { label: t("admin.listings.guests"), value: partyLine },
                ...(b.units > 1 ? [{ label: t("admin.bookings.rooms"), value: format.number(b.units) }] : []),
                { label: t("admin.reservations.listing"), value: <TextLink href={`/admin/listings/${b.listing.id}`}>{b.listing.title || "—"}</TextLink> },
                { label: t("admin.listings.location"), value: [b.place.addressLine, place].filter(Boolean).join(", ") || t("admin.listings.noLocation") },
                { label: t("admin.bookings.policy"), value: `${word("admin.bookings.policyName", b.cancellationPolicy)}${b.ratePlan === "non_refundable" ? ` · ${t("admin.bookings.nonRefundableRate")}` : ""}` },
                { label: t("admin.bookings.howBooked"), value: t(b.instant ? "admin.bookings.instant" : "admin.bookings.request") },
                { label: t("admin.reservations.booked"), value: when(b.createdAt) },
              ]}
            />
            {b.guestMessage ? (
              <div className="mt-4 rounded-tile bg-surface-subtle p-3 text-small">
                <p className="font-semibold text-ink">{t("admin.bookings.guestMessage")}</p>
                <p className="mt-1 whitespace-pre-line text-ink-secondary">{b.guestMessage}</p>
              </div>
            ) : null}
          </Panel>

          <Panel title={t("admin.reservations.people")}>
            <DetailList items={[{ label: t("admin.common.guest"), value: personBlock(b.guest) }, { label: t("admin.common.host"), value: personBlock(b.host) }]} />
          </Panel>

          {b.cancellation ? (
            <Panel title={t("admin.bookings.cancellation")}>
              <DetailList
                items={[
                  { label: t("admin.bookings.cancelledAt"), value: when(b.cancellation.at) },
                  { label: t("admin.bookings.cancelledBy"), value: `${word("admin.bookings.role", b.cancellation.by)}${b.cancellation.staffName ? ` · ${b.cancellation.staffName}` : ""}` },
                  { label: t("admin.audit.reason"), value: b.cancellation.reason ?? "—" },
                  { label: t("admin.bookings.refundDue"), value: b.cancellation.refundDue == null ? "—" : format.money(b.cancellation.refundDue) },
                ]}
              />
            </Panel>
          ) : null}

          {b.changes.length ? (
            <Panel title={t("admin.bookings.changes")} flush>
              <ul className="divide-y divide-border">
                {b.changes.map((c) => (
                  <li key={c.id} className="grid gap-1 px-5 py-3.5 text-small">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{c.code}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="text-ink-secondary">
                      {format.date(c.checkIn, "dayMonth")} – {format.date(c.checkOut, "dayMonthYear")} · {t("admin.bookings.guestsCount", { count: format.number(c.guests) })} · {t("admin.bookings.guestDifference")}: {format.money(c.guestDelta)}
                    </p>
                    <p className="text-caption text-ink-subtle">
                      {word("admin.bookings.role", c.requestedRole)}{c.requestedBy ? ` · ${c.requestedBy}` : ""} · {when(c.at)}{c.message ? ` — ${c.message}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <Panel title={t("admin.bookings.history")} flush>
            <ol className="divide-y divide-border">
              {b.events.map((e, index) => (
                <li key={`${e.at}-${index}`} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 text-small">
                  <div className="min-w-0">
                    <span className="flex flex-wrap items-center gap-1.5">
                      {e.from ? <><StatusBadge status={e.from} /><span aria-hidden="true">→</span></> : null}
                      <StatusBadge status={e.to} />
                    </span>
                    {e.note ? <p className="mt-1 text-caption text-ink-secondary">{e.note}</p> : null}
                  </div>
                  <span className="text-caption text-ink-subtle">{word("admin.bookings.role", e.by)} · {when(e.at)}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="grid content-start gap-6">
          <Panel title={t("admin.reservations.payment")} actions={<StatusBadge status={b.payment} />}>
            <dl className="grid gap-2 text-[14px]">
              {priceLines.map((line) => (
                <div key={line.label} className="flex justify-between gap-4"><dt className="text-ink-secondary">{line.label}</dt><dd className="tabular-nums">{line.minus ? `− ${format.money(line.value)}` : format.money(line.value)}</dd></div>
              ))}
              <div className="flex justify-between gap-4 border-t border-border pt-2"><dt className="text-ink-secondary">{t("admin.reservations.subtotal")}</dt><dd className="tabular-nums">{format.money(b.money.subtotal)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-ink-secondary">{t("admin.finance.serviceFees")}</dt><dd className="tabular-nums">{format.money(b.money.serviceFee)}</dd></div>
              {b.money.platformDiscount ? (
                <div className="flex justify-between gap-4"><dt className="text-ink-secondary">{b.couponCode ? t("admin.reservations.discountWith", { code: b.couponCode }) : t("admin.reservations.discount")}</dt><dd className="tabular-nums">− {format.money(b.money.platformDiscount)}</dd></div>
              ) : null}
              <div className="mt-1 flex justify-between gap-4 border-t border-border pt-3 font-semibold"><dt>{t("admin.reservations.total")}</dt><dd className="tabular-nums">{format.money(b.money.total)}</dd></div>
              {b.money.creditApplied ? <div className="flex justify-between gap-4 text-ink-secondary"><dt>{t("admin.bookings.creditApplied")}</dt><dd className="tabular-nums">− {format.money(b.money.creditApplied)}</dd></div> : null}
              {b.money.giftCardApplied ? <div className="flex justify-between gap-4 text-ink-secondary"><dt>{t("admin.bookings.giftCardApplied")}</dt><dd className="tabular-nums">− {format.money(b.money.giftCardApplied)}</dd></div> : null}
              {b.money.amountDue ? <div className="flex justify-between gap-4 text-warning"><dt>{t("admin.bookings.amountDue")}</dt><dd className="tabular-nums">{format.money(b.money.amountDue)}</dd></div> : null}
              {b.refunded ? <div className="flex justify-between gap-4 text-ink-secondary"><dt>{t("admin.bookings.refunded")}</dt><dd className="tabular-nums">− {format.money(b.refunded)}</dd></div> : null}
            </dl>
            {b.earning ? (
              <dl className="mt-4 grid gap-2 border-t border-border pt-4 text-[14px]">
                <div className="flex justify-between gap-4 text-ink-secondary"><dt>{t("admin.bookings.commissionPercent", { percent: format.number(b.earning.commissionPercent) })}</dt><dd className="tabular-nums">{format.money(b.earning.commission)}</dd></div>
                <div className="flex justify-between gap-4 font-semibold"><dt>{t("admin.reservations.hostPayout")}</dt><dd className="tabular-nums">{format.money(b.earning.net)}</dd></div>
                <div className="flex items-center justify-between gap-4 text-small text-ink-secondary"><dt>{t("admin.bookings.payoutState")}</dt><dd className="flex items-center gap-2"><StatusBadge status={b.earning.status} />{when(b.earning.dueAt)}</dd></div>
              </dl>
            ) : null}
          </Panel>

          <Panel title={t("admin.booking.payments")} flush>
            {b.payments.length === 0 ? <p className="px-5 py-4 text-small text-ink-subtle">{t("admin.bookings.noPayments")}</p> : (
              <ul className="divide-y divide-border">
                {b.payments.map((p) => (
                  <li key={p.id} className="grid gap-0.5 px-5 py-3 text-small">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold tabular-nums text-ink">{format.money(p.amount)}</span>
                      <StatusBadge status={p.status} />
                    </div>
                    <p className="text-caption text-ink-secondary">
                      {word("admin.bookings.purpose", p.purpose)} · {word("admin.bookings.provider", p.provider)}{p.method ? ` (${humanize(p.method)})` : ""} · {when(p.at)}
                    </p>
                    {p.reference ? <p className="text-caption text-ink-subtle">{t("admin.bookings.reference")}: {p.reference}</p> : null}
                    {p.refunded ? <p className="text-caption text-ink-subtle">{t("admin.bookings.refunded")}: {format.money(p.refunded)}</p> : null}
                    {p.failureReason ? <p className="text-caption text-danger">{p.failureReason}</p> : null}
                    {p.recordedBy ? <p className="text-caption text-ink-subtle">{t("admin.bookings.recordedBy", { name: p.recordedBy })}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {b.refunds.length ? (
            <Panel title={t("admin.bookings.refunds")} flush>
              <ul className="divide-y divide-border">
                {b.refunds.map((r) => (
                  <li key={r.id} className="grid gap-0.5 px-5 py-3 text-small">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold tabular-nums text-ink">{format.money(r.amount)}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="text-caption text-ink-secondary">{word("admin.bookings.refundReason", r.reason)} · {when(r.completedAt ?? r.at)}{r.completedBy ? ` · ${r.completedBy}` : ""}</p>
                    {r.note ? <p className="text-caption text-ink-subtle">{r.note}</p> : null}
                    {r.status === "failed" || r.status === "manual_required" ? (r.lastError ? <p className="text-caption text-danger">{r.lastError}</p> : null) : null}
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}
