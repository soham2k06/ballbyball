// The parts of a player's game that need whole matches, not just their own
// balls: who they bat well with, when in an innings they do best, and how they
// go batting first against chasing.

import { careerBatting, careerBowling, type RecordBall } from "./career";
import { matchPhases, type Phase } from "./match-stats";
import { partnerships, round, splitOvers } from "./stats";
import type { Ball, MatchSetup } from "./types";

export interface InsightMatch {
  id: string;
  /** teams[0] bats first. */
  setup: Pick<MatchSetup, "overs" | "teams">;
  /** The match's own innings, without super overs. */
  balls: Ball[];
  /** Null while unfinished, or for a tie. */
  winner: 0 | 1 | null;
}

export interface SplitLine {
  batting: {
    innings: number;
    runs: number;
    balls: number;
    outs: number;
    /** Null while never out. */
    average: number | null;
    strikeRate: number;
  };
  bowling: { runs: number; balls: number; wickets: number; economy: number };
}

export interface Partner {
  id: string;
  /** Times they've batted together. */
  stands: number;
  /** Everything added while both were in, extras included. */
  runs: number;
  balls: number;
  best: { runs: number; unbroken: boolean };
}

export interface PlayerInsights {
  /** Best first: most runs added together. */
  partners: Partner[];
  phases: ({ name: Phase["name"] } & SplitLine)[];
  /** Batting first, then chasing. */
  situations: ({ decided: number; won: number } & SplitLine)[];
}

function splitLine(
  id: string,
  batBalls: RecordBall[],
  bowlBalls: RecordBall[],
): SplitLine {
  const bat = careerBatting(
    id,
    batBalls.filter((b) => b.batsmanId === id || b.wicket?.playerOutId === id),
  );
  const bowl = careerBowling(
    id,
    bowlBalls.filter((b) => b.bowlerId === id),
  );
  return {
    batting: {
      innings: bat.innings,
      runs: bat.runs,
      balls: bat.balls,
      outs: bat.outs,
      average: bat.outs ? round(bat.runs / bat.outs) : null,
      strikeRate: round(bat.strikeRate),
    },
    bowling: {
      runs: bowl.runs,
      balls: bowl.balls,
      wickets: bowl.wickets,
      economy: bowl.economy,
    },
  };
}

export function playerInsights(
  id: string,
  matches: InsightMatch[],
): PlayerInsights {
  const partners = new Map<string, Partner>();
  const phases = new Map<
    Phase["name"],
    { bat: RecordBall[]; bowl: RecordBall[] }
  >(
    (["Opening", "Middle", "Final"] as const).map((n) => [
      n,
      { bat: [], bowl: [] },
    ]),
  );
  const situations = ([0, 1] as const).map(() => ({
    decided: 0,
    won: 0,
    bat: [] as RecordBall[],
    bowl: [] as RecordBall[],
  }));

  for (const m of matches) {
    const spans = matchPhases(m.setup.overs);
    const innings = ([0, 1] as const).map((i) =>
      m.balls
        .filter((b) => b.innings === i)
        .map((b) => ({ ...b, matchId: m.id })),
    );
    for (const side of [0, 1] as const) {
      // Someone on both teams has a turn for each side.
      if (!m.setup.teams[side].playerIds.includes(id)) continue;
      const batting = innings[side];
      const bowling = innings[1 - side];

      const s = situations[side];
      s.bat.push(...batting);
      s.bowl.push(...bowling);
      if (m.winner !== null) {
        s.decided++;
        if (m.winner === side) s.won++;
      }

      for (const [key, balls] of [
        ["bat", batting],
        ["bowl", bowling],
      ] as const) {
        const overs = splitOvers(balls);
        // Some old matches ran past their set overs; those count as the end.
        for (const p of spans)
          phases
            .get(p.name)!
            [key].push(
              ...overs
                .slice(p.from - 1, p.name === "Final" ? undefined : p.to)
                .flat(),
            );
      }

      for (const stand of partnerships(batting)) {
        const other = stand.batters.find((b) => b.id !== id);
        // Old balls don't say who was at the other end.
        if (!other || !stand.batters.some((b) => b.id === id)) continue;
        const p = partners.get(other.id) ?? {
          id: other.id,
          stands: 0,
          runs: 0,
          balls: 0,
          best: { runs: -1, unbroken: false },
        };
        p.stands++;
        p.runs += stand.runs;
        p.balls += stand.balls;
        if (stand.runs > p.best.runs)
          p.best = { runs: stand.runs, unbroken: stand.unbroken };
        partners.set(other.id, p);
      }
    }
  }

  return {
    partners: [...partners.values()].sort(
      (a, b) => b.runs - a.runs || a.balls - b.balls,
    ),
    phases: [...phases].map(([name, { bat, bowl }]) => ({
      name,
      ...splitLine(id, bat, bowl),
    })),
    situations: situations.map(({ decided, won, bat, bowl }) => ({
      decided,
      won,
      ...splitLine(id, bat, bowl),
    })),
  };
}
