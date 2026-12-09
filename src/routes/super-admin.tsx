import { createFileRoute } from "@tanstack/react-router";

import { getSuperAdminStatus } from "@/lib/super-admin.functions";

import AdminDashboard from "@/features/super-admin/dashboard";
import AdminLogin from "@/features/super-admin/login";

export const Route = createFileRoute("/super-admin")({
  head: () => ({
    meta: [
      { title: "Admin - BallByBall" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: () => getSuperAdminStatus(),
  component: SuperAdminPage,
});

function SuperAdminPage() {
  const authed = Route.useLoaderData();
  return authed ? <AdminDashboard /> : <AdminLogin />;
}
