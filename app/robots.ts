import type { MetadataRoute } from "next";
import { PROTECTED_AREAS } from "@/config/roles";
import { LOGIN_PATH, REFRESH_PATH } from "@/config/session";
import { siteConfig } from "@/config/site";
import { absoluteUrl } from "@/lib/seo/urls";
import { SITEMAP_SEGMENTS } from "@/types/seo";

/** Public pages are open to crawlers; role dashboards, sign-in and internal routes are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...PROTECTED_AREAS.map((area) => `${area}/`), LOGIN_PATH, REFRESH_PATH, "/ai/"],
    },
    sitemap: [...SITEMAP_SEGMENTS, "blog"].map((segment) => absoluteUrl(`/sitemap/${segment}.xml`)),
    host: siteConfig.url,
  };
}
