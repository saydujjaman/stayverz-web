import "server-only";

import { siteConfig } from "@/config/site";
import { toIsoDate } from "@/lib/dates/iso-date";
import type { SessionUser } from "@/types/auth";
import { samplePhoto } from "./photos";

/** The handoff's sample data is written for Friday 18 December 2026. */
export const MOCK_TODAY = toIsoDate("2026-12-18");

export function greetingFor(now: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: siteConfig.businessTimeZone }).format(now),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export const MOCK_HOST: SessionUser = {
  id: "usr_host_nusrat",
  name: "Nusrat Jahan",
  email: "nusrat@example.com",
  phone: "01711-XXX678",
  avatarUrl: samplePhoto("people/host.png"),
  role: "host",
};

export const LISTING_IDS = {
  seaView: "lst_sea_view",
  hillHouse: "lst_hill_house",
  bananiFlat: "lst_banani_flat",
  seaCrown: "lst_sea_crown",
} as const;
