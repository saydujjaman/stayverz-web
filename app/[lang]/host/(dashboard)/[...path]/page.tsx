import type { Metadata } from "next";
import { HostScreen, hostScreenMetadata } from "@/features/pages/components/host-screen";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/host/[...path]">): Promise<Metadata> {
  return hostScreenMetadata((await params).path, await searchParams);
}

export default async function HostScreenPage({ params, searchParams }: PageProps<"/[lang]/host/[...path]">) {
  return <HostScreen path={(await params).path} searchParams={await searchParams} />;
}
