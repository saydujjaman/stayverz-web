import { redirect } from "next/navigation";
import { ADMIN_HOME } from "@/config/admin-navigation";

/** Old Super Admin home: the console is shared, with Super Admin-only sections shown by permission. */
export default function SuperAdminDashboard() {
  redirect(ADMIN_HOME);
}
