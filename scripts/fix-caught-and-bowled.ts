/**
 * Turns "caught" balls where the bowler took the catch into "caught & bowled"
 * (see normalizeWicket in lib/scoring/rules.ts). Safe to run more than once.
 *
 *   npx tsx scripts/fix-caught-and-bowled.ts           # dry run
 *   npx tsx scripts/fix-caught-and-bowled.ts --write
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const write = process.argv.includes("--write");

async function main() {
  const db = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);

  const caught = await prisma.ballEvent.findMany({
    where: { wicket: { is: { kind: "CAUGHT" } } },
    select: { id: true, matchId: true, bowlerId: true, wicket: true },
  });
  const wrong = caught.filter((b) => b.wicket?.fielderId === b.bowlerId);
  const matches = new Set(wrong.map((b) => b.matchId));
  console.log(
    `${db}: ${caught.length} caught balls, ${wrong.length} taken by the bowler in ${matches.size} matches`,
  );

  if (write)
    for (const b of wrong)
      await prisma.ballEvent.update({
        where: { id: b.id },
        data: {
          wicket: {
            set: { kind: "CAUGHT_AND_BOWLED", playerOutId: b.wicket!.playerOutId, fielderId: null },
          },
        },
      });

  console.log(write ? "Done." : "Dry run; pass --write to save.");
}

main().finally(() => prisma.$disconnect());
