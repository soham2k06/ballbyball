import {
  hasBatted,
  sharedPlayerIds,
  type RecordBall,
} from "@/lib/scoring";
import { fielderOf } from "@/lib/scoring/rules";
import { calcBestPerformance } from "@/lib/utils";
import type { RecordType } from "@/types";

import { matchPerformances } from "@/features/match/stats/performance";

import type { HistoryMatch } from "./format";

/** The player of the match's id, for a finished match (same pick as the match page). */
export function potmOf(m: HistoryMatch): string | null {
  if (!m.hasEnded || !m.result) return null;
  const performances = matchPerformances(m, m.state, m.result);
  return calcBestPerformance({ playersPerformance: performances })[0]?.playerId ?? null;
}

/** Per-player record data across matches, used by the records pages. */
export function buildRecords(matches: HistoryMatch[]): RecordType[] {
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
