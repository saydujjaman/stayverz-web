import type { ReactNode } from "react";

/** Super Admins use the shared admin console (/admin); this area only redirects there. */
export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
