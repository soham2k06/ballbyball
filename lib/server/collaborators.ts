import prisma from "@/lib/db/prisma";

import { ensureUserCode } from "./user-code";

/** A random, unguessable invite token (128 bits, URL-safe). */
export function newInviteToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Buffer.from(bytes).toString("base64url");
}

/** The owner behind an invite token, or null when the link was reset or turned off. */
export async function findInvite(token: string) {
  if (!/^[\w-]{10,64}$/.test(token)) return null;
  const invite = await prisma.collaboratorInvite.findUnique({
    where: { token },
    select: { ownerId: true },
  });
  if (!invite) return null;
  const owner = await prisma.user.findUnique({
    where: { id: invite.ownerId },
    select: { id: true, name: true, image: true, code: true },
  });
  if (!owner) return null;
  return { ...owner, code: owner.code ?? (await ensureUserCode(owner.id)) };
}
