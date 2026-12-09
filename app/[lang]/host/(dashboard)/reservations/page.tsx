import type { Metadata } from "next";
import { HostScreen, hostScreenMetadata } from "@/features/pages/components/host-screen";

export async function generateMetadata({ searchParams }: PageProps<"/[lang]/host/reservations">): Promise<Metadata> {
  return hostScreenMetadata(["reservations"], await searchParams);
}

export default async function Page({ searchParams }: PageProps<"/[lang]/host/reservations">) {
  return <HostScreen path={["reservations"]} searchParams={await searchParams} />;
}
