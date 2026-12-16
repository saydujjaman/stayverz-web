/*
 * File: app/[lang]/admin/reservations/new/page.tsx — staff book a stay for a guest (/admin/reservations/new).
 *
 * Why: a guest calls Stayverz and asks staff to book for them. With sample data the booking wizard works on sample
 * listings and people. With Reservations live (web Sprint 12) it books on the Stayverz API: places and people come
 * from the live Listings and Users areas, the price and checks from POST /v1/admin/bookings/preview, and the booking
 * from POST /v1/admin/bookings (same rules as when the guest books; the reason is kept). ?listing= and ?guest=
 * (ids) start the wizard with that place or person. Needs reservations.create.
 */
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { NoAccess, PageHeader } from "@/components/admin/ui";
import type { BookableListing, GuestOption } from "@/features/admin/booking-actions";
import { GuestBookingWizard } from "@/features/admin/components/guest-booking-wizard";
import { todayInDhaka } from "@/lib/admin/format";
import { adminApi, adminListingsApi, adminUsersApi, isLiveArea } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.booking.bookForGuest") };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const one = (value: string | string[] | undefined) => (typeof value === "string" && /^[a-z0-9_.:-]{1,80}$/i.test(value) ? value : null);

async function Wizard({ searchParams }: Props) {
  await connection();
  const params = await searchParams;
  const listingId = one(params.listing);
  const guestId = one(params.guest);
  // live: the Stayverz API's listings and members; sample: the sample ones
  const live = isLiveArea("reservations");
  const [listing, guest] = await Promise.all([
    listingId ? (live ? adminListingsApi() : adminApi().listings).get(listingId).catch(() => null) : null,
    guestId ? (live ? adminUsersApi() : adminApi().users).get(guestId).catch(() => null) : null,
  ]);
  const initialListing: BookableListing | null =
    listing && listing.status === "approved" && listing.visibility === "listed"
      ? { id: listing.id, title: listing.title, location: `${listing.area}, ${listing.city}`, hostName: listing.hostName, nightlyPrice: listing.nightlyPrice, cover: listing.photos[0]?.url ?? null, maxGuests: listing.guests, minNights: listing.minNights }
      : null;
  const initialGuest: GuestOption | null = guest && (live || guest.role === "guest") ? { id: guest.id, name: guest.name, email: guest.email, phone: guest.phone, status: guest.status, bookings: guest.bookingsCount } : null;
  return <GuestBookingWizard initialListing={initialListing} initialGuest={initialGuest} today={todayInDhaka()} live={live} />;
}

async function NewGuestBookingPage({ searchParams }: Props) {
  const { allowed } = await staffWith("reservations.create");
  if (!allowed) return <NoAccess />;
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("admin.booking.bookForGuest")} description={t("admin.booking.subtitle")} back={{ href: "/admin/reservations", label: t("admin.nav.reservations") }} />
      <Suspense fallback={null}>
        <Wizard searchParams={searchParams} />
      </Suspense>
    </>
  );
}

export default adminPage(NewGuestBookingPage);
