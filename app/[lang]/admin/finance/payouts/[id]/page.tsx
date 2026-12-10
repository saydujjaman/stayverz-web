/*
 * File: app/[lang]/admin/finance/payouts/[id]/page.tsx — one host payout (/admin/finance/payouts/:id).
 *
 * Why: staff check what a payout pays (the bookings' earnings), who did each step, and take the next step:
 * recommend → approve → pay (with the bank / bKash reference), send back with a note, or cancel. The API says which
 * steps this person may take (permissions, four-eyes, host lock); only those buttons show.
 *
 * Data: GET /v1/admin/finance/payouts/:id (web Sprint 6), rendered by LivePayout
 * (features/admin/components/live-money.tsx). Only with Finance live; sample data has no payout page.
 * Needs finance.view; the steps need finance.manage.
 */
import type { Metadata } from "next";
import { NoAccess, NotFoundPanel } from "@/components/admin/ui";
import { hasPermission } from "@/config/admin-permissions";
import { LivePayout } from "@/features/admin/components/live-money";
import { liveMoney } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import type { DetailPageProps } from "@/lib/admin/page";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.money.payout") };
}

async function PayoutPage({ params }: DetailPageProps) {
  const { staff, allowed } = await staffWith("finance.view");
  if (!allowed) return <NoAccess />;
  const { id } = await params;
  const [i18n, payout] = await Promise.all([getI18n(), /^[0-9a-f-]{36}$/i.test(id) ? liveMoney.payout(id) : null]);
  if (!payout) return <NotFoundPanel />;
  return <LivePayout payout={payout} i18n={i18n} canManage={hasPermission(staff.permissions, "finance.manage")} />;
}

export default adminPage(PayoutPage);
