import { Prisma } from "@prisma/client";

import prisma from "@/lib/db/prisma";
import { playedMatch } from "@/lib/history/format";
import type { Ball } from "@/lib/scoring";

import { ballSelect } from "./match";
import { matchTeamsInclude, withSquads } from "./squads";

export { awardsOf, buildRecords, potmOf } from "@/lib/history/records";

/** Loads matches with their balls and both rosters (teams[0] bats first). */
export async function loadMatchesWithBalls(
  where: Prisma.MatchWhereInput,
  take?: number,
) {
  const matches = await prisma.match.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      name: true,
      createdAt: true,
      overs: true,
      hasEnded: true,
      allowSinglePlayer: true,
      allowSharedPlayers: true,
      userId: true,
      ballEvents: { select: ballSelect, orderBy: { seq: "asc" } },
      matchTeams: matchTeamsInclude,
    },
  });

  return (await withSquads(matches))
    .filter((m) => m.teams.length === 2)
    .map((m) => playedMatch({ ...m, log: m.ballEvents as Ball[] }));
}
