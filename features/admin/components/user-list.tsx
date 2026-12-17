import { CheckCircle2 } from "lucide-react";
import { Avatar } from "@/components/admin/avatar";
import { BulkBar, BulkSelection, RowSelect } from "@/components/admin/bulk";
import { DataTable, FilterTabs, type Column } from "@/components/admin/data-table";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { RowActions } from "@/components/admin/row-actions";
import { MetricCard, NoAccess, PageHeader, StatusBadge } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { ADD_PERMISSIONS } from "@/config/add-new";
import { AddFormButton } from "@/features/admin/components/add-new";
import { bulkVerificationAction } from "@/features/admin/actions";
import { dayOf, readListQuery } from "@/lib/admin/format";
import type { SearchParams } from "@/lib/admin/page";
import { adminUsersApi, isLiveArea } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import type { AdminUser } from "@/types/admin";

/**
 * Hosts or guests: the two primary user categories. Web Sprint 18: "Create host / guest" opens the Add user form
 * (features/admin/components/add-new.tsx) instead of the older /admin/users/new page; the combined Users page is
 * features/admin/components/people-directory.tsx. Co-hosts are managed from their host's page.
 * Data: adminUsersApi() — the Stayverz API (GET /v1/admin/users) once the Users area is live (config/live-areas.ts).
 * With the API, a host is anyone with a listing, "Invited" means sign-up not finished, and "Blocked" means a closed
 * account; the per-row links to other areas show only once those areas use the API too.
 */
export async function UserListPage({ role, searchParams }: { role: "host" | "guest"; searchParams: Promise<SearchParams> }) {
  const { staff, allowed } = await staffWith("users.view");
  if (!allowed) return <NoAccess />;
  const params = await searchParams;
  const pathname = role === "host" ? "/admin/hosts" : "/admin/guests";
  const query = { ...readListQuery(params), role };
  const users = adminUsersApi();
  const live = isLiveArea("users");
  const [{ t, format }, page, totals] = await Promise.all([
    getI18n(),
    users.list(query),
    Promise.all((["", "active", "suspended", role === "host" ? "pending" : "invited"] as const).map((status) => users.list({ page: 1, pageSize: 1, role, ...(status ? { status } : {}) }))),
  ]);
  const [all = 0, active = 0, suspended = 0, fourth = 0] = totals.map((item) => item.total);
  const can = (permission: Parameters<typeof hasPermission>[1]) => hasPermission(staff.permissions, permission);
  const canVerify = role === "host" && can("users.verify");
  const isHost = role === "host";

  const columns: Column<AdminUser>[] = [
    ...(canVerify ? [{ key: "select", header: t("admin.bulk.select"), control: true, cell: (row: AdminUser) => <RowSelect id={row.id} label={row.name} /> }] : []),
    {
      key: "name",
      header: isHost ? t("admin.users.hostColumn") : t("admin.users.guestColumn"),
      sort: "name",
      cell: (row) => (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={row.name} src={row.avatarUrl} size="sm" />
          <span className="min-w-0">
            <span className="flex items-center gap-1 truncate font-semibold text-ink">
              {row.name}
              {row.verification === "verified" ? <CheckCircle2 className="size-3.5 shrink-0 text-teal" aria-label={t("admin.status.verified")} /> : null}
            </span>
            <span className="block truncate text-caption font-normal text-ink-subtle">{row.email}</span>
            {row.phone ? <span className="block truncate text-caption font-normal text-ink-subtle">{row.phone}</span> : null}
          </span>
        </span>
      ),
    },
    ...(isHost ? [{ key: "verification", header: t("admin.users.verification"), cell: (row: AdminUser) => <StatusBadge status={row.verification} /> }] : []),
    { key: "status", header: t("admin.common.status"), cell: (row) => <StatusBadge status={row.status} /> },
    ...(isHost
      ? [
          { key: "listings", header: t("admin.nav.listings"), sort: "listingsCount", align: "right" as const, cell: (row: AdminUser) => format.number(row.listingsCount) },
          { key: "bookings", header: t("admin.users.bookingsColumn"), sort: "bookingsCount", align: "right" as const, cell: (row: AdminUser) => format.number(row.bookingsCount), desktopOnly: true },
          { key: "earnings", header: t("admin.users.earnings"), sort: "earnings", align: "right" as const, cell: (row: AdminUser) => <span className="whitespace-nowrap">{format.money(row.earnings)}</span> },
        ]
      : [
          { key: "bookings", header: t("admin.users.totalBookings"), sort: "bookingsCount", align: "right" as const, cell: (row: AdminUser) => format.number(row.bookingsCount) },
          { key: "spent", header: t("admin.users.totalSpent"), sort: "spent", align: "right" as const, cell: (row: AdminUser) => <span className="whitespace-nowrap">{format.money(row.spent ?? 0)}</span> },
        ]),
    { key: "joined", header: t("admin.users.joined"), cell: (row) => <span className="whitespace-nowrap">{format.date(dayOf(row.joinedAt), "dayMonthYear")}</span>, sort: "joinedAt", desktopOnly: true },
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
            // links into areas that still use sample data are left out while users are live
            ...(live ? [] : isHost
              ? [
                  ...(can("listings.view") ? [{ href: `/admin/users/${row.id}?tab=listings`, label: t("admin.users.manageListings") }] : []),
                  ...(can("reservations.view") ? [{ href: `/admin/users/${row.id}?tab=reservations`, label: t("admin.users.viewReservations") }] : []),
                  ...(can("finance.view") ? [{ href: `/admin/users/${row.id}?tab=earnings`, label: t("admin.users.viewEarnings") }] : []),
                  { href: `/admin/users/${row.id}?tab=cohosts`, label: t("admin.users.tabCoHosts") },
                ]
              : [
                  ...(can("reservations.view") ? [{ href: `/admin/users/${row.id}?tab=bookings`, label: t("admin.users.viewBookingHistory") }] : []),
                  ...(can("finance.view") ? [{ href: `/admin/users/${row.id}?tab=payments`, label: t("admin.users.viewPayments") }] : []),
                  ...(can("referrals.manage") ? [{ href: `/admin/users/${row.id}?tab=wallet`, label: t("admin.users.viewWallet") }] : []),
                ]),
            ...(can("audit.view") && !live ? [{ href: `/admin/users/${row.id}?tab=activity`, label: t("admin.users.viewActivity") }] : []),
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={isHost ? t("admin.users.hostsTitle") : t("admin.users.guestsTitle")}
        description={isHost ? t("admin.users.hostsSubtitle") : t("admin.users.guestsSubtitle")}
        actions={can(ADD_PERMISSIONS.user) ? (
          // web Sprint 18: opens the Add user form (as "Add new" does), with Host or Guest chosen
          <AddFormButton form="user" label={isHost ? t("admin.users.createHost") : t("admin.users.createGuest")} initialType={role} />
        ) : null}
      />
      <div className="mb-5 grid grid-cols-2 gap-3 desktop:grid-cols-4">
        <MetricCard label={isHost ? t("admin.users.totalHosts") : t("admin.users.totalGuests")} value={format.number(all)} href={pathname} />
        <MetricCard label={t("admin.status.active")} value={format.number(active)} href={`${pathname}?status=active`} />
        <MetricCard label={t("admin.status.suspended")} value={format.number(suspended)} tone={suspended ? "danger" : "neutral"} href={`${pathname}?status=suspended`} />
        <MetricCard label={isHost ? t("admin.users.pendingKyc") : t("admin.status.invited")} value={format.number(fourth)} tone={isHost && fourth ? "warning" : "neutral"} href={`${pathname}?status=${isHost ? "pending" : "invited"}`} />
      </div>
      <FilterTabs
        pathname={pathname}
        params={params}
        name="status"
        options={[
          { value: "", label: t("admin.common.all") },
          ...(["active", "invited", "suspended", "blocked"] as const).map((value) => ({ value, label: t(`admin.status.${value}`) })),
          ...(isHost ? ((live ? ["pending", "verified", "rejected", "unverified"] : ["pending", "verified", "unverified"]) as ("pending" | "verified" | "rejected" | "unverified")[]).map((value) => ({ value, label: t(`admin.status.${value}`) })) : []),
        ]}
      />
      <ListToolbar
        placeholder={isHost ? t("admin.users.searchHosts") : t("admin.users.searchGuests")}
        sort={{
          label: t("admin.users.sortBy"),
          options: [
            { value: "joinedAt:desc", label: t("admin.users.sortNewest") },
            { value: "joinedAt:asc", label: t("admin.users.sortOldest") },
            { value: "name:asc", label: t("admin.users.sortName") },
            ...(isHost ? [{ value: "listingsCount:desc", label: t("admin.users.sortListings") }, { value: "earnings:desc", label: t("admin.users.sortEarnings") }] : [{ value: "bookingsCount:desc", label: t("admin.users.sortBookings") }, { value: "spent:desc", label: t("admin.users.sortSpent") }]),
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
        <DataTable page={page} columns={columns} rowKey={(row) => row.id} rowHref={(row) => `/admin/users/${row.id}`} pathname={pathname} params={params} emptyTitle={isHost ? t("admin.users.noHosts") : t("admin.users.noGuests")} />
      </BulkSelection>
    </>
  );
}
