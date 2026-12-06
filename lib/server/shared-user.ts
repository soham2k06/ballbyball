import prisma from "@/lib/db/prisma";

/** Display name of the owner of a shared (`?user=`) page, or null. */
export async function getSharedUserName(userRef?: string | null) {
  if (!userRef || !/^[a-f0-9]{24}$/i.test(userRef)) return null;
  try {
    const user = await prisma.user.findUnique({
      where: { id: userRef },
      select: { name: true },
    });
    return user?.name?.split(" ")[0] ?? null;
  } catch {
    return null;
  }
}
