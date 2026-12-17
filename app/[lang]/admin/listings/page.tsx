/*
 * File: app/[lang]/admin/listings/page.tsx — Listings (/admin/listings), redesigned in web Sprint 18.
 *
 * Why: every listing on Stayverz in one place: what waits for review, what is live, hidden or suspended.
 *
 * What it shows:
 *   - header: "Add property" — choose the host, then the basics; opens the new draft listing (the same flow as
 *     "Add new" → Property, features/admin/components/add-new.tsx). For staff with listings.moderate
 *     (config/add-new.ts). Works with the live API; the older "Create on behalf" page is kept for sample data.
 *   - five tiles (API only, GET /v1/admin/listings/overview through services/stayverz/people.ts): all listings
 *     (started this week), waiting for review (and how many for more than 48 hours), live, hidden, suspended —
 *     each opens its status tab
 *   - status tabs with counts, search, cards or table view, and bulk approve / reject / suspend for staff with
 *     listings.moderate (unchanged)
 */
import { Clock3, EyeOff, House, LayoutGrid, List, Plus, ShieldAlert, Sparkles } from "lucide-react";
import Link from "next/link";
import { ListingCards } from "@/features/admin/components/listing-cards";
import type { Metadata } from "next";
import { DataTable, FilterTabs, Pagination, type Column } from "@/components/admin/data-table";
import { BulkBar, BulkSelection, RowSelect } from "@/components/admin/bulk";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { bulkListingStatusAction } from "@/features/admin/actions";
import { MetricCard, NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { ADD_PERMISSIONS } from "@/config/add-new";
import { AddFormButton } from "@/features/admin/components/add-new";
import { listingsOverview } from "@/services/stayverz/people";
import { ButtonLink } from "@/components/ui/button";
import { hasPermission } from "@/config/admin-permissions";
import { CATEGORY_KEYS } from "@/features/admin/components/listing-options";
import { adminListingsApi, isLiveArea } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { dayOf, placeOf, readListQuery } from "@/lib/admin/format";
import type { ListPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import type { AdminListing } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.nav.listings") };
}

async function ListingsPage({ searchParams }: ListPageProps) {
  const { staff, allowed } = await staffWith("listings.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  // the Stayverz API once Listings are live (web Sprint 3): creating/editing for a host and booking links are hidden
  const live = isLiveArea("listings");
  const [{ t, format }, page, overview] = await Promise.all([getI18n(), adminListingsApi().list(readListQuery(params)), live ? listingsOverview() : Promise.resolve(null)]);
  // the console's status names → how many listings the API has in each (null: no figures, tabs show no counts)
  const counts: Record<string, number> | null = overview
    ? { "": overview.total, pending: overview.byStatus.in_review, approved: overview.byStatus.published, unlisted: overview.byStatus.unlisted, rejected: overview.byStatus.rejected, suspended: overview.byStatus.suspended, draft: overview.byStatus.draft }
    : null;
  const canAddProperty = hasPermission(staff.permissions, ADD_PERMISSIONS.property);
  const canModerate = hasPermission(staff.permissions, "listings.moderate");
  const view = params.view === "table" ? "table" : "cards";
  const viewHref = (next: "cards" | "table") => {
    const query = new URLSearchParams(Object.entries(params).flatMap(([key, value]) => (typeof value === "string" && key !== "view" ? [[key, value]] : [])));
    if (next === "table") query.set("view", "table");
    const text = query.toString();
    return text ? `/admin/listings?${text}` : "/admin/listings";
  };
  const columns: Column<AdminListing>[] = [
    ...(canModerate ? [{ key: "select", header: t("admin.bulk.select"), control: true, cell: (row: AdminListing) => <RowSelect id={row.id} label={row.title} /> }] : []),
    { key: "title", header: t("admin.listings.listingTitle"), cell: (row) => row.title, sort: "title" },
    { key: "host", header: t("admin.common.host"), cell: (row) => row.hostName, sort: "hostName" },
    { key: "place", header: t("admin.listings.location"), cell: (row) => placeOf(row) || "—", desktopOnly: true },
    { key: "category", header: t("admin.listings.category"), cell: (row) => (CATEGORY_KEYS.some((key) => key === row.category) ? t(`admin.category.${row.category as (typeof CATEGORY_KEYS)[number]}`) : row.category), desktopOnly: true },
    { key: "price", header: t("admin.listings.nightlyPrice"), cell: (row) => format.money(row.nightlyPrice), sort: "nightlyPrice", align: "right" },
    { key: "visibility", header: t("admin.listings.visibility"), cell: (row) => <StatusBadge status={row.visibility} />, desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
    { key: "updated", header: t("admin.common.updated"), cell: (row) => format.date(dayOf(row.updatedAt), "dayMonthYear"), sort: "updatedAt", desktopOnly: true },
  ];
  return (
    <>
      <PageHeader
        title={t("admin.listings.title")}
        description={t("admin.listings.subtitle")}
        actions={
          live ? (
            // web Sprint 18: "Add property" opens the host picker and basics form (as "Add new" → Property)
            canAddProperty ? <AddFormButton form="property" label={t("admin.listingsPage.addProperty")} canAddUser={hasPermission(staff.permissions, ADD_PERMISSIONS.user)} /> : null
          ) : hasPermission(staff.permissions, "listings.create") ? (
            <ButtonLink href="/admin/listings/new" size="sm" leadingIcon={<Plus className="size-4" aria-hidden="true" />}>{t("admin.listings.createOnBehalf")}</ButtonLink>
          ) : null
        }
      />
      {overview ? (
        <section className="mb-5 grid grid-cols-2 gap-3 tablet:grid-cols-3 wide:grid-cols-5">
          <MetricCard label={t("admin.listingsPage.tileAll")} value={format.number(overview.total)} icon={House} href="/admin/listings" note={t("admin.listingsPage.newThisWeek", { n: format.number(overview.newLast7Days) })} />
          <MetricCard
            label={t("admin.listingsPage.tileReview")}
            value={format.number(overview.byStatus.in_review)}
            icon={Clock3}
            tone={overview.reviewOver48h ? "warning" : "neutral"}
            href="/admin/listings?status=pending"
            note={overview.reviewOver48h ? t("admin.listingsPage.over48h", { n: format.number(overview.reviewOver48h) }) : undefined}
          />
          <MetricCard label={t("admin.listingsPage.tileLive")} value={format.number(overview.byStatus.published)} icon={Sparkles} tone="success" href="/admin/listings?status=approved" />
          <MetricCard label={t("admin.listingsPage.tileHidden")} value={format.number(overview.byStatus.unlisted)} icon={EyeOff} href="/admin/listings?status=unlisted" />
          <MetricCard label={t("admin.status.suspended")} value={format.number(overview.byStatus.suspended)} icon={ShieldAlert} tone={overview.byStatus.suspended ? "danger" : "neutral"} href="/admin/listings?status=suspended" note={t("admin.listingsPage.rejectedNote", { n: format.number(overview.byStatus.rejected) })} />
        </section>
      ) : null}
      <FilterTabs
        pathname="/admin/listings"
        params={params}
        name="status"
        options={[{ value: "", label: t("admin.common.all"), count: counts?.[""] }, ...((live ? ["pending", "approved", "unlisted", "rejected", "suspended", "draft"] : ["pending", "approved", "rejected", "suspended", "draft"]) as ("pending" | "approved" | "unlisted" | "rejected" | "suspended" | "draft")[]).map((value) => ({ value, label: t(`admin.status.${value}`), count: counts?.[value] }))]}
      />
      <ListToolbar
        placeholder={t("admin.listings.search")}
        actions={
          <span role="group" aria-label={t("admin.listingCards.viewMode")} className="inline-flex rounded-sm border border-border p-0.5">
            {(["cards", "table"] as const).map((mode) => (
              <Link key={mode} href={viewHref(mode)} aria-current={view === mode ? "page" : undefined} className={view === mode ? "inline-flex h-8 items-center gap-1.5 rounded-[5px] bg-ink px-3 text-small font-medium text-white" : "inline-flex h-8 items-center gap-1.5 rounded-[5px] px-3 text-small font-medium text-ink-secondary hover:bg-surface-subtle"}>
                {mode === "cards" ? <LayoutGrid className="size-4" aria-hidden="true" /> : <List className="size-4" aria-hidden="true" />}
                {t(mode === "cards" ? "admin.listingCards.cardView" : "admin.listingCards.tableView")}
              </Link>
            ))}
          </span>
        }
      />
      <BulkSelection>
        {canModerate ? (
          <BulkBar
            pageIds={page.items.map((row) => row.id)}
            action={bulkListingStatusAction}
            options={[
              { value: "approved", label: t("admin.listings.approve"), confirmTitle: t("admin.bulk.approveListings"), reason: "optional" },
              { value: "rejected", label: t("admin.listings.reject"), confirmTitle: t("admin.bulk.rejectListings"), reason: "required", variant: "secondary" },
              { value: "suspended", label: t("admin.listings.suspend"), confirmTitle: t("admin.bulk.suspendListings"), reason: "required", variant: "danger" },
            ]}
          />
        ) : null}
        {view === "table" ? (
          <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/listings/${row.id}`} pathname="/admin/listings" params={params} />
        ) : page.items.length === 0 ? (
          <DataTable page={page} columns={columns} rowKey={(row) => row.id} pathname="/admin/listings" params={params} />
        ) : (
          <>
            <ListingCards
              listings={page.items}
              t={t}
              format={format}
              can={{ manage: hasPermission(staff.permissions, "listings.manage") && !live, moderate: canModerate, book: hasPermission(staff.permissions, "reservations.create") && (!live || isLiveArea("reservations")), reservations: hasPermission(staff.permissions, "reservations.view") && !live, live }}
            />
            <div className="mt-4 overflow-hidden rounded-card border border-border/80 bg-surface shadow-card"><Pagination page={page} pathname="/admin/listings" params={params} /></div>
          </>
        )}
      </BulkSelection>
    </>
  );
}

export default adminPage(ListingsPage);
