import type { PrismaClient } from "@prisma/client";

import { getServerSession } from "@/lib/auth/server";

export async function getValidatedUser() {
  const session = await getServerSession();
  if (!session?.user?.id) throw new Error("User not authenticated");
  return session.user.id;
}

/**
 * A name for the entity that none of the user's others have, adding " (1)",
 * " (2)", ... when it's taken. Names are trimmed and compared ignoring case,
 * so "Warriors " and "warriors" both clash with "Warriors". `userId` is the
 * profile's owner (a collaborator writes under it), and `entityId` is the
 * entity being renamed, so keeping its own name isn't a clash.
 */
export async function createOrUpdateWithUniqueName(
  name: string,
  schema: PrismaClient["player"] | PrismaClient["team"] | PrismaClient["match"],
  userId: string,
  entityId?: string,
) {
  const base = name.trim();

  // Compared in code, not with a Mongo regex, so names with "(" or "." match literally.
  const others = await (schema as PrismaClient["player"]).findMany({
    where: { userId, ...(entityId ? { id: { not: entityId } } : {}) },
    select: { name: true },
  });
  const taken = new Set(others.map((o) => (o.name ?? "").trim().toLowerCase()));

  let newName = base;
  for (let counter = 1; taken.has(newName.toLowerCase()); counter++)
    newName = `${base} (${counter})`;
  return newName;
}

export function handleError(err: unknown) {
  if (err instanceof Error) throw new Error(err.message);
  else throw new Error("Something went wrong!");
}
