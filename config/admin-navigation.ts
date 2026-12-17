/*
 * File: config/admin-navigation.ts — the admin sidebar, in the redesigned order (web Sprint 17, Figma Dec 2026).
 *
 * Why: one place that says what the sidebar shows, in which group, behind which permission. The redesign groups
 * the console as the design does: (top) Dashboard, Reports · Operations · Support & resolution · Money ·
 * Platform. Some items open to show their sub-pages (Bookings, Messages, Finance & invoices …) and some show how
 * much waits for the staff member (`count`, from GET /v1/admin/dashboard/nav: services/stayverz/nav.ts).
 * Items (and sub-pages) the signed-in staff member lacks the permission for are hidden; a group with nothing left
 * is hidden too. Rendered by components/admin/admin-nav.tsx.
 *
 * Design items without a console page yet (Notifications, RunSys) are not listed until those pages exist.
 * Web Sprint 19 added API integration (Platform).
 */
import {
  BadgePercent,
  BarChart3,
  CalendarCheck2,
  CheckCheck,
  FileClock,
  FileText,
  FolderTree,
  Gauge,
  Gift,
  Globe,
  Handshake,
  HeartHandshake,
  House,
  IdCard,
  Megaphone,
  MessageCircle,
  Plug,
  Settings,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { AdminPermission } from "@/config/admin-permissions";
import type { MessageKey } from "@/lib/i18n/translate";
import type { NavCountKey } from "@/services/stayverz/nav";

export const ADMIN_HOME = "/admin/dashboard";

/** A sub-page shown when its parent item is open. */
export interface AdminNavChild {
  href: string;
  label: MessageKey;
  permission: AdminPermission;
}

export interface AdminNavItem {
  href: string;
  label: MessageKey;
  icon: LucideIcon;
  permission: AdminPermission;
  /** how much waits here: shown as a small number next to the item (hidden when 0 or not allowed) */
  count?: NavCountKey;
  /** sub-pages: the item opens and closes; it opens by itself when one of them is the current page */
  children?: AdminNavChild[];
  /**
   * Tour mark (data-tour="…") the get-started tour points at. The marks are fixed names agreed with the API's
   * tour steps (prisma/seed-help.ts in stayverz-api): admin.nav.dashboard, admin.nav.bookings,
   * admin.nav.approvals, admin.nav.settings and admin.nav.help (the help button in the top bar).
   */
  tour?: string;
}

export interface AdminNavGroup {
  /** null: the top group without a heading (Dashboard, Reports) */
  label: MessageKey | null;
  items: AdminNavItem[];
}

/** Sidebar, in order. */
export const ADMIN_NAVIGATION: AdminNavGroup[] = [
  {
    label: null,
    items: [
      { href: ADMIN_HOME, label: "admin.nav.dashboard", icon: Gauge, permission: "dashboard.view", tour: "admin.nav.dashboard" },
      { href: "/admin/reports", label: "admin.nav.reports", icon: BarChart3, permission: "reports.view" },
    ],
  },
  {
    label: "admin.nav.groupOperations",
    items: [
      { href: "/admin/users", label: "admin.nav.people", icon: Users, permission: "users.view" },
      // identity checks waiting: the Users page's Verification tab (web Sprint 18)
      { href: "/admin/users?show=verification", label: "admin.nav.verification", icon: IdCard, permission: "users.view", count: "verifications" },
      { href: "/admin/listings", label: "admin.nav.listings", icon: House, permission: "listings.view", count: "listingReviews" },
      {
        href: "/admin/reservations",
        label: "admin.nav.bookings",
        icon: CalendarCheck2,
        permission: "reservations.view",
        tour: "admin.nav.bookings",
        children: [
          { href: "/admin/reservations", label: "admin.nav.reservations", permission: "reservations.view" },
          { href: "/admin/calendar", label: "admin.nav.calendar", permission: "listings.view" },
          { href: "/admin/reservations/new", label: "admin.nav.bookForGuest", permission: "reservations.create" },
        ],
      },
      {
        href: "/admin/listing-categories",
        label: "admin.nav.categoriesFields",
        icon: FolderTree,
        permission: "listings.manage",
        children: [
          { href: "/admin/listing-categories", label: "admin.nav.listingCategories", permission: "listings.manage" },
          { href: "/admin/listing-config", label: "admin.nav.listingConfig", permission: "settings.view" },
        ],
      },
      { href: "/admin/providers/services", label: "admin.nav.services", icon: Wrench, permission: "providers.manage" },
      { href: "/admin/providers", label: "admin.nav.partners", icon: Handshake, permission: "providers.manage" },
    ],
  },
  {
    label: "admin.nav.groupSupportResolution",
    items: [
      {
        href: "/admin/support",
        label: "admin.nav.messages",
        icon: MessageCircle,
        permission: "support.view",
        count: "messages",
        children: [
          { href: "/admin/support", label: "admin.nav.tickets", permission: "support.view" },
          { href: "/admin/support/chat", label: "admin.nav.chat", permission: "support.view" },
          { href: "/admin/support/conversations", label: "admin.nav.conversations", permission: "support.view" },
          { href: "/admin/support/moderation", label: "admin.nav.moderation", permission: "support.view" },
        ],
      },
      { href: "/admin/resolution", label: "admin.nav.stayCare", icon: HeartHandshake, permission: "resolution.manage", count: "stayCare" },
    ],
  },
  {
    label: "admin.nav.groupMoney",
    items: [
      {
        href: "/admin/finance",
        label: "admin.nav.financeInvoices",
        icon: Wallet,
        permission: "finance.view",
        children: [
          { href: "/admin/finance", label: "admin.nav.financeOverview", permission: "finance.view" },
          { href: "/admin/finance/transactions", label: "admin.nav.transactions", permission: "finance.view" },
          { href: "/admin/finance/payouts", label: "admin.nav.payouts", permission: "finance.view" },
          { href: "/admin/finance/refunds", label: "admin.nav.refunds", permission: "finance.view" },
        ],
      },
      { href: "/admin/approvals", label: "admin.nav.approvals", icon: CheckCheck, permission: "approvals.view", count: "approvals", tour: "admin.nav.approvals" },
      { href: "/admin/coupons", label: "admin.nav.discounts", icon: BadgePercent, permission: "coupons.manage" },
      { href: "/admin/offers", label: "admin.nav.deals", icon: Megaphone, permission: "coupons.manage" },
      { href: "/admin/referrals/gift-cards", label: "admin.nav.giftCards", icon: Ticket, permission: "referrals.manage" },
      { href: "/admin/referrals", label: "admin.nav.referrals", icon: Gift, permission: "referrals.manage" },
    ],
  },
  {
    label: "admin.nav.groupPlatform",
    items: [
      { href: "/admin/settings", label: "admin.nav.settings", icon: Settings, permission: "settings.view", tour: "admin.nav.settings" },
      {
        href: "/admin/admins",
        label: "admin.nav.staffRoles",
        icon: ShieldCheck,
        permission: "admins.manage",
        children: [
          { href: "/admin/admins", label: "admin.nav.admins", permission: "admins.manage" },
          { href: "/admin/admins/activity", label: "admin.nav.adminActivity", permission: "admins.manage" },
          { href: "/admin/security", label: "admin.nav.mySecurity", permission: "dashboard.view" },
        ],
      },
      {
        href: "/admin/content",
        label: "admin.nav.content",
        icon: FileText,
        permission: "pages.view",
        children: [
          { href: "/admin/content", label: "admin.nav.websiteContent", permission: "pages.view" },
          { href: "/admin/blog", label: "admin.nav.blog", permission: "blog.view" },
          { href: "/admin/content/media", label: "admin.nav.mediaLibrary", permission: "media.manage" },
          { href: "/admin/promos", label: "admin.nav.promoBanners", permission: "promos.view" },
        ],
      },
      { href: "/admin/branding", label: "admin.nav.websiteSeo", icon: Globe, permission: "branding.view" },
      { href: "/admin/ai", label: "admin.nav.aiAssistants", icon: Sparkles, permission: "ai.manage" },
      // web Sprint 19: API integration (Figma A1–A10), super admins only
      { href: "/admin/integrations", label: "admin.nav.apiIntegration", icon: Plug, permission: "integrations.manage" },
      { href: "/admin/audit", label: "admin.nav.audit", icon: FileClock, permission: "audit.view" },
    ],
  },
];

