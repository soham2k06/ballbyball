import prisma from "@/lib/db/prisma";
import { isObjectId } from "@/lib/user-code";

import { getValidatedUser } from "./auth";

/**
 * Turns a `?user=` share ref into a user id. Accepts the short code, or a raw
 * id from links shared before codes existed. An unknown code is returned as-is
 * so queries match nothing instead of falling back to the viewer's own data.
 */
export async function resolveUserRef(ref: string | null | undefined) {
  if (!ref) return null;
  if (isObjectId(ref)) return ref;
  const user = await prisma.user.findUnique({
    where: { code: ref.toLowerCase() },
    select: { id: true },
  });
  return user?.id ?? ref;
}

/** Owner of the data a request reads: the `?user=` ref, else the signed-in user. */
export async function getOwnerId(req: Request) {
  const ref = new URL(req.url).searchParams.get("user");
  return (await resolveUserRef(ref)) ?? (await getValidatedUser());
}
