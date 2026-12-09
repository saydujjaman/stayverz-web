import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PublicPage } from "@/features/public/components/public-content";
import { getSeoCategories } from "@/lib/api/seo";
import { getPublicI18n } from "@/lib/i18n/server";
import { SEO_LOCALES } from "@/lib/seo/locales";
import { pageMetadata } from "@/lib/seo/metadata";
import { localizedPath, seoPaths } from "@/lib/seo/urls";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getPublicI18n();
  return pageMetadata({
    title: t("public.categoriesTitle"),
    description: t("public.categoriesDescription"),
    path: "/categories",
    locale: locale,
    locales: SEO_LOCALES,
  });
}

async function CategoryList() {
  // Rendered on request (then cached by lib/api/seo), so builds never call the API.
  await connection();
  const { locale } = await getPublicI18n();
  const categories = await getSeoCategories(locale);
  return (
    <ul>
      {categories.map((category) => (
        <li key={category.slug}>
          <Link href={localizedPath(seoPaths.category(category.slug), locale)}>{category.name}</Link> · {category.description}
        </li>
      ))}
    </ul>
  );
}

export default async function CategoriesPage() {
  const { t, locale } = await getPublicI18n();
  return (
    <PublicPage crumbs={[{ name: t("public.crumbCategories"), path: localizedPath("/categories", locale) }]}>
      <h1>{t("public.categoriesTitle")}</h1>
      <Suspense>
        <CategoryList />
      </Suspense>
    </PublicPage>
  );
}
