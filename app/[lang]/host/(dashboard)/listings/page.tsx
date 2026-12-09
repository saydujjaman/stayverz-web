import type { Metadata } from "next";
import { HostScreen, hostScreenMetadata } from "@/features/pages/components/host-screen";

export async function generateMetadata({ searchParams }: PageProps<"/[lang]/host/listings">): Promise<Metadata> {
  return hostScreenMetadata(["listings"], await searchParams);
}

export default async function Page({ searchParams }: PageProps<"/[lang]/host/listings">) {
  return <HostScreen path={["listings"]} searchParams={await searchParams} />;
}
