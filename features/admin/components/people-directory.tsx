/*
 * File: features/admin/components/people-directory.tsx — the redesigned Users page (web Sprint 18, API Sprint 62).
 *
 * Why: the new sidebar has one "Users" item (Hosts and Guests are no longer separate menu items) and a
 * "Verification" item with a count. This page is where both land: everyone who is not staff, in one list, with a
 * tab per kind of member and the figures at the top, in the redesigned look.
 *
 * What it shows:
 *   - header: "Add user" (opens the Add user form, with the account type of the current tab chosen) and
 *     "Add co-host" — each only for staff with users.create (config/add-new.ts)
 *   - five tiles: members (with sign-ups in the last 30 days against the 30 before), hosts, guests, ID checks
 *     waiting, suspended — each opens its tab; left out when the API cannot be asked
 *   - tabs (?show=): All · Hosts · Guests · Service providers · Co-hosts · Verification (ID check waiting)
 *     The sidebar's "Verification" opens ?show=verification. Older links still work: ?role=host|guest and
 *     ?verification=pending.
 *   - status tabs (?status=), search, sort; a table with the person, what kind of member they are (Host, Guest,
 *     Service provider, Co-host on N listings), ID check, status, listings, bookings, money (host earnings or
 *     guest spend), joined date and row actions
 *   - on the Hosts and Verification tabs, staff with users.verify can confirm or refuse several ID checks at once
 *
 * Data: GET /v1/admin/users (list, role host|guest|provider|cohost, verification, status, q, sort) and
 * GET /v1/admin/users/overview (the tiles), through adminUsersApi() and services/stayverz/people.ts.
 * The separate Hosts and Guests pages (/admin/hosts, /admin/guests) still work by their address.
 */
import { BadgeCheck, CheckCircle2, Clock3, House, ShieldAlert, Users } from "lucide-react";
import { Avatar } from "@/components/admin/avatar";
import { Badge } from "@/components/admin/badge";
import { BulkBar, BulkSelection, RowSelect } from "@/components/admin/bulk";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { RowActions } from "@/components/admin/row-actions";
import { Delta, MetricCard, NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { ADD_PERMISSIONS } from "@/config/add-new";
import { bulkVerificationAction } from "@/features/admin/actions";
import { AddFormButton } from "@/features/admin/components/add-new";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { SearchParams } from "@/lib/admin/page";
import { adminUsersApi, isLiveArea } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { usersOverview } from "@/services/stayverz/people";
import type { AdminUser } from "@/types/admin";

/** The tabs, in order; "" is All. */
const SHOWS = ["", "host", "guest", "provider", "cohost", "verification"] as const;
type Show = (typeof SHOWS)[number];

/** The tab from the address, accepting the older ?role= and ?verification=pending links. */
function showOf(params: Awaited<SearchParams>): Show {
  const show = typeof params.show === "string" ? params.show : "";
  if ((SHOWS as readonly string[]).includes(show)) return show as Show;
  if (params.verification === "pending") return "verification";
  if (params.role === "host" || params.role === "guest") return params.role;
  return "";
}

export async function PeopleDirectoryPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { staff, allowed } = await staffWith("users.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const show = showOf(params);
  const pathname = "/admin/users";
  const base = readListQuery(params);
  // the tab decides the role (and for Verification, the identity-check filter, sent as a status the adapter knows)
  const query = {
    ...base,
    role: show === "host" || show === "guest" || show === "provider" ? show : show === "cohost" ? "co_host" : undefined,
    status: show === "verification" ? "pending" : base.status,
  };
  const live = isLiveArea("users");
  const [{ t, format }, page, overview] = await Promise.all([getI18n(), adminUsersApi().list(query), live ? usersOverview() : Promise.resolve(null)]);
  const can = (permission: Parameters<typeof hasPermission>[1]) => hasPermission(staff.permissions, permission);
  const canAdd = can(ADD_PERMISSIONS.user);
  const canVerify = (show === "host" || show === "verification") && can("users.verify");
  /** a tab's address (keeps nothing else: a new tab starts from page 1 with no filters) */
  const tabHref = (value: Show) => (value ? `${pathname}?show=${value}` : pathname);

  // ── tiles ──
  const growth = overview && overview.newPrevious30Days > 0 ? ((overview.newLast30Days - overview.newPrevious30Days) / overview.newPrevious30Days) * 100 : null;

  // ── columns ──
  const kindChips = (row: AdminUser) => {
    const chips: { key: string; label: string; tone: "teal" | "neutral" | "primary" }[] = [];
    if (row.accountType === "service_provider") chips.push({ key: "provider", label: t("admin.people.kindProvider"), tone: "primary" });
    else if (row.role === "host") chips.push({ key: "host", label: t("admin.people.kindHost"), tone: "teal" });
    if (row.cohostListings) chips.push({ key: "cohost", label: t("admin.people.kindCohost", { n: row.cohostListings }), tone: "neutral" });
    if (!chips.length) chips.push({ key: "guest", label: t("admin.people.kindGuest"), tone: "neutral" });
    return (
      <span className="flex flex-wrap gap-1">
        {chips.map((c) => <Badge key={c.key} tone={c.tone}>{c.label}</Badge>)}
      </span>
    );
  };
  const columns: Column<AdminUser>[] = [
    ...(canVerify ? [{ key: "select", header: t("admin.bulk.select"), control: true, cell: (row: AdminUser) => <RowSelect id={row.id} label={row.name} /> }] : []),
    {
      key: "name",
      header: t("admin.people.person"),
      sort: "name",
      cell: (row) => (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={row.name} src={row.avatarUrl} size="sm" />
          <span className="min-w-0">
            <span className="flex items-center gap-1 truncate font-semibold text-ink">
              {row.name}
              {row.verification === "verified" ? <CheckCircle2 className="size-3.5 shrink-0 text-teal" aria-label={t("admin.status.verified")} /> : null}
            </span>
            <span className="block truncate text-caption font-normal text-ink-subtle">{row.email || row.phone || "—"}</span>
          </span>
        </span>
      ),
    },
    { key: "kind", header: t("admin.people.kind"), cell: kindChips },
    { key: "verification", header: t("admin.users.verification"), cell: (row) => <StatusBadge status={row.verification} />, desktopOnly: true },
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
    { key: "listings", header: t("admin.nav.listings"), sort: "listingsCount", align: "right", cell: (row) => format.number(row.listingsCount), desktopOnly: true },
    { key: "bookings", header: t("admin.users.bookingsColumn"), sort: "bookingsCount", align: "right", cell: (row) => format.number(row.bookingsCount), desktopOnly: true },
    {
      key: "money",
      header: t("admin.people.money"),
      align: "right",
      // a host's earnings after commission, otherwise what the guest spent
      cell: (row) => <span className="whitespace-nowrap">{format.money(row.role === "host" ? row.earnings : (row.spent ?? 0))}</span>,
    },
    { key: "joined", header: t("admin.users.joined"), sort: "joinedAt", cell: (row) => <span className="whitespace-nowrap">{format.date(dayOf(row.joinedAt), "dayMonthYear")}</span>, desktopOnly: true },
    {
      key: "actions",
      header: "",
      control: true,
      align: "right",
      cell: (row) => (
        <RowActions
          label={t("admin.ui.rowActions", { name: row.name })}
          items={[
            { href: `/admin/users/${row.id}`, label: t("admin.users.viewDetails") },
            ...(can("users.manage") ? [{ href: `/admin/users/${row.id}?tab=personal`, label: t("admin.users.editProfile") }] : []),
            ...(row.role === "host" && can("listings.view") ? [{ href: `/admin/listings?host=${row.id}`, label: t("admin.people.seeListings") }] : []),
          ]}
        />
      ),
    },
  ];

  const tabs: { value: Show; label: string; count?: number }[] = [
    { value: "", label: t("admin.common.all"), count: overview?.members },
    { value: "host", label: t("admin.people.tabHosts"), count: overview?.hosts },
    { value: "guest", label: t("admin.people.tabGuests"), count: overview?.guests },
    { value: "provider", label: t("admin.people.tabProviders"), count: overview?.providers },
    { value: "cohost", label: t("admin.people.tabCohosts"), count: overview?.cohosts },
    { value: "verification", label: t("admin.people.tabVerification"), count: overview?.verificationPending },
  ];

  return (
    <>
      <PageHeader
        title={t("admin.people.title")}
        description={t("admin.people.subtitle")}
        actions={
          canAdd ? (
            <>
              <AddFormButton form="cohost" label={t("admin.people.addCohost")} variant="secondary" />
              <AddFormButton form="user" label={t("admin.people.addUser")} initialType={show === "host" ? "host" : show === "provider" ? "service_provider" : "guest"} />
            </>
          ) : null
        }
      />

      {overview ? (
        <section className="mb-5 grid grid-cols-2 gap-3 tablet:grid-cols-3 wide:grid-cols-5">
          <MetricCard
            label={t("admin.people.tileMembers")}
            value={format.number(overview.members)}
            icon={Users}
            href={tabHref("")}
            delta={growth === null ? <span className="text-[12px] text-ink-subtle">{t("admin.people.newMembers", { n: format.number(overview.newLast30Days) })}</span> : <Delta value={growth} label={t("admin.people.newVsPrevious", { n: format.number(overview.newLast30Days) })} />}
          />
          <MetricCard label={t("admin.people.tabHosts")} value={format.number(overview.hosts)} icon={House} href={tabHref("host")} note={t("admin.people.providersNote", { n: format.number(overview.providers) })} />
          <MetricCard label={t("admin.people.tabGuests")} value={format.number(overview.guests)} icon={BadgeCheck} href={tabHref("guest")} note={t("admin.people.verifiedNote", { n: format.number(overview.verified) })} />
          <MetricCard label={t("admin.people.tileWaiting")} value={format.number(overview.verificationPending)} icon={Clock3} tone={overview.verificationPending ? "warning" : "neutral"} href={tabHref("verification")} />
          <MetricCard label={t("admin.status.suspended")} value={format.number(overview.suspended)} icon={ShieldAlert} tone={overview.suspended ? "danger" : "neutral"} href={`${pathname}?status=suspended`} />
        </section>
      ) : null}

      <FilterTabs pathname={pathname} params={{ ...params, show: show || undefined }} name="show" options={tabs} />
      {show !== "verification" ? (
        <FilterTabs
          pathname={pathname}
          params={{ ...params, show: show || undefined }}
          name="status"
          options={[{ value: "", label: t("admin.people.anyStatus") }, ...(["active", "invited", "suspended", "blocked"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) }))]}
        />
      ) : (
        <p className="mb-4 text-small text-ink-subtle">{t("admin.people.verificationHelp")}</p>
      )}
      <ListToolbar
        placeholder={t("admin.people.search")}
        sort={{
          label: t("admin.users.sortBy"),
          options: [
            { value: "joinedAt:desc", label: t("admin.users.sortNewest") },
            { value: "joinedAt:asc", label: t("admin.users.sortOldest") },
            { value: "name:asc", label: t("admin.users.sortName") },
            { value: "listingsCount:desc", label: t("admin.users.sortListings") },
            { value: "bookingsCount:desc", label: t("admin.users.sortBookings") },
          ],
        }}
      />
      <BulkSelection>
        {canVerify ? (
          <BulkBar
            pageIds={page.items.map((row) => row.id)}
            action={bulkVerificationAction}
            options={[
              { value: "verified", label: t("admin.users.verify"), confirmTitle: t("admin.bulk.verifyUsers"), reason: "required" },
              { value: "rejected", label: t("admin.users.reject"), confirmTitle: t("admin.bulk.rejectUsers"), reason: "required", variant: "danger" },
            ]}
          />
        ) : null}
        <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/users/${row.id}`} pathname={pathname} params={params} emptyTitle={show === "verification" ? t("admin.people.noneWaiting") : t("admin.people.empty")} />
      </BulkSelection>
    </>
  );
}
