import { Suspense, type ReactNode } from "react";
import ConsoleLoading from "@/app/[lang]/admin/loading";

/**
 * Wraps an admin page so its staff, permission and 2FA checks (and the data
 * that follows them) stream inside the page's own boundary.
 *
 * Next.js keeps the admin layout mounted between admin pages, so a boundary
 * above the page (the layout, or the console's loading.tsx) cannot show while
 * one admin page moves to another. With this boundary the next page's skeleton
 * shows at once, and the checks run per request, never cached.
 */
export function adminPage<P extends object>(Page: (props: P) => ReactNode | Promise<ReactNode>): (props: P) => ReactNode {
  function AdminPage(props: P) {
    return (
      <Suspense fallback={<ConsoleLoading />}>
        <Page {...props} />
      </Suspense>
    );
  }
  AdminPage.displayName = `adminPage(${Page.name || "Page"})`;
  return AdminPage;
}
