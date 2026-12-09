import type { Metadata } from "next";
import { HostScreen, hostScreenMetadata } from "@/features/pages/components/host-screen";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/host/calendar/[...path]">): Promise<Metadata> {
  return hostScreenMetadata(["calendar", ...(await params).path], await searchParams);
}

export default async function Page({ params, searchParams }: PageProps<"/[lang]/host/calendar/[...path]">) {
  return <HostScreen path={["calendar", ...(await params).path]} searchParams={await searchParams} />;
}
