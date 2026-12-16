"use client";

/*
 * File: features/admin/components/guest-booking-wizard.tsx — "Book for guest" wizard (/admin/reservations/new).
 *
 * Why: staff book a stay for a guest who calls or walks in, in six steps: the place, the guest, dates and people
 * (checked for availability), the price, the payment, and a confirmation with a reason (kept in the audit log).
 *
 * `live` (web Sprint 12): bookings run on the Stayverz API. Then the dates step also shows the API's own words for
 * what is wrong; the price step says whether it books at once or goes to the host as a request; the payment step
 * offers "pending" (the guest pays in the app before the hold runs out) or "paid" (staff took the money; it is
 * recorded at once), and only "pending" for a request. With sample data it works on sample places and people.
 *
 * Server actions: features/admin/booking-actions.ts.
 */

import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { SelectField, TextareaField } from "@/components/admin/form-controls";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n, useT } from "@/lib/i18n/client";
import { initialsOf } from "@/lib/format/text";
import { cn } from "@/lib/utils/cn";
import type { IsoDate } from "@/lib/dates/iso-date";
import type { AdminReservation, BookingQuote, StaffPaymentMethod, StaffPaymentStatus } from "@/types/admin";
import { createGuestBookingAction, quoteGuestBookingAction, searchBookableListingsAction, searchGuestsAction, type BookableListing, type GuestOption } from "../booking-actions";

const STEPS = ["property", "guest", "dates", "price", "payment", "confirm"] as const;
type Step = (typeof STEPS)[number];

/** Debounced search through a server action. */
function useSearch<T>(search: (q: string) => Promise<{ ok: true; data: T[] } | { ok: false; message: string }>, initial: T[]) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<T[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    const timer = setTimeout(() => {
      start(async () => {
        const outcome = await search(q);
        if (outcome.ok) {
          setItems(outcome.data);
          setError(null);
        } else setError(outcome.message);
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [q, search]);
  return { q, setQ, items, error, pending };
}

function Choice({ selected, onSelect, children }: { selected: boolean; onSelect: () => void; children: React.ReactNode }) {
  return (
    <li>
      <button type="button" onClick={onSelect} aria-pressed={selected} className={cn("flex w-full items-center gap-3 rounded-tile border p-3 text-left transition-colors", selected ? "border-primary bg-primary-tint" : "border-border bg-surface hover:border-border-strong")}>
        {children}
        {selected ? <Check className="ml-auto size-5 shrink-0 text-primary-strong" aria-hidden="true" /> : null}
      </button>
    </li>
  );
}

export function GuestBookingWizard({ initialListing, initialGuest, today, live = false }: { initialListing: BookableListing | null; initialGuest: GuestOption | null; today: string; live?: boolean }) {
  const t = useT();
  const { format } = useI18n();
  const [step, setStep] = useState<Step>(initialListing ? (initialGuest ? "dates" : "guest") : "property");
  const [listing, setListing] = useState<BookableListing | null>(initialListing);
  const [guest, setGuest] = useState<GuestOption | null>(initialGuest);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [specialRequests, setSpecialRequests] = useState("");
  const [quote, setQuote] = useState<BookingQuote | null>(null);
  const [method, setMethod] = useState<StaffPaymentMethod>("cash");
  const [paymentStatus, setPaymentStatus] = useState<StaffPaymentStatus>("pending");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<AdminReservation | null>(null);
  const [busy, startBusy] = useTransition();
  const listings = useSearch(searchBookableListingsAction, initialListing ? [initialListing] : []);
  const guests = useSearch(searchGuestsAction, initialGuest ? [initialGuest] : []);
  const index = STEPS.indexOf(step);
  const request = () => ({ listingId: listing?.id ?? "", guestId: guest?.id ?? "", checkIn, checkOut, adults, children, specialRequests });

  const checkAvailability = () =>
    startBusy(async () => {
      setError(null);
      const outcome = await quoteGuestBookingAction(request());
      if (!outcome.ok) {
        setError(outcome.message);
        return;
      }
      setQuote(outcome.data);
      if (outcome.data.problems.length === 0) setStep("price");
    });

  if (created) {
    return (
      <div className="rounded-card border border-border/80 bg-surface shadow-card p-6">
        <p className="text-small font-semibold text-success">{t("admin.booking.createdTitle")}</p>
        <h2 className="mt-1 text-[22px] font-semibold text-ink">{created.code}</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div><dt className="text-caption text-ink-subtle">{t("admin.common.guest")}</dt><dd className="text-body text-ink">{created.guestName}</dd></div>
          <div><dt className="text-caption text-ink-subtle">{t("admin.reservations.listing")}</dt><dd className="text-body text-ink">{created.listingTitle}</dd></div>
          <div><dt className="text-caption text-ink-subtle">{t("admin.reservations.dates")}</dt><dd className="text-body text-ink">{`${format.date(created.checkIn, "dayMonthYear")} → ${format.date(created.checkOut, "dayMonthYear")}`}</dd></div>
          <div><dt className="text-caption text-ink-subtle">{t("admin.reservations.total")}</dt><dd className="text-body text-ink">{format.money(created.total)}</dd></div>
          <div><dt className="text-caption text-ink-subtle">{t("admin.booking.paymentStatus")}</dt><dd className="text-body text-ink">{t(`admin.status.${created.paymentStatus}`)}</dd></div>
          <div><dt className="text-caption text-ink-subtle">{t("admin.booking.createdBy")}</dt><dd className="text-body text-ink">{created.createdBy?.name}</dd></div>
        </dl>
        <p className="mt-4 rounded-control bg-warning-tint px-3 py-2 text-small text-warning">{live ? t("admin.booking.liveCreated") : t("admin.booking.mockPayment")}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <ButtonLink href={`/admin/reservations/${created.id}`}>{t("admin.booking.openReservation")}</ButtonLink>
          <ButtonLink href={`/admin/calendar?q=${encodeURIComponent(created.listingTitle)}`} variant="secondary">{t("admin.listingCards.calendar")}</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-5 wide:grid-cols-[220px_minmax(0,1fr)]">
      <ol className="flex gap-2 overflow-x-auto wide:flex-col" aria-label={t("admin.booking.steps")}>
        {STEPS.map((item, position) => (
          <li key={item} className={cn("flex shrink-0 items-center gap-2 rounded-sm px-3 py-2 text-small", item === step ? "bg-ink text-white" : position < index ? "text-ink" : "text-ink-subtle")} aria-current={item === step ? "step" : undefined}>
            <span className={cn("flex size-6 items-center justify-center rounded-full text-caption font-semibold", item === step ? "bg-white text-ink" : position < index ? "bg-success-tint text-success" : "bg-surface-subtle")}>{position < index ? <Check className="size-3.5" aria-hidden="true" /> : position + 1}</span>
            {t(`admin.booking.step.${item}`)}
          </li>
        ))}
      </ol>

      <section className="grid content-start gap-4 rounded-card border border-border/80 bg-surface shadow-card p-5">
        {step === "property" ? (
          <>
            <Input label={t("admin.booking.searchProperty")} value={listings.q} onChange={(event) => listings.setQ(event.target.value)} />
            {listings.error ? <p role="alert" className="text-small text-danger">{listings.error}</p> : null}
            <ul className="grid gap-2" aria-busy={listings.pending}>
              {listings.items.map((item) => (
                <Choice key={item.id} selected={listing?.id === item.id} onSelect={() => { setListing(item); setQuote(null); }}>
                  {item.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element -- listing photo URL
                    <img src={item.cover} alt="" className="size-14 shrink-0 rounded-sm object-cover" />
                  ) : <span className="size-14 shrink-0 rounded-sm bg-surface-subtle" />}
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink">{item.title}</span>
                    <span className="block truncate text-small text-ink-secondary">{item.location}</span>
                    <span className="block text-caption text-ink-subtle">{`${item.hostName} · ${format.money(item.nightlyPrice)} ${t("admin.listingCards.perNight")}`}</span>
                  </span>
                </Choice>
              ))}
              {!listings.pending && listings.items.length === 0 ? <li className="text-small text-ink-subtle">{t("admin.booking.noProperties")}</li> : null}
            </ul>
          </>
        ) : null}

        {step === "guest" ? (
          <>
            <p className="rounded-control bg-teal-tint px-3 py-2 text-small text-teal-strong">{t("admin.booking.guestNote")}</p>
            <Input label={t("admin.booking.searchGuest")} value={guests.q} onChange={(event) => guests.setQ(event.target.value)} />
            {guests.error ? <p role="alert" className="text-small text-danger">{guests.error}</p> : null}
            <ul className="grid gap-2" aria-busy={guests.pending}>
              {guests.items.map((item) => (
                <Choice key={item.id} selected={guest?.id === item.id} onSelect={() => { setGuest(item); setQuote(null); }}>
                  <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-teal-tint text-small font-semibold text-teal-strong">{initialsOf(item.name)}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink">{item.name}</span>
                    <span className="block truncate text-small text-ink-secondary">{[item.email, item.phone].filter(Boolean).join(" · ")}</span>
                    <span className="block text-caption text-ink-subtle">{`${item.id} · ${t("admin.booking.bookingCount", { count: format.number(item.bookings) })}${item.status !== "active" ? ` · ${t(`admin.status.${item.status as "blocked" | "suspended"}`)}` : ""}`}</span>
                  </span>
                </Choice>
              ))}
              {!guests.pending && guests.items.length === 0 ? <li className="text-small text-ink-subtle">{t("admin.booking.noGuests")}</li> : null}
            </ul>
          </>
        ) : null}

        {step === "dates" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={t("admin.reservations.checkIn")} type="date" min={today} value={checkIn} onChange={(event) => { setCheckIn(event.target.value); setQuote(null); }} />
              <Input label={t("admin.reservations.checkOut")} type="date" min={checkIn || today} value={checkOut} onChange={(event) => { setCheckOut(event.target.value); setQuote(null); }} />
              <Input label={t("admin.booking.adults")} type="number" min={1} max={listing?.maxGuests ?? 16} value={adults} onChange={(event) => setAdults(Math.max(1, Number(event.target.value) || 1))} />
              <Input label={t("admin.booking.children")} type="number" min={0} max={listing?.maxGuests ?? 16} value={children} onChange={(event) => setChildren(Math.max(0, Number(event.target.value) || 0))} />
            </div>
            <p className="text-small text-ink-subtle">{t("admin.booking.guestCount", { count: format.number(adults + children), max: format.number(listing?.maxGuests ?? 0), nights: format.number(listing?.minNights ?? 1) })}</p>
            <TextareaField ai="message" label={t("admin.booking.specialRequests")} value={specialRequests} onChange={(event) => setSpecialRequests(event.target.value)} rows={3} maxLength={1000} />
            {quote && quote.problems.length > 0 ? (
              <ul role="alert" className="grid gap-1 rounded-control bg-danger-tint px-3 py-2 text-small text-danger">
                {quote.problems.map((problem) => <li key={problem}>{t(`admin.booking.problem.${problem}`)}</li>)}
                {quote.conflicts.length > 0 ? <li>{t("admin.booking.conflicts", { dates: quote.conflicts.slice(0, 6).map((day) => format.date(day, "dayMonth")).join(", ") })}</li> : null}
                {/* live: the API's own words, e.g. the minimum stay */}
                {(quote.details ?? []).map((detail) => <li key={detail} className="text-caption">{detail}</li>)}
              </ul>
            ) : null}
          </>
        ) : null}

        {step === "price" && quote ? (
          <dl className="grid gap-2 text-body">
            <div className="flex justify-between gap-3"><dt className="text-ink-secondary">{t("admin.booking.nightsLine", { nights: format.number(quote.nights), price: format.money(Math.round(quote.nightsTotal / Math.max(1, quote.nights))) })}</dt><dd className="tabular-nums">{format.money(quote.nightsTotal)}</dd></div>
            {quote.nightly.some((night) => night.price !== quote.nightly[0]?.price) ? <p className="text-caption text-ink-subtle">{t("admin.booking.variablePrices")}</p> : null}
            <div className="flex justify-between gap-3"><dt className="text-ink-secondary">{t("admin.listings.cleaningFee")}</dt><dd className="tabular-nums">{format.money(quote.cleaningFee)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-secondary">{t("admin.booking.extraGuests")}</dt><dd className="tabular-nums">{format.money(quote.extraGuestFee)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-secondary">{t("admin.reservations.discount")}</dt><dd className="tabular-nums">{format.money(-quote.discount)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-secondary">{t("admin.booking.serviceFee", { rate: format.percent(quote.serviceFeeRate) })}</dt><dd className="tabular-nums">{format.money(quote.serviceFee)}</dd></div>
            <div className="flex justify-between gap-3 border-t border-border pt-2 font-semibold text-ink"><dt>{t("admin.reservations.total")}</dt><dd className="tabular-nums">{format.money(quote.total)}</dd></div>
            <div className="flex justify-between gap-3 text-small text-ink-subtle"><dt>{t("admin.reservations.hostPayout")}</dt><dd className="tabular-nums">{format.money(quote.hostPayout)}</dd></div>
            {live && quote.instant !== undefined ? (
              <p className={cn("mt-2 rounded-control px-3 py-2 text-small", quote.instant ? "bg-success-tint text-success" : "bg-warning-tint text-warning")}>
                {quote.instant ? t("admin.booking.liveInstant", { minutes: format.number(quote.holdMinutes ?? 0) }) : t("admin.booking.liveRequest")}
                {!quote.instant && quote.instantBookMissing?.length ? ` ${t("admin.booking.liveMissing", { what: quote.instantBookMissing.join(", ") })}` : ""}
              </p>
            ) : null}
          </dl>
        ) : null}

        {step === "payment" ? (
          <>
            <p className="rounded-control bg-warning-tint px-3 py-2 text-small text-warning">{live ? (quote?.instant === false ? t("admin.booking.livePaymentRequest") : t("admin.booking.livePaymentHelp")) : t("admin.booking.mockPayment")}</p>
            <SelectField label={t("admin.finance.method")} value={method} onChange={(event) => setMethod(event.target.value === "admin_recorded" ? "admin_recorded" : "cash")} options={[{ value: "cash", label: t("admin.method.cash") }, { value: "admin_recorded", label: t("admin.method.admin_recorded") }]} />
            <SelectField
              label={t("admin.booking.paymentStatus")}
              value={paymentStatus}
              onChange={(event) => setPaymentStatus(event.target.value === "paid" ? "paid" : event.target.value === "failed" ? "failed" : "pending")}
              // live: pending or paid (a request cannot be paid until the host accepts); sample: also failed
              options={(live ? (quote?.instant === false ? (["pending"] as const) : (["pending", "paid"] as const)) : (["pending", "paid", "failed"] as const)).map((value) => ({ value, label: t(`admin.status.${value}`) }))}
              helper={t(`admin.booking.paymentHelp.${paymentStatus}`)}
            />
          </>
        ) : null}

        {step === "confirm" && listing && guest && quote ? (
          <>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div><dt className="text-caption text-ink-subtle">{t("admin.reservations.listing")}</dt><dd className="text-body text-ink">{listing.title}</dd></div>
              <div><dt className="text-caption text-ink-subtle">{t("admin.booking.bookingOwner")}</dt><dd className="text-body text-ink">{`${guest.name} (${guest.id})`}</dd></div>
              <div><dt className="text-caption text-ink-subtle">{t("admin.reservations.dates")}</dt><dd className="text-body text-ink">{`${format.date(checkIn as IsoDate, "dayMonthYear")} → ${format.date(checkOut as IsoDate, "dayMonthYear")} · ${t("admin.booking.nights", { count: format.number(quote.nights) })}`}</dd></div>
              <div><dt className="text-caption text-ink-subtle">{t("admin.reservations.people")}</dt><dd className="text-body text-ink">{t("admin.booking.peopleLine", { adults: format.number(adults), children: format.number(children) })}</dd></div>
              <div><dt className="text-caption text-ink-subtle">{t("admin.reservations.total")}</dt><dd className="text-body font-semibold text-ink">{format.money(quote.total)}</dd></div>
              <div><dt className="text-caption text-ink-subtle">{t("admin.finance.method")}</dt><dd className="text-body text-ink">{`${t(`admin.method.${method}`)} · ${t(`admin.status.${paymentStatus}`)}`}</dd></div>
            </dl>
            <Input label={t("admin.booking.reason")} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} helper={t("admin.actions.reasonHelp")} />
          </>
        ) : null}

        {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}

        <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-4">
          {index > 0 ? <Button variant="ghost" onClick={() => { setError(null); setStep(STEPS[index - 1]!); }}>{t("admin.booking.back")}</Button> : <Link href="/admin/reservations" className="self-center text-small text-ink-secondary hover:underline">{t("admin.actions.cancel")}</Link>}
          {step === "property" ? <Button disabled={!listing} onClick={() => setStep("guest")}>{t("admin.booking.next")}</Button> : null}
          {step === "guest" ? <Button disabled={!guest || guest.status !== "active"} onClick={() => setStep("dates")}>{t("admin.booking.next")}</Button> : null}
          {step === "dates" ? <Button loading={busy} disabled={!checkIn || !checkOut} onClick={checkAvailability}>{t("admin.booking.checkAvailability")}</Button> : null}
          {step === "price" ? <Button onClick={() => setStep("payment")}>{t("admin.booking.next")}</Button> : null}
          {step === "payment" ? <Button onClick={() => setStep("confirm")}>{t("admin.booking.next")}</Button> : null}
          {step === "confirm" ? (
            <Button
              loading={busy}
              disabled={reason.trim().length < 5}
              onClick={() =>
                startBusy(async () => {
                  setError(null);
                  const outcome = await createGuestBookingAction({ ...request(), paymentMethod: method, paymentStatus }, reason);
                  if (outcome.ok) setCreated(outcome.data);
                  else setError(outcome.message);
                })
              }
            >
              {t("admin.booking.confirm")}
            </Button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
