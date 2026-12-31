import { getCookie } from "@tanstack/react-start/server";

import { isAdminToken } from "./admin-token";

export const SUPER_ADMIN_COOKIE = "sadmin_auth";

/** True when the current request carries an admin cookie this server signed. */
export function isSuperAdmin() {
  return isAdminToken(getCookie(SUPER_ADMIN_COOKIE));
}
