import { createServerFn } from "@tanstack/react-start";
import { deleteCookie, setCookie } from "@tanstack/react-start/server";

import {
  ADMIN_SESSION_SECONDS,
  createAdminToken,
  isAdminPassword,
} from "@/lib/server/admin-token";
import { isSuperAdmin, SUPER_ADMIN_COOKIE } from "@/lib/server/super-admin";

export const getSuperAdminStatus = createServerFn({ method: "GET" }).handler(
  () => isSuperAdmin(),
);

export const superAdminLogin = createServerFn({ method: "POST" })
  .validator((password: string) => password)
  .handler(({ data: password }): { error?: string } => {
    if (!isAdminPassword(password))
      return { error: "Wrong password." };
    setCookie(SUPER_ADMIN_COOKIE, createAdminToken(process.env.ADMIN_SECRET!), {
      httpOnly: true,
      path: "/",
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: ADMIN_SESSION_SECONDS,
    });
    return {};
  });

export const superAdminLogout = createServerFn({ method: "POST" }).handler(
  () => {
    deleteCookie(SUPER_ADMIN_COOKIE, { path: "/" });
  },
);
