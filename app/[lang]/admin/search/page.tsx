import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { hasPermission, type AdminPermission } from "@/config/admin-permissions";
import { adminApi } from "@/lib/api/admin";
import type { ListPageProps } from "@/lib/admin/page";
import { requireStaff } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import type { SearchGroup } from "@/types/admin";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.search.title") };
}

/** Each group is searched only if the staff member may open that module. */
const GROUPS: { group: SearchGroup; permission: AdminPermission; href: string }[] = [
  { group: "users", permission: "users.view", href: "/admin/hosts" },
  { group: "listings", permission: "listings.view", href: "/admin/listings" },
  { group: "reservations", permission: "reservations.view", href: "/admin/reservations" },
  { group: "transactions", permission: "finance.view", href: "/admin/finance/transactions" },
  { group: "posts", permission: "blog.manage", href: "/admin/blog" },
  { group: "tickets", permission: "support.view", href: "/admin/support" },
];

async function SearchPage({ searchParams }: ListPageProps) {
  const [staff, params, { t }] = await Promise.all([requireStaff(), searchParams, getI18n()]);
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const allowed = GROUPS.filter((item) => hasPermission(staff.permissions, item.permission));
  const hits = q.length >= 2 ? await adminApi().search(q, allowed.map((item) => item.group)) : [];
  return (
    <>
      <PageHeader title={t("admin.search.title")} description={t("admin.search.subtitle")} />
      <ListToolbar placeholder={t("admin.search.placeholder")} />
      {q.length < 2 ? (
        <EmptyState title={t("admin.search.start")} description={t("admin.search.startHelp")} />
      ) : hits.length === 0 ? (
        <EmptyState title={t("admin.search.none", { q })} description={t("admin.search.noneHelp")} />
      ) : (
        <div className="grid gap-5 wide:grid-cols-2">
          {allowed.map(({ group, href }) => {
            const items = hits.filter((hit) => hit.group === group);
            if (!items.length) return null;
            return (
              <Panel key={group} title={t(`admin.search.group.${group}`)} flush actions={<Link href={`${href}?q=${encodeURIComponent(q)}`} className="text-small font-semibold text-primary hover:underline">{t("admin.search.openList")}</Link>}>
                <ul className="divide-y divide-border">
                  {items.map((hit) => (
                    <li key={hit.id}>
                      <Link href={hit.href} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-subtle">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-ink">{hit.title}</span>
                          <span className="block truncate text-caption text-ink-subtle">{hit.subtitle}</span>
                        </span>
                        <StatusBadge status={hit.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            );
          })}
        </div>
      )}
    </>
  );
}

export default adminPage(SearchPage);
