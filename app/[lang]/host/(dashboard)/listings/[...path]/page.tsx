import type { Metadata } from "next";
import { HostScreen, hostScreenMetadata } from "@/features/pages/components/host-screen";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/host/listings/[...path]">): Promise<Metadata> {
  return hostScreenMetadata(["listings", ...(await params).path], await searchParams);
}

export default async function Page({ params, searchParams }: PageProps<"/[lang]/host/listings/[...path]">) {
  return <HostScreen path={["listings", ...(await params).path]} searchParams={await searchParams} />;
}
