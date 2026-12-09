import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PromoSlot } from "@/components/promo/promo-slot";
import { JsonLdScript } from "@/components/seo/json-ld";
import { ListingLinks, PublicPage } from "@/features/public/components/public-content";
import { getSeoLocationPage } from "@/lib/api/seo";
import { getPublicI18n } from "@/lib/i18n/server";
import { breadcrumbList, listingItemList, place } from "@/lib/seo/json-ld";
import { seoLocalesOf } from "@/lib/seo/locales";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { localizedPath, seoPaths } from "@/lib/seo/urls";

/** Stays in one district, e.g. /stays/coxs-bazar (Bangla: /bn/stays/coxs-bazar). Rendered on first visit and cached. */
export async function generateMetadata({ params }: PageProps<"/[lang]/stays/[district]">): Promise<Metadata> {
  const { district } = await params;
  const { t, format, locale } = await getPublicI18n();
  const page = await getSeoLocationPage(district, null, locale);
  if (!page) return notFoundMetadata(t("public.notFound"));
  return pageMetadata({
    title: t("public.staysIn", { place: page.district.name }),
    description: t("public.districtDescription", {
      intro: page.intro,
      count: format.number(page.district.listingCount),
      name: page.district.name,
      division: page.district.division,
    }),
    path: seoPaths.district(page.district.slug),
    locale: locale,
    locales: seoLocalesOf(page.district.locales),
  });
}

async function DistrictContent({ params }: Pick<PageProps<"/[lang]/stays/[district]">, "params">) {
  const { district } = await params;
  const { t, format, locale } = await getPublicI18n();
  const page = await getSeoLocationPage(district, null, locale);
  if (!page) notFound();
  const at = (path: string) => localizedPath(path, locale);
  const path = at(seoPaths.district(page.district.slug));
  const crumbs = [{ name: t("public.crumbStays"), path: at("/stays") }, { name: page.district.name, path }];
  const heading = t("public.staysIn", { place: page.district.name });
  return (
    <PublicPage crumbs={crumbs}>
      <JsonLdScript data={[breadcrumbList(crumbs), place(page.district.name, path, page.district.division), listingItemList(heading, page.listings, locale)]} />
      <h1>{heading}</h1>
      <p>{page.intro}</p>
      <PromoSlot placement="destination_pages" locale={locale} location={page.district.slug} className="not-prose mt-8" />
      {page.district.areas.length > 0 ? (
        <section className="mt-8">
          <h2>{t("public.areasIn", { place: page.district.name })}</h2>
          <ul>
            {page.district.areas.map((area) => (
              <li key={area.slug}>
                <Link href={at(seoPaths.area(page.district.slug, area.slug))}>{area.name}</Link> ·{" "}
                {t("public.places", { count: format.number(area.listingCount) })}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <ListingLinks heading={t("public.placesToStayIn", { place: page.district.name })} listings={page.listings} />
    </PublicPage>
  );
}

export default function DistrictPage({ params }: PageProps<"/[lang]/stays/[district]">) {
  return (
    <Suspense>
      <DistrictContent params={params} />
    </Suspense>
  );
}
