import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JsonLdScript } from "@/components/seo/json-ld";
import { ListingLinks, PublicPage } from "@/features/public/components/public-content";
import { getSeoLocationPage } from "@/lib/api/seo";
import { getPublicI18n } from "@/lib/i18n/server";
import { breadcrumbList, listingItemList, place } from "@/lib/seo/json-ld";
import { seoLocalesOf } from "@/lib/seo/locales";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { localizedPath, seoPaths } from "@/lib/seo/urls";

/** Stays in one area of a district, e.g. /stays/coxs-bazar/kolatoli. */
export async function generateMetadata({ params }: PageProps<"/[lang]/stays/[district]/[area]">): Promise<Metadata> {
  const { district, area } = await params;
  const { t, format, locale } = await getPublicI18n();
  const page = await getSeoLocationPage(district, area, locale);
  if (!page?.area) return notFoundMetadata(t("public.notFound"));
  const name = `${page.area.name}, ${page.district.name}`;
  return pageMetadata({
    title: t("public.staysIn", { place: name }),
    description: t("public.areaDescription", { intro: page.intro, count: format.number(page.area.listingCount), name: page.area.name }),
    path: seoPaths.area(page.district.slug, page.area.slug),
    locale: locale,
    locales: seoLocalesOf(page.area.locales),
  });
}

async function AreaContent({ params }: Pick<PageProps<"/[lang]/stays/[district]/[area]">, "params">) {
  const { district, area } = await params;
  const { t, locale } = await getPublicI18n();
  const page = await getSeoLocationPage(district, area, locale);
  if (!page?.area) notFound();
  const at = (path: string) => localizedPath(path, locale);
  const name = `${page.area.name}, ${page.district.name}`;
  const path = at(seoPaths.area(page.district.slug, page.area.slug));
  const crumbs = [
    { name: t("public.crumbStays"), path: at("/stays") },
    { name: page.district.name, path: at(seoPaths.district(page.district.slug)) },
    { name: page.area.name, path },
  ];
  const heading = t("public.staysIn", { place: name });
  return (
    <PublicPage crumbs={crumbs}>
      <JsonLdScript data={[breadcrumbList(crumbs), place(name, path, page.district.name), listingItemList(heading, page.listings, locale)]} />
      <h1>{heading}</h1>
      <p>{page.intro}</p>
      <ListingLinks heading={t("public.placesToStayIn", { place: page.area.name })} listings={page.listings} />
    </PublicPage>
  );
}

export default function AreaPage({ params }: PageProps<"/[lang]/stays/[district]/[area]">) {
  return (
    <Suspense>
      <AreaContent params={params} />
    </Suspense>
  );
}
