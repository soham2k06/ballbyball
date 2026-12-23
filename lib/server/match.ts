import prisma from "@/lib/db/prisma";
import type { Ball, Lineup, MatchSetup } from "@/lib/scoring";
import { EMPTY_LINEUP } from "@/lib/scoring";

/** Fields of a ball sent to clients. */
export const ballSelect = {
  seq: true,
  innings: true,
  batsmanId: true,
  nonStrikerId: true,
  bowlerId: true,
  runs: true,
  extra: true,
  wicket: true,
} as const;

/**
 * Ball filter for player stats, records and rivalries: super overs (innings 2+)
 * decide a tied match but, as in official cricket, don't count in anyone's figures.
 */
export const matchInningsOnly = { innings: { lt: 2 } } as const;

/** Teams ordered so that teams[0] bats first (ties broken by creation order). */
export const matchTeamsInclude = {
  orderBy: [{ batFirst: "desc" as const }, { id: "asc" as const }],
  select: {
    batFirst: true,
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
};

export async function findMatch(id: string, userId: string) {
  const raw = await prisma.match.findFirst({
    where: { id, userId },
    include: {
      ballEvents: { select: ballSelect, orderBy: { seq: "asc" } },
      matchTeams: matchTeamsInclude,
    },
  });
  if (!raw) return null;
  const { matchTeams, ballEvents, ...rest } = raw;
  const teams = matchTeams.map(({ team, batFirst }) => ({
    id: team.id,
    name: team.name,
    batFirst: !!batFirst,
    players: team.teamPlayers.map((tp) => tp.player),
    playerIds: team.teamPlayers.map((tp) => tp.player.id),
  }));
  return {
    ...rest,
    lineup: (rest.lineup ?? EMPTY_LINEUP) as Lineup,
    teams,
    ballEvents: ballEvents as Ball[],
  };
}

export type LoadedMatch = NonNullable<Awaited<ReturnType<typeof findMatch>>>;

export function setupOf(match: {
  overs: number;
  allowSinglePlayer: boolean;
  teams: { id: string; name: string; playerIds: string[] }[];
}): MatchSetup {
  if (match.teams.length !== 2)
    throw new Error("Match must have exactly 2 teams");
  return {
    overs: match.overs,
    allowSinglePlayer: match.allowSinglePlayer,
    teams: [
      {
        id: match.teams[0].id,
        name: match.teams[0].name,
        playerIds: match.teams[0].playerIds,
      },
      {
        id: match.teams[1].id,
        name: match.teams[1].name,
        playerIds: match.teams[1].playerIds,
      },
    ],
  };
}
