import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PromoSlot } from "@/components/promo/promo-slot";
import { JsonLdScript } from "@/components/seo/json-ld";
import { ListingLinks, PublicPage } from "@/features/public/components/public-content";
import { getSeoCategoryPage } from "@/lib/api/seo";
import { getPublicI18n } from "@/lib/i18n/server";
import { breadcrumbList, listingItemList } from "@/lib/seo/json-ld";
import { seoLocalesOf } from "@/lib/seo/locales";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { localizedPath, seoPaths } from "@/lib/seo/urls";

/** One kind of stay across Bangladesh, e.g. /categories/flats. */
export async function generateMetadata({ params }: PageProps<"/[lang]/categories/[category]">): Promise<Metadata> {
  const { category } = await params;
  const { t, format, locale } = await getPublicI18n();
  const page = await getSeoCategoryPage(category, locale);
  if (!page) return notFoundMetadata(t("public.notFound"));
  return pageMetadata({
    title: t("public.categoryTitle", { name: page.category.name }),
    description: t("public.categoryDescription", { intro: page.intro, count: format.number(page.category.listingCount) }),
    path: seoPaths.category(page.category.slug),
    locale: locale,
    locales: seoLocalesOf(page.category.locales),
  });
}

async function CategoryContent({ params }: Pick<PageProps<"/[lang]/categories/[category]">, "params">) {
  const { category } = await params;
  const { t, locale } = await getPublicI18n();
  const page = await getSeoCategoryPage(category, locale);
  if (!page) notFound();
  const at = (path: string) => localizedPath(path, locale);
  const crumbs = [
    { name: t("public.crumbCategories"), path: at("/categories") },
    { name: page.category.name, path: at(seoPaths.category(page.category.slug)) },
  ];
  return (
    <PublicPage crumbs={crumbs}>
      <JsonLdScript data={[breadcrumbList(crumbs), listingItemList(page.category.name, page.listings, locale)]} />
      <h1>{t("public.categoryTitle", { name: page.category.name })}</h1>
      <p>{page.intro}</p>
      <PromoSlot placement="destination_pages" locale={locale} className="not-prose mt-8" />
      <ListingLinks heading={page.category.name} listings={page.listings} />
    </PublicPage>
  );
}

export default function CategoryPage({ params }: PageProps<"/[lang]/categories/[category]">) {
  return (
    <Suspense>
      <CategoryContent params={params} />
    </Suspense>
  );
}
