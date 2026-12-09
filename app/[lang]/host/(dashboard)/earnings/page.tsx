import type { Metadata } from "next";
import { HostScreen, hostScreenMetadata } from "@/features/pages/components/host-screen";

export async function generateMetadata({ searchParams }: PageProps<"/[lang]/host/earnings">): Promise<Metadata> {
  return hostScreenMetadata(["earnings"], await searchParams);
}

export default async function Page({ searchParams }: PageProps<"/[lang]/host/earnings">) {
  return <HostScreen path={["earnings"]} searchParams={await searchParams} />;
}
