import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageViewScreen } from "@/components/host/page-view";
import { withSession } from "@/lib/auth/session";
import { getHostScreen, screenQueryKey } from "@/lib/api/screen";

export type SearchParams = Record<string, string | string[] | undefined>;

function flatten(searchParams: SearchParams): Record<string, string> {
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(searchParams)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (typeof first === "string") query[key] = first;
  }
  return query;
}

export async function hostScreenMetadata(path: string[], searchParams: SearchParams): Promise<Metadata> {
  const view = await withSession(() => getHostScreen(path, screenQueryKey(flatten(searchParams))));
  return { title: view?.title ?? "Hosting" };
}

/** Host screens that follow the handoff's shared page pattern. */
export async function HostScreen({ path, searchParams }: { path: string[]; searchParams: SearchParams }) {
  const query = flatten(searchParams);
  const view = await withSession(() => getHostScreen(path, screenQueryKey(query)));
  if (!view) notFound();
  return <PageViewScreen key={`${path.join("/")}?${new URLSearchParams(query).toString()}`} view={view} />;
}
