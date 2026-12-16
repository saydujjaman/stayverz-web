"use client";

/*
 * File: features/admin/components/dashboard-export.tsx — the dashboard's "Export" button (web Sprint 15).
 *
 * Why: staff take the dashboard's figures into a spreadsheet or a report. This builds a CSV in the browser from
 * the data already on the page (no extra API call): the period, the six headline figures with the previous
 * period and the change, gross booking value per month, bookings by type, who cancelled and the newest
 * bookings. Excel opens it directly (UTF-8 with a byte-order mark, so Bangla text and ৳ show correctly).
 */
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";
import type { DashboardData } from "@/services/stayverz/dashboard";

/** One CSV cell: quoted when it holds a comma, quote or line break. */
const cell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function DashboardExport({ data }: { data: DashboardData }) {
  const { t } = useI18n();

  const download = () => {
    const rows: (string | number)[][] = [];
    const p = data.period;
    rows.push(["Stayverz dashboard", `${p.from} to ${p.to}`, `previous: ${p.previousFrom} to ${p.previousTo}`], []);
    rows.push(["Figure", "This period", "Previous period", "Change %"]);
    const k = data.kpis;
    const add = (name: string, pair: { value: number; previous: number } | null) => {
      if (pair) rows.push([name, pair.value, pair.previous, pair.previous ? (((pair.value - pair.previous) / pair.previous) * 100).toFixed(1) : ""]);
    };
    add("Gross booking value (BDT)", k.gbv);
    add("Bookings", k.bookings);
    add("Commission revenue (BDT)", k.commission);
    add("Active listings", k.activeListings);
    add("New users", k.newUsers);
    if (k.cancellations) rows.push(["Cancellation rate %", k.cancellations.rate, k.cancellations.previousRate, (k.cancellations.rate - k.cancellations.previousRate).toFixed(1) + " pts"]);
    if (data.gbvMonthly) {
      rows.push([], ["Month", "Gross booking value (BDT)", "Bookings"]);
      for (const m of data.gbvMonthly) rows.push([m.month, m.gbv, m.bookings]);
    }
    if (data.byType) rows.push([], ["Bookings by type", "Count"], ["Stays", data.byType.stays], ["Services", data.byType.services]);
    if (data.cancelledBy) rows.push([], ["Who cancelled", "Count"], ["Guest", data.cancelledBy.guest], ["Host", data.cancelledBy.host], ["Stayverz", data.cancelledBy.stayverz]);
    if (data.recent) {
      rows.push([], ["Booking", "Guest", "Listing", "Check-in", "Check-out", "Amount (BDT)", "Status"]);
      for (const b of data.recent) rows.push([b.code, b.guestName, b.listingTitle, b.checkIn, b.checkOut, b.total, b.status + (b.cancelledByRole ? ` (${b.cancelledByRole})` : "")]);
    }
    const csv = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `stayverz-dashboard-${p.from}-to-${p.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Button variant="secondary" size="sm" onClick={download} leadingIcon={<Download className="size-4" aria-hidden="true" />}>
      {t("admin.dash.export")}
    </Button>
  );
}
