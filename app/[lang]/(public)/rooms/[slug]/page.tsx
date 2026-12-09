import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PromoSlot } from "@/components/promo/promo-slot";
import { JsonLdScript } from "@/components/seo/json-ld";
import { PublicPage } from "@/features/public/components/public-content";
import { getSeoListing } from "@/lib/api/seo";
import { getPublicI18n } from "@/lib/i18n/server";
import { breadcrumbList, lodgingBusiness } from "@/lib/seo/json-ld";
import { seoLocalesOf } from "@/lib/seo/locales";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { localizedPath, seoPaths } from "@/lib/seo/urls";

/** One listing, e.g. /rooms/sea-view-2-bedroom-flat-kolatoli. */
export async function generateMetadata({ params }: PageProps<"/[lang]/rooms/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { t, format, locale } = await getPublicI18n();
  const listing = await getSeoListing(slug, locale);
  if (!listing) return notFoundMetadata(t("public.notFound"));
  return pageMetadata({
    title: t("public.listingTitle", { title: listing.title, area: listing.areaName, district: listing.districtName }),
    description: t("public.listingDescription", { description: listing.description, price: format.money(listing.nightlyFrom) }),
    path: seoPaths.listing(listing.slug),
    locale: locale,
    locales: seoLocalesOf(listing.locales),
    imageUrl: listing.imageUrl,
  });
}

async function ListingContent({ params }: Pick<PageProps<"/[lang]/rooms/[slug]">, "params">) {
  const { slug } = await params;
  const { t, format, locale } = await getPublicI18n();
  const listing = await getSeoListing(slug, locale);
  if (!listing) notFound();
  const at = (path: string) => localizedPath(path, locale);
  const price = format.money(listing.nightlyFrom);
  const crumbs = [
    { name: t("public.crumbStays"), path: at("/stays") },
    { name: listing.districtName, path: at(seoPaths.district(listing.districtSlug)) },
    { name: listing.areaName, path: at(seoPaths.area(listing.districtSlug, listing.areaSlug)) },
    { name: listing.title, path: at(seoPaths.listing(listing.slug)) },
  ];
  return (
    <PublicPage crumbs={crumbs}>
      <JsonLdScript data={[breadcrumbList(crumbs), lodgingBusiness(listing, locale, t("public.priceRange", { price }))]} />
      <article>
        <h1>{listing.title}</h1>
        <p>
          {listing.areaName}, {listing.districtName} · <Link href={at(seoPaths.category(listing.categorySlug))}>{listing.categoryName}</Link>
        </p>
        <p>
          {t("public.listingFacts", {
            guests: format.number(listing.guests),
            bedrooms: format.number(listing.bedrooms),
            bathrooms: format.number(listing.bathrooms),
            price,
          })}
        </p>
        <p>{listing.description}</p>
        {listing.amenities.length > 0 ? (
          <section className="mt-8">
            <h2>{t("public.offers")}</h2>
            <ul>
              {listing.amenities.map((amenity) => (
                <li key={amenity}>{amenity}</li>
              ))}
            </ul>
          </section>
        ) : null}
        <PromoSlot placement="listing_details" locale={locale} className="not-prose mt-10" />
      </article>
    </PublicPage>
  );
}

export default function ListingPage({ params }: PageProps<"/[lang]/rooms/[slug]">) {
  return (
    <Suspense>
      <ListingContent params={params} />
    </Suspense>
  );
}
