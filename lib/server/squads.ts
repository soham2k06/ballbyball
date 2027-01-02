import type { Prisma } from "@prisma/client";

import prisma from "@/lib/db/prisma";
import { heldTo, matchSquads, playedFor, replay, sharedPlayerIds, type Ball, type Lineup } from "@/lib/scoring";
import { isObjectId } from "@/lib/user-code";

import { HttpError } from "./http";
import { assertOwned } from "./write-access";

/** Both sides of a match, teams[0] batting first (ties broken by creation order). */
export const matchTeamsInclude = {
  orderBy: [{ batFirst: "desc" as const }, { id: "asc" as const }],
  select: {
    batFirst: true,
    playerIds: true,
    team: {
      select: {
        id: true,
        name: true,
        captain: true,
        // In the picked order: ids go up as rows are made.
        teamPlayers: {
          orderBy: { id: "asc" as const },
          select: { player: { select: { id: true, name: true } } },
        },
      },
    },
  },
} satisfies Prisma.Match$matchTeamsArgs;

type Side = Prisma.MatchTeamGetPayload<Pick<typeof matchTeamsInclude, "select">>;

interface StoredMatch {
  userId: string;
  hasEnded: boolean;
  allowSharedPlayers: boolean | null;
  ballEvents: unknown[];
  matchTeams: Side[];
}

const squadsOf = (m: StoredMatch) =>
  matchSquads({
    sides: m.matchTeams.map((s) => ({
      saved: s.playerIds,
      roster: s.team.teamPlayers.map((tp) => tp.player.id),
    })),
    balls: m.ballEvents as Ball[],
    hasEnded: m.hasEnded,
    allowSharedPlayers: m.allowSharedPlayers,
  });

/** Swaps each match's `matchTeams` for `teams`: its own squads, whatever its teams look like now. */
export async function withSquads<M extends StoredMatch>(matches: M[]) {
  const names = new Map(
    matches.flatMap((m) =>
      m.matchTeams.flatMap((s) => s.team.teamPlayers.map((tp) => [tp.player.id, tp.player.name] as const)),
    ),
  );
  const squads = matches.map(squadsOf);
  // Whoever has left the team since isn't on a roster to take the name from.
  const left = [...new Set(squads.flat(2))].filter((id) => !names.has(id));
  if (left.length) {
    const owners = [...new Set(matches.map((m) => m.userId))];
    const players = await prisma.player.findMany({
      where: { id: { in: left }, userId: { in: owners } },
      select: { id: true, name: true },
    });
    for (const p of players) names.set(p.id, p.name);
  }
  return matches.map(({ matchTeams, ...rest }, m) => ({
    ...rest,
    teams: matchTeams.map(({ batFirst, team }, i) => {
      const playerIds = squads[m][i].filter((id) => names.has(id));
      return {
        id: team.id,
        name: team.name,
        batFirst: !!batFirst,
        captain: team.captain,
        players: playerIds.map((id) => ({ id, name: names.get(id)! })),
        playerIds,
      };
    }),
  }));
}

/** The players on these teams now, in order: what a new match starts with. */
export async function rostersOf(teamIds: string[]) {
  const rows = await prisma.teamPlayer.findMany({
    where: { teamId: { in: teamIds } },
    orderBy: { id: "asc" },
    select: { teamId: true, playerId: true },
  });
  return new Map(teamIds.map((id) => [id, rows.filter((r) => r.teamId === id).map((r) => r.playerId)]));
}

/**
 * Lets someone be scored who isn't in the squads the server has: they may have been
 * swapped out on another phone while this one was offline. Strangers are refused.
 * Returns the sides with everyone in the log in them.
 */
export async function admitPlayers<T extends { playerIds: string[] }>(
  teams: T[],
  userId: string,
  named: (string | null | undefined)[],
  log: Ball[],
): Promise<T[]> {
  const squad = new Set(teams.flatMap((t) => t.playerIds));
  const unknown = named.filter((id): id is string => !!id && !squad.has(id));
  if (!unknown.length) return teams;
  await assertOwned("player", unknown, userId);
  const played = playedFor(log);
  return teams.map((t, i) => ({ ...t, playerIds: [...new Set([...t.playerIds, ...played[i]])] }));
}

const storedMatch = {
  id: true,
  userId: true,
  hasEnded: true,
  allowSharedPlayers: true,
  allowSinglePlayer: true,
  overs: true,
  lineup: true,
  updatedAt: true,
  ballEvents: {
    orderBy: { seq: "asc" as const },
    select: { seq: true, innings: true, batsmanId: true, nonStrikerId: true, bowlerId: true, runs: true, extra: true, wicket: true },
  },
  matchTeams: matchTeamsInclude,
} satisfies Prisma.MatchSelect;

/** A side's squad after an edit: who was picked, plus whoever can't leave it any more. */
function editedSquad(
  picked: string[],
  side: number,
  m: StoredMatch & { overs: number; allowSinglePlayer: boolean; lineup: Lineup | null },
) {
  const balls = m.ballEvents as Ball[];
  const squads = squadsOf(m);
  const teams = m.matchTeams.map(({ team }, i) => ({ id: team.id, name: team.name, playerIds: squads[i] }));
  const { current } = replay({ overs: m.overs, allowSinglePlayer: m.allowSinglePlayer, teams: [teams[0], teams[1]] }, balls);
  return [...new Set([...picked, ...heldTo(side, balls, m.lineup, current)])];
}

const setSquad = (matchId: string, teamId: string, playerIds: string[]) =>
  prisma.matchTeam.updateMany({ where: { matchId, teamId }, data: { playerIds } });

const shareKnowingly = (matchId: string) =>
  prisma.match.update({ where: { id: matchId }, data: { allowSharedPlayers: true } });

/** A game left half scored is over after this long, whatever it says. */
const STALE = 24 * 3600 * 1000;

/**
 * The writes that change who is on a team, without touching the matches it has
 * played: those without squads of their own get them first. Matches still to start,
 * and the one being played, take the change too. `except` is left to the caller.
 */
async function rosterChange(teamId: string, playerIds: string[], except?: string) {
  const links = await prisma.matchTeam.findMany({
    where: { teamId },
    select: { matchId: true, playerIds: true },
  });
  const ids = (rows: typeof links) => rows.map((l) => l.matchId).filter((id) => id !== except);
  const matches = await prisma.match.findMany({
    where: {
      OR: [
        { id: { in: ids(links.filter((l) => !l.playerIds.length)) } },
        { id: { in: ids(links) }, hasEnded: false },
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: storedMatch,
  });
  const playing = matches.find(
    (m) => !m.hasEnded && m.ballEvents.length && m.updatedAt.getTime() > Date.now() - STALE,
  );

  const writes: Prisma.PrismaPromise<unknown>[] = [];
  for (const m of matches) {
    const side = m.matchTeams.findIndex((s) => s.team.id === teamId);
    const squads = squadsOf(m);
    if (m === playing || (!m.hasEnded && !m.ballEvents.length)) {
      squads[side] = editedSquad(playerIds, side, m);
      if (m === playing && !m.allowSharedPlayers && sharedPlayerIds(squads.map((s) => ({ playerIds: s }))).length)
        writes.push(shareKnowingly(m.id));
    }
    writes.push(setSquad(m.id, teamId, squads[side]));
  }
  return [
    ...writes,
    prisma.teamPlayer.deleteMany({ where: { teamId } }),
    prisma.teamPlayer.createMany({ data: playerIds.map((playerId) => ({ teamId, playerId })) }),
  ];
}

/** Saves a team. Matches it has already played keep the players they had. */
export async function saveTeam(
  teamId: string,
  team: { name: string; captain: string | null; playerIds: string[] },
) {
  const { playerIds, ...data } = team;
  await prisma.$transaction([
    ...(await rosterChange(teamId, [...new Set(playerIds)])),
    prisma.team.update({ where: { id: teamId }, data }),
  ]);
}

/**
 * Game-day changes: who is on each side of one match. The teams take the same
 * changes, and only those, so the next match starts with the right players and
 * someone who has left isn't put back.
 */
export async function saveMatchSquads(
  userId: string,
  matchId: string,
  picked: { id: string; playerIds: string[]; captain?: string | null }[],
) {
  if (!isObjectId(matchId)) throw new HttpError(404, "Not found");
  const match = await prisma.match.findFirst({ where: { id: matchId, userId }, select: storedMatch });
  if (!match) throw new HttpError(404, "Not found");
  const sideOf = (teamId: string) => match.matchTeams.findIndex((s) => s.team.id === teamId);
  if (picked.some((p) => sideOf(p.id) < 0)) throw new HttpError(400, "That team isn't in this match");
  if (picked.some((p) => !p.playerIds.length)) throw new HttpError(400, "Pick at least one player");
  await assertOwned("player", picked.flatMap((p) => p.playerIds), userId);

  const before = squadsOf(match);
  const wanted = [...before];
  for (const p of picked) wanted[sideOf(p.id)] = [...new Set(p.playerIds)];
  const after = wanted.map((ids, side) => editedSquad(ids, side, match));

  const writes: Prisma.PrismaPromise<unknown>[] = [];
  for (const [side, { team }] of match.matchTeams.entries()) {
    writes.push(setSquad(matchId, team.id, after[side]));
    const gone = before[side].filter((id) => !wanted[side].includes(id));
    // Someone swapped by mistake is still in the squad they played for, and goes back to that team.
    const back = before[1 - side].filter((id) => !wanted[1 - side].includes(id));
    const joined = wanted[side].filter((id) => !before[side].includes(id) || back.includes(id));
    const roster = team.teamPlayers.map((tp) => tp.player.id);
    const next = [...new Set([...roster.filter((id) => !gone.includes(id)), ...joined])];
    const chosen = picked.find((p) => p.id === team.id)?.captain;
    const wants = chosen === undefined ? team.captain : chosen;
    const captain = wants && next.includes(wants) ? wants : null;
    if (captain !== team.captain) writes.push(prisma.team.update({ where: { id: team.id }, data: { captain } }));
    if (!joined.length && !gone.length) continue;
    writes.push(...(await rosterChange(team.id, next, matchId)));
  }
  if (!match.allowSharedPlayers && sharedPlayerIds(after.map((s) => ({ playerIds: s }))).length)
    writes.push(shareKnowingly(matchId));
  await prisma.$transaction(writes);
}

/** Every match this player was in: on either squad, or with a ball to their name. */
export async function matchIdsWith(userId: string, playerId: string) {
  const teams = await prisma.teamPlayer.findMany({ where: { playerId }, select: { teamId: true } });
  const [links, balls] = await Promise.all([
    prisma.matchTeam.findMany({
      where: { OR: [{ teamId: { in: teams.map((t) => t.teamId) } }, { playerIds: { has: playerId } }] },
      select: { matchId: true },
    }),
    prisma.ballEvent.findMany({
      where: {
        userId,
        OR: [
          { batsmanId: playerId },
          { bowlerId: playerId },
          { nonStrikerId: playerId },
          { wicket: { is: { playerOutId: playerId } } },
          { wicket: { is: { fielderId: playerId } } },
        ],
      },
      distinct: ["matchId"],
      select: { matchId: true },
    }),
  ]);
  return [...new Set([...links, ...balls].map((r) => r.matchId))];
}

/** A team in a match can't go: the match would have nobody to show for that side. */
export async function assertNeverPlayed(teamId: string) {
  if (await prisma.matchTeam.findFirst({ where: { teamId }, select: { id: true } }))
    throw new HttpError(409, "This team has played matches and can't be deleted.");
}
