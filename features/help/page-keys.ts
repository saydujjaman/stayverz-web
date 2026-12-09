/*
 * File: features/help/page-keys.ts — which help page (API page key) belongs to the console page being shown.
 *
 * Why: help and tours are stored per page in the Stayverz API under keys such as admin.bookings
 * (prisma/seed-help.ts in stayverz-api). The console's URLs differ a little from the API's page routes
 * (/admin/reservations here is "Bookings" there), so this table connects them. The first matching prefix wins,
 * so longer paths come first. A page with no entry has no page help yet; the get-started tour still works.
 */

const ADMIN_PAGE_KEYS: [prefix: string, key: string][] = [
  ["/admin/dashboard", "admin.dashboard"],
  ["/admin/hosts", "admin.users"],
  ["/admin/guests", "admin.users"],
  ["/admin/users", "admin.users"],
  ["/admin/listings", "admin.listings"],
  ["/admin/listing-categories", "admin.listings"],
  ["/admin/calendar", "admin.listings"],
  ["/admin/reservations", "admin.bookings"],
  ["/admin/finance/payouts", "admin.payouts"],
  ["/admin/finance/refunds", "admin.refunds"],
  ["/admin/finance", "admin.payments"],
  ["/admin/approvals", "admin.approvals"],
  ["/admin/resolution", "admin.disputes"],
  ["/admin/support", "admin.inbox"],
  ["/admin/coupons", "admin.promotions"],
  ["/admin/offers", "admin.promotions"],
  ["/admin/promos", "admin.promotions"],
  ["/admin/blog", "admin.content"],
  ["/admin/content", "admin.content"],
  ["/admin/reports", "admin.reports"],
  ["/admin/settings", "admin.settings"],
  ["/admin/branding", "admin.settings"],
  ["/admin/admins", "admin.roles"],
  ["/admin/audit", "admin.audit"],
];

/** The API page key for a console path (e.g. /admin/finance/payouts?x → admin.payouts), or null. */
export function helpKeyFor(pathname: string): string | null {
  for (const [prefix, key] of ADMIN_PAGE_KEYS) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return key;
  }
  return null;
}
