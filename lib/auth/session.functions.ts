import { createServerFn } from "@tanstack/react-start";

import { ensureUserCode } from "@/lib/server/user-code";

import { getServerSession } from "./server";

/** Callable from loaders/beforeLoad on both server and client. */
export const getSession = createServerFn({ method: "GET" }).handler(
  async () => {
    const session = await getServerSession();
    if (!session) return null;
    const { id, name, email, image } = session.user;
    // Users from before share codes get one on their next visit.
    const code = session.user.code ?? (await ensureUserCode(id));
    return { user: { id, name, email, image: image ?? null, code } };
  },
);

export type AppSession = Awaited<ReturnType<typeof getSession>>;
