import Link from "next/link";
import type { ReactNode } from "react";
import { getPublicI18n } from "@/lib/i18n/server";
import type { Crumb } from "@/lib/seo/json-ld";
import { localizedPath, seoPaths } from "@/lib/seo/urls";
import type { SeoListingSummary } from "@/types/seo";

/*
 * Plain, server-rendered content for the public SEO routes. These pages wait
 * for the approved guest designs: they carry only semantic structure and data,
 * with no visual design of their own (docs/SEO_ARCHITECTURE.md).
 */

/** Crumb paths are already in the page language (see localizedPath). */
export async function PublicPage({ crumbs, children }: { crumbs: readonly Crumb[]; children: ReactNode }) {
  const { t } = await getPublicI18n();
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <nav aria-label={t("public.breadcrumb")}>
        <ol className="flex flex-wrap gap-2 text-small">
          {crumbs.map((crumb, index) => (
            <li key={crumb.path}>
              {index === crumbs.length - 1 ? <span aria-current="page">{crumb.name}</span> : <Link href={crumb.path}>{crumb.name}</Link>}
            </li>
          ))}
        </ol>
      </nav>
      {children}
    </main>
  );
}

export async function ListingLinks({ heading, listings }: { heading: string; listings: readonly SeoListingSummary[] }) {
  const { t, format, locale } = await getPublicI18n();
  return (
    <section className="mt-8">
      <h2>{heading}</h2>
      {listings.length === 0 ? (
        <p>{t("public.noPlaces")}</p>
      ) : (
        <ul>
          {listings.map((listing) => (
            <li key={listing.slug}>
              <Link href={localizedPath(seoPaths.listing(listing.slug), locale)}>{listing.title}</Link> ·{" "}
              {t("public.nightlyFrom", { price: format.money(listing.nightlyFrom) })}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
