import type { MessageKey } from "@/lib/i18n/translate";
import { ROLES, type Role } from "@/types/auth";

export const ROLE_HOME: Record<Role, string> = {
  host: "/host/dashboard",
  co_host: "/co-host/dashboard",
  admin: "/admin/dashboard",
  super_admin: "/admin/dashboard",
  guest: "/guest/dashboard",
};

/** Dictionary keys for role names. */
export const ROLE_LABEL: Record<Role, MessageKey> = {
  host: "roles.host",
  co_host: "roles.co_host",
  admin: "roles.admin",
  super_admin: "roles.super_admin",
  guest: "roles.guest",
};

export const ROLE_AREA: Record<Role, string> = {
  host: "/host",
  co_host: "/co-host",
  admin: "/admin",
  super_admin: "/super-admin",
  guest: "/guest",
};

export const PROTECTED_AREAS: readonly string[] = ROLES.map((role) => ROLE_AREA[role]);

export function isInArea(pathname: string, area: string): boolean {
  return pathname === area || pathname.startsWith(`${area}/`);
}

