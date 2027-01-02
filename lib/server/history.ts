import prisma from "@/lib/db/prisma";
import { HISTORY_VERSION, packBalls, type PackedHistory } from "@/lib/history/format";
import { matchSquads, type Ball } from "@/lib/scoring";

import { ballSelect } from "./match";
import { loadSettings } from "./settings";

/**
 * A profile's whole match history. Every row carries its owner's id, so most of
 * it is read side by side instead of following relations one step at a time.
 */
export async function loadHistory(userId: string): Promise<PackedHistory> {
  const [matches, teams, players, balls, { capPeriod }] = await Promise.all([
    prisma.match.findMany({
      where: { userId },
      // The id settles ties, so "last 5 matches" is always the same five.
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        name: true,
        createdAt: true,
        overs: true,
        hasEnded: true,
        allowSinglePlayer: true,
        allowSharedPlayers: true,
      },
    }),
    prisma.team.findMany({ where: { userId }, select: { id: true, name: true } }),
    prisma.player.findMany({ where: { userId }, select: { id: true, name: true } }),
    prisma.ballEvent.findMany({ where: { userId }, select: { ...ballSelect, matchId: true } }),
    loadSettings(userId),
  ]);
  const [sides, rosters] = await Promise.all([
    prisma.matchTeam.findMany({
      where: { matchId: { in: matches.map((m) => m.id) } },
      // teams[0] bats first, ties broken by creation order.
      orderBy: [{ batFirst: "desc" }, { id: "asc" }],
      select: { matchId: true, teamId: true, playerIds: true },
    }),
    prisma.teamPlayer.findMany({
      where: { teamId: { in: teams.map((t) => t.id) } },
      orderBy: { id: "asc" },
      select: { teamId: true, playerId: true },
    }),
  ]);

  const teamAt = new Map(teams.map((t, i) => [t.id, i]));
  const playerAt = new Map(players.map((p, i) => [p.id, i]));
  const indexOf = (id: string) => playerAt.get(id) ?? -1;
  const rosterOf = new Map<string, number[]>(teams.map((t) => [t.id, []]));
  for (const r of rosters)
    if (playerAt.has(r.playerId)) rosterOf.get(r.teamId)?.push(indexOf(r.playerId));
  const sidesOf = new Map<string, { team: number; saved: string[] }[]>(matches.map((m) => [m.id, []]));
  for (const s of sides)
    if (teamAt.has(s.teamId)) sidesOf.get(s.matchId)?.push({ team: teamAt.get(s.teamId)!, saved: s.playerIds });
  const logOf = new Map<string, Ball[]>(matches.map((m) => [m.id, []]));
  for (const { matchId, ...b } of balls) logOf.get(matchId)?.push(b as Ball);

  return {
    v: HISTORY_VERSION,
    capPeriod,
    players: players.map((p) => [p.id, p.name]),
    teams: teams.map((t) => ({ id: t.id, name: t.name, players: rosterOf.get(t.id)! })),
    matches: matches.flatMap((m) => {
      const [first, second, ...more] = sidesOf.get(m.id)!;
      if (second === undefined || more.length) return [];
      const log = logOf.get(m.id)!.sort((a, b) => a.seq - b.seq);
      const rosters = [first, second].map((s) => rosterOf.get(teams[s.team].id)!);
      const squads = matchSquads({
        sides: [first, second].map((s, i) => ({ saved: s.saved, roster: rosters[i].map((p) => players[p].id) })),
        balls: log,
        hasEnded: m.hasEnded,
        allowSharedPlayers: m.allowSharedPlayers,
      }).map((ids) => ids.map(indexOf).filter((p) => p >= 0)) as [number[], number[]];
      return [
        {
          id: m.id,
          name: m.name,
          at: m.createdAt.getTime(),
          overs: m.overs,
          ended: m.hasEnded,
          single: m.allowSinglePlayer,
          teams: [first.team, second.team] as [number, number],
          // Most matches were played by the teams as they are now.
          ...(JSON.stringify(squads) !== JSON.stringify(rosters) && { squads }),
          balls: packBalls(log, indexOf),
        },
      ];
    }),
  };
}
