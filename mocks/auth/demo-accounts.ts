import { MOCK_HOST } from "@/mocks/host/fixtures";
import type { Role, SessionUser } from "@/types/auth";

/** Development demo accounts, one per role. They all share STAYVERZ_DEMO_PASSWORD. */
export const DEMO_ACCOUNTS: Record<Role, SessionUser> = {
  host: { ...MOCK_HOST, email: "host@login.com" },
  co_host: { id: "usr_demo_cohost", name: "Rafiq Hasan", email: "co-host@login.com", phone: null, avatarUrl: null, role: "co_host" },
  guest: { id: "usr_demo_guest", name: "Tania Akter", email: "guest@login.com", phone: null, avatarUrl: null, role: "guest" },
  admin: { id: "usr_demo_admin", name: "Stayverz Admin", email: "admin@login.com", phone: null, avatarUrl: null, role: "admin" },
  super_admin: { id: "usr_demo_superadmin", name: "Stayverz Super Admin", email: "superadmin@login.com", phone: null, avatarUrl: null, role: "super_admin" },
};
