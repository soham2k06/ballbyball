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

/**
 * Matches by the month or year they were played in, in the phone's time zone, newest first. Overall,
 * it's all of them.
 */
export function byPeriod<M extends { createdAt: string }>(matches: M[], capPeriod: string, zone = "UTC") {
  if (capPeriod === "ALL") return [{ period: "ALL", matches }];
  const format = (timeZone: string) => new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit" });
  let days: Intl.DateTimeFormat;
  try {
    days = format(zone);
  } catch {
    days = format("UTC"); // A zone this server doesn't know.
  }
  const periodOf = (date: Date) => {
    const part = Object.fromEntries(days.formatToParts(date).map((p) => [p.type, p.value]));
    return capPeriod === "YEAR" ? part.year! : `${part.year}-${part.month}`;
  };
  const periods = new Map<string, M[]>();
  for (const m of matches) {
    const key = periodOf(new Date(m.createdAt));
    periods.set(key, [...(periods.get(key) ?? []), m]);
  }
  return [...periods].map(([period, matches]) => ({ period, matches })).sort((a, b) => (a.period < b.period ? 1 : -1));
}
