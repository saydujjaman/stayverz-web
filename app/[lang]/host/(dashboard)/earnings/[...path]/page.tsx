import type { Metadata } from "next";
import { HostScreen, hostScreenMetadata } from "@/features/pages/components/host-screen";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/host/earnings/[...path]">): Promise<Metadata> {
  return hostScreenMetadata(["earnings", ...(await params).path], await searchParams);
}

export default async function Page({ params, searchParams }: PageProps<"/[lang]/host/earnings/[...path]">) {
  return <HostScreen path={["earnings", ...(await params).path]} searchParams={await searchParams} />;
}
