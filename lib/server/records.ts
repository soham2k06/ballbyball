import { Prisma } from "@prisma/client";

import prisma from "@/lib/db/prisma";
import { playedMatch } from "@/lib/history/format";
import type { Ball } from "@/lib/scoring";

import { ballSelect } from "./match";

export { buildRecords, potmOf } from "@/lib/history/records";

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
      ballEvents: { select: ballSelect, orderBy: { seq: "asc" } },
      matchTeams: {
        orderBy: [{ batFirst: "desc" }, { id: "asc" }],
        select: {
          team: {
            select: {
              id: true,
              name: true,
              teamPlayers: {
                select: { player: { select: { id: true, name: true } } },
              },
            },
          },
        },
      },
    },
  });

  return matches
    .filter((m) => m.matchTeams.length === 2)
    .map((m) =>
      playedMatch({
        ...m,
        teams: m.matchTeams.map(({ team }) => ({
          id: team.id,
          name: team.name,
          players: team.teamPlayers.map((tp) => tp.player),
        })),
        log: m.ballEvents as Ball[],
      }),
    );
}
