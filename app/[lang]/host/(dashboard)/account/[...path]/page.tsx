import type { Metadata } from "next";
import { HostScreen, hostScreenMetadata } from "@/features/pages/components/host-screen";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/host/account/[...path]">): Promise<Metadata> {
  return hostScreenMetadata(["account", ...(await params).path], await searchParams);
}

export default async function Page({ params, searchParams }: PageProps<"/[lang]/host/account/[...path]">) {
  return <HostScreen path={["account", ...(await params).path]} searchParams={await searchParams} />;
}
