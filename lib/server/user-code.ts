import prisma from "@/lib/db/prisma";
import { generateUserCode } from "@/lib/user-code";

/** A fresh code no other user has. */
export async function uniqueUserCode() {
  for (;;) {
    const code = generateUserCode();
    const taken = await prisma.user.findUnique({ where: { code }, select: { id: true } });
    if (!taken) return code;
  }
}

/** The user's code, assigning one if they predate codes. */
export async function ensureUserCode(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { code: true } });
  if (user?.code) return user.code;
  const code = await uniqueUserCode();
  await prisma.user.update({ where: { id: userId }, data: { code } });
  return code;
}
