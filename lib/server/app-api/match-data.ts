import type { Prisma } from "@prisma/client";

import prisma from "@/lib/db/prisma";
import { EMPTY_LINEUP, type Ball } from "@/lib/scoring";
import { ballSelect, setupOf } from "@/lib/server/match";

import type { SavedMatch } from "./engine";

/** Everything needed to replay a match, teams[0] batting first and rosters in their picked order. */
export const appMatchInclude = {
  ballEvents: { select: ballSelect, orderBy: { seq: "asc" } },
  matchTeams: {
    orderBy: [{ batFirst: "desc" }, { id: "asc" }],
    select: {
      batFirst: true,
      team: {
        select: {
          id: true,
          name: true,
          captain: true,
          teamPlayers: {
            orderBy: { id: "asc" },
            select: { player: { select: { id: true, name: true } } },
          },
        },
      },
    },
  },
} satisfies Prisma.MatchInclude;

type Row = Prisma.MatchGetPayload<{ include: typeof appMatchInclude }>;

/** A match as the apps see it. `lastOpId` is internal to the sync protocol. */
export function toAppMatch({
  ballEvents,
  matchTeams,
  lineup,
  lastOpId: _,
  ...rest
}: Row) {
  return {
    ...rest,
    allowSharedPlayers: !!rest.allowSharedPlayers,
    lineup: lineup ?? EMPTY_LINEUP,
    teams: matchTeams.map(({ batFirst, team }) => ({
      id: team.id,
      name: team.name,
      batFirst: !!batFirst,
      captain: team.captain,
      players: team.teamPlayers.map((tp) => tp.player),
      playerIds: team.teamPlayers.map((tp) => tp.player.id),
    })),
    ballEvents: ballEvents as Ball[],
  };
}

/** Matches ready for the engine's records functions, newest first. */
export async function savedMatches(
  where: Prisma.MatchWhereInput,
  take?: number,
): Promise<SavedMatch[]> {
  const rows = await prisma.match.findMany({
    where,
    take,
    orderBy: { createdAt: "desc" },
    include: appMatchInclude,
  });
  return rows
    .map(toAppMatch)
    .filter((m) => m.teams.length === 2)
    .map((m) => ({
      id: m.id,
      name: m.name,
      createdAt: m.createdAt.toISOString(),
      hasEnded: m.hasEnded,
      setup: setupOf(m),
      balls: m.ballEvents,
      names: Object.fromEntries(
        m.teams.flatMap((t) => t.players.map((p) => [p.id, p.name])),
      ),
    }));
}

/**
 * Ids of the matches these teams played. Looked up first, because filtering
 * matches through their teams makes MongoDB join every match with every roster.
 */
export async function matchIdsOf(teamIds: string[]) {
  const rows = await prisma.matchTeam.findMany({
    where: { teamId: { in: teamIds } },
    select: { matchId: true },
  });
  return [...new Set(rows.map((r) => r.matchId))];
}
