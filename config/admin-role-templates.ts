import { ADMIN_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS, type AdminPermission } from "./admin-permissions";

/**
 * The role templates Stayverz ships with (ADM-14). They seed the template
 * store; a Super Admin can edit or deactivate them and add custom ones in
 * Admin accounts → Role templates. An account stores its template id, its
 * individual overrides and the resulting effective permissions; the backend
 * checks the effective list.
 */
export interface BuiltInTemplate {
  id: string;
  name: string;
  nameBn: string;
  description: string;
  permissions: readonly AdminPermission[];
  superAdmin?: boolean;
}

export const BUILT_IN_TEMPLATES: readonly BuiltInTemplate[] = [
  { id: "tpl_super_admin", name: "Super Admin", nameBn: "সুপার অ্যাডমিন", description: "Every permission, including critical settings and admin management. Held only by Super Admin accounts.", permissions: ADMIN_PERMISSIONS, superAdmin: true },
  { id: "tpl_general_admin", name: "General Admin", nameBn: "জেনারেল অ্যাডমিন", description: "Everything an Admin can be given.", permissions: DEFAULT_ADMIN_PERMISSIONS },
  {
    id: "tpl_finance_manager",
    name: "Finance Manager",
    nameBn: "ফাইন্যান্স ম্যানেজার",
    description: "Payouts, refunds, approvals, referrals and wallets, finance exports and reports.",
    permissions: ["dashboard.view", "users.view", "reservations.view", "finance.view", "finance.manage", "finance.export", "approvals.view", "approvals.act", "referrals.manage", "reports.view", "reports.export"],
  },
  {
    id: "tpl_listing_manager",
    name: "Listing Manager",
    nameBn: "লিস্টিং ম্যানেজার",
    description: "Create, edit and moderate listings and their calendars.",
    permissions: ["dashboard.view", "users.view", "listings.view", "listings.create", "listings.manage", "listings.moderate", "reservations.view", "settings.view"],
  },
  {
    id: "tpl_reservation_manager",
    name: "Reservation Manager",
    nameBn: "রিজার্ভেশন ম্যানেজার",
    description: "Reservations, booking for guests and the property calendar.",
    permissions: ["dashboard.view", "users.view", "listings.view", "reservations.view", "reservations.create", "reservations.manage", "support.view"],
  },
  {
    id: "tpl_support_manager",
    name: "Support Manager",
    nameBn: "সাপোর্ট ম্যানেজার",
    description: "Support tickets, chat moderation and the Resolution Centre.",
    permissions: ["dashboard.view", "users.view", "listings.view", "reservations.view", "reservations.manage", "support.view", "support.manage", "chat.private", "resolution.manage"],
  },
  {
    id: "tpl_content_manager",
    name: "Content Manager",
    nameBn: "কনটেন্ট ম্যানেজার",
    description: "Blog articles, website pages, content media, promo banners, coupons and offers.",
    permissions: ["dashboard.view", "listings.view", "blog.view", "blog.create", "blog.manage", "blog.publish", "blog.unpublish", "blog.restore", "blog.delete", "pages.view", "pages.create", "pages.edit", "pages.publish", "pages.unpublish", "pages.restore", "media.manage", "promos.view", "promos.manage", "promos.publish", "coupons.manage", "coupons.delete"],
  },
  {
    id: "tpl_marketing_manager",
    name: "Marketing Manager",
    nameBn: "মার্কেটিং ম্যানেজার",
    description: "Promo banners and their analytics, coupons, offers and referrals, with media uploads.",
    permissions: ["dashboard.view", "listings.view", "promos.view", "promos.manage", "promos.publish", "media.manage", "coupons.manage", "coupons.delete", "referrals.manage", "reports.view"],
  },
  {
    id: "tpl_verification_manager",
    name: "Verification Manager",
    nameBn: "ভেরিফিকেশন ম্যানেজার",
    description: "Identity checks, documents and provider verification.",
    permissions: ["dashboard.view", "users.view", "users.verify", "users.documents", "listings.view", "providers.manage", "audit.view"],
  },
];
