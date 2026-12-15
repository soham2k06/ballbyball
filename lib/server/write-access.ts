import prisma from "@/lib/db/prisma";
import { isObjectId } from "@/lib/user-code";

import { getValidatedUser } from "./auth";
import { HttpError } from "./http";
import { resolveUserRef } from "./user-ref";

export interface WriteAccess {
  /** Whose profile is written to: every row is stored under this user. */
  ownerId: string;
  /** Who is signed in and making the change. */
  actorId: string;
}

/** True when `actorId` may write to `ownerId`'s profile: it's theirs, or they joined it by invite. */
export async function canWrite(ownerId: string, actorId: string) {
  if (ownerId === actorId) return true;
  if (!isObjectId(ownerId)) return false;
  const row = await prisma.collaborator.findFirst({
    where: { ownerId, userId: actorId },
    select: { id: true },
  });
  return !!row;
}

/**
 * The profile a write goes to: the `?user=` ref when the signed-in user is its
 * owner or a collaborator, else their own. Unlike reads, a share ref alone
 * grants nothing: a stranger with the link gets a 403.
 */
export async function getWriteAccess(req: Request): Promise<WriteAccess> {
  const actorId = await getValidatedUser();
  const ref = new URL(req.url).searchParams.get("user");
  const ownerId = (await resolveUserRef(ref)) ?? actorId;
  if (!(await canWrite(ownerId, actorId)))
    throw new HttpError(403, "You can't edit this profile");
  return { ownerId, actorId };
}

/** Throws unless every id names one of the owner's rows, so a write can't pull in another profile's players or teams. */
export async function assertOwned(
  model: "player" | "team",
  ids: string[],
  ownerId: string,
) {
  const unique = [...new Set(ids)];
  if (!unique.length) return;
  if (!unique.every(isObjectId)) throw new HttpError(400, `Unknown ${model}`);
  const where = { id: { in: unique }, userId: ownerId };
  const found =
    model === "player"
      ? await prisma.player.count({ where })
      : await prisma.team.count({ where });
  if (found !== unique.length) throw new HttpError(400, `Unknown ${model}`);
}
