import { Activity, BadgePercent, Bot, BarChart3, CalendarCheck2, CalendarRange, CheckCheck, FileClock, FileText, FolderTree, GalleryHorizontal, Gauge, Gift, Handshake, House, Images, LifeBuoy, Megaphone, MessageCircle, MessagesSquare, Newspaper, Palette, ReceiptText, Scale, Settings, ShieldAlert, ShieldCheck, SlidersHorizontal, Undo2, UserRound, Users, Wallet, WalletCards, type LucideIcon } from "lucide-react";
import type { AdminPermission } from "@/config/admin-permissions";
import type { MessageKey } from "@/lib/i18n/translate";

export const ADMIN_HOME = "/admin/dashboard";

export interface AdminNavItem {
  href: string;
  label: MessageKey;
  icon: LucideIcon;
  permission: AdminPermission;
  /**
   * Tour mark (data-tour="…") the get-started tour points at. The marks are fixed names agreed with the API's
   * tour steps (prisma/seed-help.ts in stayverz-api): admin.nav.dashboard, admin.nav.bookings,
   * admin.nav.approvals, admin.nav.settings and admin.nav.help (the help button in the top bar).
   */
  tour?: string;
}

export interface AdminNavGroup {
  label: MessageKey;
  items: AdminNavItem[];
}

/** Sidebar, in order. Items the signed-in staff member lacks the permission for are hidden. */
export const ADMIN_NAVIGATION: AdminNavGroup[] = [
  { label: "admin.nav.groupOverview", items: [{ href: ADMIN_HOME, label: "admin.nav.dashboard", icon: Gauge, permission: "dashboard.view", tour: "admin.nav.dashboard" }] },
  {
    label: "admin.nav.groupOperations",
    items: [
      { href: "/admin/hosts", label: "admin.nav.hosts", icon: Users, permission: "users.view" },
      { href: "/admin/guests", label: "admin.nav.guests", icon: UserRound, permission: "users.view" },
      { href: "/admin/listings", label: "admin.nav.listings", icon: House, permission: "listings.view" },
      { href: "/admin/reservations", label: "admin.nav.reservations", icon: CalendarCheck2, permission: "reservations.view", tour: "admin.nav.bookings" },
      { href: "/admin/calendar", label: "admin.nav.calendar", icon: CalendarRange, permission: "listings.view" },
      { href: "/admin/listing-config", label: "admin.nav.listingConfig", icon: SlidersHorizontal, permission: "settings.view" },
      // web Sprint 4: categories, their custom fields and amenities on the Stayverz API
      { href: "/admin/listing-categories", label: "admin.nav.listingCategories", icon: FolderTree, permission: "listings.manage" },
      { href: "/admin/providers", label: "admin.nav.providers", icon: Handshake, permission: "providers.manage" },
    ],
  },
  {
    label: "admin.nav.groupFinance",
    items: [
      { href: "/admin/finance", label: "admin.nav.financeOverview", icon: Wallet, permission: "finance.view" },
      { href: "/admin/finance/transactions", label: "admin.nav.transactions", icon: ReceiptText, permission: "finance.view" },
      { href: "/admin/finance/payouts", label: "admin.nav.payouts", icon: WalletCards, permission: "finance.view" },
      { href: "/admin/finance/refunds", label: "admin.nav.refunds", icon: Undo2, permission: "finance.view" },
      { href: "/admin/approvals", label: "admin.nav.approvals", icon: CheckCheck, permission: "approvals.view", tour: "admin.nav.approvals" },
    ],
  },
  {
    label: "admin.nav.groupGrowth",
    items: [
      { href: "/admin/coupons", label: "admin.nav.coupons", icon: BadgePercent, permission: "coupons.manage" },
      { href: "/admin/offers", label: "admin.nav.offers", icon: Megaphone, permission: "coupons.manage" },
      { href: "/admin/referrals", label: "admin.nav.referrals", icon: Gift, permission: "referrals.manage" },
      { href: "/admin/promos", label: "admin.nav.promoBanners", icon: GalleryHorizontal, permission: "promos.view" },
    ],
  },
  {
    label: "admin.nav.groupContent",
    items: [
      { href: "/admin/blog", label: "admin.nav.blog", icon: Newspaper, permission: "blog.view" },
      { href: "/admin/content", label: "admin.nav.websiteContent", icon: FileText, permission: "pages.view" },
      { href: "/admin/content/media", label: "admin.nav.mediaLibrary", icon: Images, permission: "media.manage" },
    ],
  },
  {
    label: "admin.nav.groupSupport",
    items: [
      { href: "/admin/support", label: "admin.nav.tickets", icon: LifeBuoy, permission: "support.view" },
      { href: "/admin/support/chat", label: "admin.nav.chat", icon: MessageCircle, permission: "support.view" },
      { href: "/admin/support/conversations", label: "admin.nav.conversations", icon: MessagesSquare, permission: "support.view" },
      { href: "/admin/support/moderation", label: "admin.nav.moderation", icon: ShieldAlert, permission: "support.view" },
      { href: "/admin/ai", label: "admin.nav.aiAssistants", icon: Bot, permission: "ai.manage" },
      { href: "/admin/resolution", label: "admin.nav.resolution", icon: Scale, permission: "resolution.manage" },
    ],
  },
  {
    label: "admin.nav.groupPlatform",
    items: [
      { href: "/admin/reports", label: "admin.nav.reports", icon: BarChart3, permission: "reports.view" },
      { href: "/admin/settings", label: "admin.nav.settings", icon: Settings, permission: "settings.view", tour: "admin.nav.settings" },
      { href: "/admin/branding", label: "admin.nav.branding", icon: Palette, permission: "branding.view" },
      { href: "/admin/admins", label: "admin.nav.admins", icon: ShieldCheck, permission: "admins.manage" },
      { href: "/admin/admins/activity", label: "admin.nav.adminActivity", icon: Activity, permission: "admins.manage" },
      { href: "/admin/audit", label: "admin.nav.audit", icon: FileClock, permission: "audit.view" },
    ],
  },
];
