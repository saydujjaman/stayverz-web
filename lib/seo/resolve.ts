/** A public SEO page that depends on a resource the API may not have. */
export type SeoPageRef =
  | { kind: "district"; district: string }
  | { kind: "area"; district: string; area: string }
  | { kind: "category"; category: string }
  | { kind: "listing"; slug: string }
  | { kind: "blogPost"; slug: string }
  | { kind: "staticPage"; slug: string };

/**
 * Reads a pathname into the resource it shows, matching the patterns in
 * `seoPaths`. Index pages (/stays, /categories) and paths that match no route
 * return null; a path that is not valid URL encoding returns "malformed".
 */
export function readSeoPath(pathname: string): SeoPageRef | "malformed" | null {
  let parts: string[];
  try {
    parts = pathname.split("/").filter(Boolean).map((part) => decodeURIComponent(part));
  } catch {
    return "malformed";
  }
  const [root, first, second, ...rest] = parts;
  if (!first || rest.length > 0) return null;
  switch (root) {
    case "stays":
      return second ? { kind: "area", district: first, area: second } : { kind: "district", district: first };
    case "categories":
      return second ? null : { kind: "category", category: first };
    case "rooms":
      return second ? null : { kind: "listing", slug: first };
    case "blog":
      return second ? null : { kind: "blogPost", slug: first };
    case "pages":
      return second ? null : { kind: "staticPage", slug: first };
    default:
      return null;
  }
}
