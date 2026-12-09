import type { Metadata } from "next";
import { FormDialog } from "@/components/admin/form-dialog";
import { DetailList, NoAccess, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { SubNav } from "@/components/admin/sub-nav";
import { saveLoyaltyAction, saveReferralRuleAction } from "@/features/admin/ops-actions";
import { referralTabs } from "@/features/admin/ops-tabs";
import { adminOpsApi } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import type { RewardSpec } from "@/types/admin-ops";
import { adminPage } from "@/components/admin/admin-page";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.ops.tab.rules") };
}

async function ReferralRulesPage() {
  const { allowed } = await staffWith("referrals.manage");
  if (!allowed) return <NoAccess />;
  const api = adminOpsApi();
  const [{ t, format }, rules, loyalty] = await Promise.all([getI18n(), api.referrals.rules(), api.referrals.loyalty()]);
  const reward = (spec: RewardSpec) => (spec.type === "fixed" ? format.money(spec.value) : spec.type === "points" ? t("admin.ops.points", { count: format.number(spec.value) }) : `${spec.value}% · ${t(`admin.ops.rewardType.${spec.type}`)}`);
  const typeOptions = (["fixed", "pct_commission", "pct_booking", "points"] as const).map((value) => ({ value, label: t(`admin.ops.rewardType.${value}`) }));
  return (
    <>
      <PageHeader title={t("admin.nav.referrals")} description={t("admin.ops.rulesHelp")} />
      <SubNav current="/admin/referrals/rules" items={referralTabs(t)} />
      <div className="grid gap-4 desktop:grid-cols-2">
        {rules.map((rule) => (
          <Panel
            key={rule.direction}
            title={<span className="flex items-center gap-2">{t(`admin.ops.directionName.${rule.direction}`)} <StatusBadge status={rule.enabled ? "enabled" : "disabled"} /></span>}
            actions={
              <FormDialog
                action={saveReferralRuleAction.bind(null, rule.direction)}
                label={t("admin.ops.editRule")}
                title={t("admin.ops.editRuleTitle", { direction: t(`admin.ops.directionName.${rule.direction}`) })}
                description={t("admin.ops.ruleChangeNote")}
                fields={[
                  { name: "enabled", label: t("admin.common.status"), type: "select", required: true, initial: rule.enabled ? "yes" : "no", options: [{ value: "yes", label: t("admin.status.enabled") }, { value: "no", label: t("admin.status.disabled") }] },
                  { name: "referrerType", label: t("admin.ops.referrerRewardType"), type: "select", required: true, initial: rule.referrer.type, options: typeOptions },
                  { name: "referrerValue", label: t("admin.ops.referrerRewardValue"), type: "number", required: true, initial: String(rule.referrer.value) },
                  { name: "refereeType", label: t("admin.ops.refereeRewardType"), type: "select", required: true, initial: rule.referee.type, options: typeOptions },
                  { name: "refereeValue", label: t("admin.ops.refereeRewardValue"), type: "number", required: true, initial: String(rule.referee.value) },
                  { name: "qualifyingBookings", label: t("admin.ops.qualifyingBookings"), type: "number", required: true, initial: String(rule.qualifyingBookings) },
                  { name: "capPerReferee", label: t("admin.ops.capPerReferee"), type: "number", required: true, initial: String(rule.capPerReferee), helper: t("admin.ops.zeroNoCap") },
                  { name: "validityDays", label: t("admin.ops.validityDays"), type: "number", required: true, initial: String(rule.validityDays) },
                  { name: "minBooking", label: t("admin.referral.minBooking"), type: "number", initial: String(rule.minBooking ?? 0), helper: t("admin.referral.zeroAny") },
                  { name: "campaignStart", label: t("admin.referral.campaignStart"), type: "date", initial: rule.campaignStart ?? "" },
                  { name: "campaignEnd", label: t("admin.referral.campaignEnd"), type: "date", initial: rule.campaignEnd ?? "" },
                  { name: "maxRewardsPerReferrer", label: t("admin.referral.maxRewards"), type: "number", initial: String(rule.maxRewardsPerReferrer ?? 0), helper: t("admin.referral.zeroNoLimit") },
                  { name: "rewardExpiryDays", label: t("admin.referral.rewardExpiry"), type: "number", initial: String(rule.rewardExpiryDays ?? 365), helper: t("admin.referral.zeroNoExpiry") },
                ]}
                successMessage={t("admin.ops.ruleSaved")}
              />
            }
          >
            <DetailList
              items={[
                { label: t("admin.ops.referrerReward"), value: reward(rule.referrer) },
                { label: t("admin.ops.refereeReward"), value: reward(rule.referee) },
                { label: t("admin.ops.qualifyingBookings"), value: format.number(rule.qualifyingBookings) },
                { label: t("admin.ops.capPerReferee"), value: rule.capPerReferee ? format.money(rule.capPerReferee) : t("admin.ops.noCap") },
                { label: t("admin.ops.validityDays"), value: format.number(rule.validityDays) },
                { label: t("admin.referral.minBooking"), value: rule.minBooking ? format.money(rule.minBooking) : t("admin.referral.any") },
                { label: t("admin.referral.campaign"), value: rule.campaignStart || rule.campaignEnd ? `${rule.campaignStart ? format.date(rule.campaignStart, "dayMonthYear") : "…"} → ${rule.campaignEnd ? format.date(rule.campaignEnd, "dayMonthYear") : "…"}` : t("admin.referral.always") },
                { label: t("admin.referral.maxRewards"), value: rule.maxRewardsPerReferrer ? format.number(rule.maxRewardsPerReferrer) : t("admin.referral.noLimit") },
                { label: t("admin.referral.rewardExpiry"), value: rule.rewardExpiryDays ? format.number(rule.rewardExpiryDays) : t("admin.referral.noExpiry") },
                { label: t("admin.common.updated"), value: rule.updatedBy ?? "—" },
              ]}
            />
          </Panel>
        ))}
      </div>
      <Panel
        className="mt-4"
        title={t("admin.ops.loyaltyTitle")}
        description={t("admin.ops.loyaltyHelp")}
        actions={
          <FormDialog
            action={saveLoyaltyAction}
            label={t("admin.ops.editRule")}
            title={t("admin.ops.loyaltyTitle")}
            fields={[
              { name: "earnPercent", label: t("admin.ops.earnPercent"), type: "number", required: true, initial: String(Math.round(loyalty.earnRate * 1000) / 10) },
              { name: "expiryMonths", label: t("admin.ops.expiryMonths"), type: "number", required: true, initial: String(loyalty.expiryMonths) },
              { name: "maxCoverPercent", label: t("admin.ops.maxCoverPercent"), type: "number", required: true, initial: String(Math.round(loyalty.maxCoverRate * 100)) },
              { name: "pointValue", label: t("admin.ops.pointValue"), type: "number", required: true, initial: String(loyalty.pointValue) },
            ]}
            successMessage={t("admin.ops.ruleSaved")}
          />
        }
      >
        <DetailList
          columns={3}
          items={[
            { label: t("admin.ops.earnPercent"), value: `${Math.round(loyalty.earnRate * 1000) / 10}%` },
            { label: t("admin.ops.expiryMonths"), value: format.number(loyalty.expiryMonths) },
            { label: t("admin.ops.maxCoverPercent"), value: `${Math.round(loyalty.maxCoverRate * 100)}%` },
            { label: t("admin.ops.pointValue"), value: format.money(loyalty.pointValue) },
          ]}
        />
      </Panel>
    </>
  );
}

export default adminPage(ReferralRulesPage);
