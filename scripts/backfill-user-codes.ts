/**
 * Gives every user without one a short share code (see lib/user-code.ts).
 * Run this before `prisma db push`: Mongo's unique index on `code` treats
 * missing values as duplicates, so the push fails while any user lacks one.
 *
 *   npx tsx scripts/backfill-user-codes.ts           # dry run
 *   npx tsx scripts/backfill-user-codes.ts --write
 */
import { PrismaClient } from "@prisma/client";

import { generateUserCode } from "../lib/user-code";

const prisma = new PrismaClient();
const write = process.argv.includes("--write");

async function main() {
  const db = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  const users = await prisma.user.findMany({ select: { id: true, code: true } });
  const taken = new Set(users.flatMap((u) => (u.code ? [u.code] : [])));
  const missing = users.filter((u) => !u.code);
  console.log(`${db}: ${users.length} users, ${missing.length} without a code`);

  for (const u of missing) {
    let code: string;
    do code = generateUserCode();
    while (taken.has(code));
    taken.add(code);
    if (write) await prisma.user.update({ where: { id: u.id }, data: { code } });
  }
  console.log(write ? "Done." : "Dry run; pass --write to save.");
}

main().finally(() => prisma.$disconnect());
