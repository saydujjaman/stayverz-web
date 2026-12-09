import type { Translate } from "@/lib/i18n/translate";

/** Sub-pages of the referral and provider modules, for SubNav. */
export const referralTabs = (t: Translate) => [
  { href: "/admin/referrals", label: t("admin.ops.tab.referrals") },
  { href: "/admin/referrals/codes", label: t("admin.referral.codesTab") },
  { href: "/admin/referrals/rules", label: t("admin.ops.tab.rules") },
  { href: "/admin/referrals/wallets", label: t("admin.ops.tab.wallets") },
  { href: "/admin/referrals/gift-cards", label: t("admin.ops.tab.giftCards") },
];

export const providerTabs = (t: Translate) => [
  { href: "/admin/providers", label: t("admin.ops.tab.providers") },
  { href: "/admin/providers/services", label: t("admin.ops.tab.services") },
  { href: "/admin/providers/categories", label: t("admin.ops.tab.categories") },
];

export const approvalTabs = (t: Translate) => [
  { href: "/admin/approvals", label: t("admin.ops.tab.requests") },
  { href: "/admin/approvals/workflows", label: t("admin.ops.tab.workflows") },
];
