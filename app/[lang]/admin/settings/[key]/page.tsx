/*
 * File: app/[lang]/admin/settings/[key]/page.tsx — one platform setting (/admin/settings/:key, web Sprint 7).
 *
 * Why: staff change a setting's platform value or reset it to the default, give one category, host or listing its
 * own value (or remove it), and see who changed what and when. The URL uses "~" for the dots of the key
 * (features/admin/setting-values.ts), e.g. /admin/settings/payout~min_amount_paisa.
 *
 * Data: GET /v1/admin/settings/:key, rendered by LiveSettingPage (features/admin/components/live-settings.tsx).
 * Only with Settings live; sample data has no page per setting. Needs settings.view; changes need settings.manage.
 */
import type { Metadata } from "next";
import { NoAccess, NotFoundPanel } from "@/components/admin/ui";
import { LiveSettingPage } from "@/features/admin/components/live-settings";
import { keyFromSlug } from "@/features/admin/setting-values";
import { liveSettings } from "@/lib/api/admin";
import { staffWith } from "@/lib/auth/admin";
import { getI18n } from "@/lib/i18n/server";
import { adminPage } from "@/components/admin/admin-page";

type Props = { params: Promise<{ key: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: keyFromSlug((await params).key) };
}

async function SettingPage({ params }: Props) {
  const { allowed } = await staffWith("settings.view");
  if (!allowed) return <NoAccess />;
  const key = keyFromSlug((await params).key);
  const [i18n, setting] = await Promise.all([getI18n(), /^[a-z][a-z0-9_.]{2,99}$/.test(key) ? liveSettings.one(key) : null]);
  return setting ? <LiveSettingPage setting={setting} i18n={i18n} /> : <NotFoundPanel />;
}

export default adminPage(SettingPage);
