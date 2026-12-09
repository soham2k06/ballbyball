import prisma from "@/lib/db/prisma";
import { isObjectId } from "@/lib/user-code";

/** Display name of the owner of a shared (`?user=`) page, or null. */
export async function getSharedUserName(userRef?: string | null) {
  if (!userRef) return null;
  try {
    const user = await prisma.user.findUnique({
      where: isObjectId(userRef) ? { id: userRef } : { code: userRef.toLowerCase() },
      select: { name: true },
    });
    return user?.name?.split(" ")[0] ?? null;
  } catch {
    return null;
  }
}
