import { redirect } from "next/navigation";
import type { ListPageProps } from "@/lib/admin/page";

/** The old combined list: hosts and guests now have their own pages. */
export default async function UsersPage({ searchParams }: ListPageProps) {
  const params = await searchParams;
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (typeof value === "string" && value && key !== "role") next.set(key, value);
  const query = next.toString();
  redirect(`${params.role === "guest" ? "/admin/guests" : "/admin/hosts"}${query ? `?${query}` : ""}`);
}
