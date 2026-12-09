import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PublicPage } from "@/features/public/components/public-content";
import { getSeoDistricts } from "@/lib/api/seo";
import { getPublicI18n } from "@/lib/i18n/server";
import { SEO_LOCALES } from "@/lib/seo/locales";
import { pageMetadata } from "@/lib/seo/metadata";
import { localizedPath, seoPaths } from "@/lib/seo/urls";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getPublicI18n();
  return pageMetadata({
    title: t("public.staysTitle"),
    description: t("public.staysDescription"),
    path: "/stays",
    locale: locale,
    locales: SEO_LOCALES,
  });
}

async function DistrictList() {
  // Rendered on request (then cached by lib/api/seo), so builds never call the API.
  await connection();
  const { t, format, locale } = await getPublicI18n();
  const districts = await getSeoDistricts(locale);
  return (
    <ul>
      {districts.map((district) => (
        <li key={district.slug}>
          <Link href={localizedPath(seoPaths.district(district.slug), locale)}>{district.name}</Link> ·{" "}
          {t("public.places", { count: format.number(district.listingCount) })}
        </li>
      ))}
    </ul>
  );
}

export default async function StaysPage() {
  const { t, locale } = await getPublicI18n();
  return (
    <PublicPage crumbs={[{ name: t("public.crumbStays"), path: localizedPath("/stays", locale) }]}>
      <h1>{t("public.staysTitle")}</h1>
      <Suspense>
        <DistrictList />
      </Suspense>
    </PublicPage>
  );
}
