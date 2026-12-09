/**
 * Gives every user and player without one a short share code (lib/user-code.ts).
 * Run this before `prisma db push`: Mongo's unique index on `users.code` treats
 * missing values as duplicates, so the push fails while any user lacks one.
 * Until players have codes, rivalry links fall back to the long player ids.
 *
 *   npx tsx scripts/backfill-codes.ts           # dry run
 *   npx tsx scripts/backfill-codes.ts --write
 */
import { PrismaClient } from "@prisma/client";

import { generatePlayerCode, generateUserCode } from "../lib/user-code";

const prisma = new PrismaClient();
const write = process.argv.includes("--write");

function fresh(taken: Set<string>, generate: () => string) {
  let code: string;
  do code = generate();
  while (taken.has(code));
  taken.add(code);
  return code;
}

async function main() {
  const db = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);

  const users = await prisma.user.findMany({ select: { id: true, code: true } });
  const userCodes = new Set(users.flatMap((u) => (u.code ? [u.code] : [])));
  const usersMissing = users.filter((u) => !u.code);
  console.log(`${db}: ${users.length} users, ${usersMissing.length} without a code`);
  for (const u of usersMissing) {
    const code = fresh(userCodes, generateUserCode);
    if (write) await prisma.user.update({ where: { id: u.id }, data: { code } });
  }

  // Player codes only need to be unique among one user's players.
  const players = await prisma.player.findMany({ select: { id: true, userId: true, code: true } });
  const playerCodes = new Map<string, Set<string>>();
  for (const p of players) {
    if (!playerCodes.has(p.userId)) playerCodes.set(p.userId, new Set());
    if (p.code) playerCodes.get(p.userId)!.add(p.code);
  }
  const playersMissing = players.filter((p) => !p.code);
  console.log(`${db}: ${players.length} players, ${playersMissing.length} without a code`);
  for (const p of playersMissing) {
    const code = fresh(playerCodes.get(p.userId)!, generatePlayerCode);
    if (write) await prisma.player.update({ where: { id: p.id }, data: { code } });
  }

  console.log(write ? "Done." : "Dry run; pass --write to save.");
}

main().finally(() => prisma.$disconnect());
