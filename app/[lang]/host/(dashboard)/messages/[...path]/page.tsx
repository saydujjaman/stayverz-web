import type { Metadata } from "next";
import { HostScreen, hostScreenMetadata } from "@/features/pages/components/host-screen";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/host/messages/[...path]">): Promise<Metadata> {
  return hostScreenMetadata(["messages", ...(await params).path], await searchParams);
}

export default async function Page({ params, searchParams }: PageProps<"/[lang]/host/messages/[...path]">) {
  return <HostScreen path={["messages", ...(await params).path]} searchParams={await searchParams} />;
}
