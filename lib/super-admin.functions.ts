import { createServerFn } from "@tanstack/react-start";
import { deleteCookie, setCookie } from "@tanstack/react-start/server";

import { isSuperAdmin, SUPER_ADMIN_COOKIE } from "@/lib/server/super-admin";

export const getSuperAdminStatus = createServerFn({ method: "GET" }).handler(
  () => isSuperAdmin(),
);

export const superAdminLogin = createServerFn({ method: "POST" })
  .validator((password: string) => password)
  .handler(({ data: password }): { error?: string } => {
    if (!process.env.ADMIN_SECRET || password !== process.env.ADMIN_SECRET)
      return { error: "Wrong password." };
    setCookie(SUPER_ADMIN_COOKIE, "1", {
      httpOnly: true,
      path: "/",
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24, // 24 h
    });
    return {};
  });

export const superAdminLogout = createServerFn({ method: "POST" }).handler(
  () => {
    deleteCookie(SUPER_ADMIN_COOKIE, { path: "/" });
  },
);
