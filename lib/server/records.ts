import { Prisma } from "@prisma/client";

import prisma from "@/lib/db/prisma";
import {
  hasBatted,
  matchBalls,
  replay,
  resultOf,
  sharedPlayerIds,
  type Ball,
  type MatchSetup,
  type RecordBall,
} from "@/lib/scoring";
import { fielderOf } from "@/lib/scoring/rules";
import { calcBestPerformance } from "@/lib/utils";
import type { RecordType } from "@/types";

import { matchPerformances } from "@/features/match/stats/performance";

import { ballSelect } from "./match";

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
    .map((m) => {
      const teams = m.matchTeams.map(({ team }) => ({
        id: team.id,
        name: team.name,
        players: team.teamPlayers.map((tp) => tp.player),
      }));
      const setup: MatchSetup = {
        overs: m.overs,
        allowSinglePlayer: m.allowSinglePlayer,
        teams: [
          {
            id: teams[0].id,
            name: teams[0].name,
            playerIds: teams[0].players.map((p) => p.id),
          },
          {
            id: teams[1].id,
            name: teams[1].name,
            playerIds: teams[1].players.map((p) => p.id),
          },
        ],
      };
      const log = m.ballEvents as Ball[];
      const state = replay(setup, log);
      return {
        id: m.id,
        name: m.name,
        createdAt: m.createdAt,
        hasEnded: m.hasEnded,
        setup,
        teams,
        /** Balls that count in player stats: the match's innings, without super overs. */
        balls: matchBalls(log),
        state,
        result: resultOf(state, m.hasEnded),
      };
    });
}

export type LoadedMatchWithBalls = Awaited<
  ReturnType<typeof loadMatchesWithBalls>
>[number];

/** The player of the match's id, for a finished match (same pick as the match summary). */
export function potmOf(m: LoadedMatchWithBalls): string | null {
  if (!m.hasEnded || !m.result) return null;
  const performances = matchPerformances(m, m.state, m.result);
  return calcBestPerformance({ playersPerformance: performances })[0]?.playerId ?? null;
}

/** Per-player record data across matches, used by the records pages. */
export function buildRecords(matches: LoadedMatchWithBalls[]): RecordType[] {
  const players = new Map<string, RecordType>();
  const get = (id: string, name: string) => {
    if (!players.has(id))
      players.set(id, {
        id,
        name,
        matchesPlayed: 0,
        inningsPlayed: 0,
        matchesWon: 0,
        potm: 0,
        batBalls: [],
        bowlBalls: [],
        fieldBalls: [],
      });
    return players.get(id)!;
  };

  for (const m of matches) {
    const names = new Map(
      m.teams.flatMap((t) => t.players.map((p) => [p.id, p.name] as const)),
    );
    const involved = new Set<string>();
    const potmId = potmOf(m);

    for (const b of m.balls) {
      const rb: RecordBall = {
        matchId: m.id,
        seq: b.seq,
        innings: b.innings,
        batsmanId: b.batsmanId,
        bowlerId: b.bowlerId,
        runs: b.runs,
        extra: b.extra ?? null,
        wicket: b.wicket ?? null,
      };
      const out = b.wicket?.playerOutId;
      const fielder = fielderOf(b);
      for (const [pid, list] of [
        [b.batsmanId, "batBalls"],
        [out && out !== b.batsmanId ? out : null, "batBalls"],
        [b.bowlerId, "bowlBalls"],
        [fielder, "fieldBalls"],
      ] as const) {
        if (!pid) continue;
        const name = names.get(pid);
        if (!name) continue; // player no longer in either roster
        get(pid, name)[list].push(rb);
        involved.add(pid);
      }
    }

    // Matches played / won count everyone in the rosters, like before. A player
    // on both teams makes one appearance per side (batting in that side's
    // innings), so they play 2 and win 1; player of the match is still one award.
    const shared = new Set(sharedPlayerIds(m.setup.teams));
    m.teams.forEach((team, i) => {
      const sideBalls = m.balls.filter((b) => b.innings === i);
      for (const p of team.players) {
        const r = get(p.id, p.name);
        r.matchesPlayed++;
        if (hasBatted(p.id, shared.has(p.id) ? sideBalls : m.balls)) r.inningsPlayed++;
        if (m.hasEnded && m.result?.winner === i) r.matchesWon++;
        if (p.id === potmId && (!shared.has(p.id) || i === 0)) r.potm++;
      }
    });
  }

  // Players who never featured in any ball are not part of the records.
  return Array.from(players.values()).filter(
    (p) => p.batBalls.length || p.bowlBalls.length || p.fieldBalls.length,
  );
}
