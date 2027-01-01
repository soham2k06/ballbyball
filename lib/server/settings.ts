import { toCapPeriod } from "@/lib/cap-period";
import prisma from "@/lib/db/prisma";
import { isObjectId } from "@/lib/user-code";
import type { Settings } from "@/lib/validation/settings";

/** `userId` may be a share code nobody has (see `resolveUserRef`). */
export async function loadSettings(userId: string): Promise<Settings> {
  const user = isObjectId(userId)
    ? await prisma.user.findUnique({ where: { id: userId }, select: { capPeriod: true } })
    : null;
  return { capPeriod: toCapPeriod(user?.capPeriod) };
}

export async function saveSettings(userId: string, { capPeriod }: Settings): Promise<Settings> {
  await prisma.user.update({ where: { id: userId }, data: { capPeriod }, select: { id: true } });
  return { capPeriod };
}
