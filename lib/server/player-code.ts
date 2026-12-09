import prisma from "@/lib/db/prisma";
import { generatePlayerCode } from "@/lib/user-code";

/** `count` fresh codes that none of the user's players have yet. */
export async function newPlayerCodes(userId: string, count: number) {
  const existing = await prisma.player.findMany({
    where: { userId, code: { not: null } },
    select: { code: true },
  });
  const taken = new Set(existing.map((p) => p.code));
  const codes: string[] = [];
  while (codes.length < count) {
    const code = generatePlayerCode();
    if (taken.has(code)) continue;
    taken.add(code);
    codes.push(code);
  }
  return codes;
}
