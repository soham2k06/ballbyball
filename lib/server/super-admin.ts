import { getCookie } from "@tanstack/react-start/server";

export const SUPER_ADMIN_COOKIE = "sadmin_auth";

/** True when the current request carries the super-admin cookie. */
export function isSuperAdmin() {
  return getCookie(SUPER_ADMIN_COOKIE) === "1";
}
