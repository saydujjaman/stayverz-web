import type { Metadata } from "next";
import { HostScreen, hostScreenMetadata } from "@/features/pages/components/host-screen";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/host/reservations/[...path]">): Promise<Metadata> {
  return hostScreenMetadata(["reservations", ...(await params).path], await searchParams);
}

export default async function Page({ params, searchParams }: PageProps<"/[lang]/host/reservations/[...path]">) {
  return <HostScreen path={["reservations", ...(await params).path]} searchParams={await searchParams} />;
}
