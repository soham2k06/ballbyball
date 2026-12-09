import { createServerFn } from "@tanstack/react-start";

import { getServerSession } from "./server";

/** Callable from loaders/beforeLoad on both server and client. */
export const getSession = createServerFn({ method: "GET" }).handler(
  async () => {
    const session = await getServerSession();
    if (!session) return null;
    const { id, name, email, image } = session.user;
    return { user: { id, name, email, image: image ?? null } };
  },
);

export type AppSession = Awaited<ReturnType<typeof getSession>>;
