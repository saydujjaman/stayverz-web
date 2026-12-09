import type { Metadata } from "next";
import { DetailList, NoAccess, NotFoundPanel, PageHeader, Panel, StatusBadge, TextLink } from "@/components/admin/ui";
import { adminApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { formatDateTime } from "@/lib/admin/format";
import type { DetailPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.finance.transactionDetail") };
}

async function TransactionPage({ params }: DetailPageProps) {
  const { allowed } = await staffWith("finance.view");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const [{ t, format, language }, item] = await Promise.all([getI18n(), adminApi().finance.transaction(id)]);
  if (!item) return <NotFoundPanel />;
  const when = formatDateTime(item.createdAt, language.dateLocale, "full");
  return (
    <>
      <PageHeader back={{ href: "/admin/finance/transactions", label: t("admin.nav.transactions") }} title={item.reference} description={t(`admin.transactionType.${item.type}`)} actions={<StatusBadge status={item.status} />} />
      <div className="grid gap-6 wide:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title={t("admin.finance.transactionDetail")}>
          <DetailList
            items={[
              { label: t("admin.common.amount"), value: <span className="text-h3">{format.money(item.amount)}</span> },
              { label: t("admin.finance.platformShare"), value: format.money(item.net) },
              { label: t("admin.common.date"), value: when },
              { label: t("admin.finance.method"), value: t(`admin.method.${item.method}`) },
              { label: t("admin.common.host"), value: <TextLink href={`/admin/users/${item.hostId}`}>{item.hostName}</TextLink> },
              { label: t("admin.common.guest"), value: item.guestId ? <TextLink href={`/admin/users/${item.guestId}`}>{item.guestName}</TextLink> : "—" },
              { label: t("admin.common.reservation"), value: item.reservationId ? <TextLink href={`/admin/reservations/${item.reservationId}`}>{item.reservationCode}</TextLink> : "—" },
              { label: t("admin.finance.transactionId"), value: <code className="text-small">{item.id}</code> },
            ]}
          />
        </Panel>
        <Panel title={t("admin.finance.statusGuide")}>
          <ul className="flex flex-col gap-3 text-small text-ink-secondary">
            {(["succeeded", "pending", "failed", "reversed"] as const).map((status) => (
              <li key={status} className="flex items-start gap-2">
                <StatusBadge status={status} />
                <span>{t(`admin.finance.statusHelp.${status}`)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

export default adminPage(TransactionPage);
