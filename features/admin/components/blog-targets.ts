import "server-only";

import { adminApi } from "@/lib/api/admin";
import { getSeoCategories, getSeoDistricts } from "@/lib/api/seo";
import { seoPaths } from "@/lib/seo/urls";
import type { LinkTarget } from "./blog-editor";

/** Articles and public pages an article can link to (internal linking) or list as related. */
export async function blogLinkTargets(): Promise<LinkTarget[]> {
  const [posts, categories, districts] = await Promise.all([
    adminApi().blog.list({ page: 1, pageSize: 500, sort: "title", dir: "asc" }),
    getSeoCategories("en").catch(() => []),
    getSeoDistricts("en").catch(() => []),
  ]);
  return [
    ...posts.items.map((post) => ({ id: post.id, title: post.title, path: `/blog/${post.slug}`, locale: post.locale })),
    { id: "page_stays", title: "Stays in Bangladesh", path: "/stays", locale: "any" as const },
    ...districts.map((district) => ({ id: `district_${district.slug}`, title: `Stays · ${district.name}`, path: seoPaths.district(district.slug), locale: "any" as const })),
    ...categories.map((category) => ({ id: `category_${category.slug}`, title: `Category · ${category.name}`, path: seoPaths.category(category.slug), locale: "any" as const })),
  ];
}
