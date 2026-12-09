import "server-only";

import { adminApi } from "@/lib/api/admin";

/** Listings and hosts a campaign can be limited to. */
export async function campaignOptions() {
  const [listings, hosts] = await Promise.all([
    adminApi().listings.list({ page: 1, pageSize: 500, status: "approved", sort: "title", dir: "asc" }),
    adminApi().users.list({ page: 1, pageSize: 500, role: "host", sort: "name", dir: "asc" }),
  ]);
  return {
    listings: listings.items.map((item) => ({ id: item.id, name: `${item.title} · ${item.city}` })),
    hosts: hosts.items.map((item) => ({ id: item.id, name: item.name })),
  };
}
