// The milestones of a whole match, for its summary. Unlike the live toasts, which
// announce the ball that crossed a mark, these use everyone's final numbers.

import { MIN_PERSONAL, MIN_RECORD, type AllTimeBests } from "./all-time";
import { groupBy, type RecordBall } from "./career";
import type { InningsState } from "./engine";
import { battingOrder } from "./format";
import { PARTNERSHIP_MILESTONES } from "./milestones";
import { isFacedByBatsman, isRetirement, isSix } from "./rules";
import {
  battingLine,
  bowlingLine,
  hatTricks,
  oversStr,
  partnerships,
} from "./stats";

export interface MatchMilestone {
  id: string;
  kind: "batting" | "bowling" | "partnership";
  /** The player, or both batters of a stand. */
  playerIds: string[];
  /** e.g. "52* (20)", "12/3 (2)". */
  value: string;
  /** What made it worth a mention, biggest first. */
  labels: string[];
  priority: number;
}

type Figures = { wickets: number; runs: number };
const better = (a: Figures, b: Figures | null | undefined) =>
  !b || a.wickets > b.wickets || (a.wickets === b.wickets && a.runs < b.runs);

/**
 * Records from before a match, so an old match is judged by what stood at the time.
 * Match ids are Mongo ObjectIds, which sort by when they were created.
 */
export function recordsBefore<
  R extends { batBalls: RecordBall[]; bowlBalls: RecordBall[] },
>(records: R[], matchId: string): R[] {
  const earlier = (b: RecordBall) => b.matchId < matchId;
  return records.map((r) => ({
    ...r,
    batBalls: r.batBalls.filter(earlier),
    bowlBalls: r.bowlBalls.filter(earlier),
  }));
}

/** Most sixes in a row off balls the batter faced. */
function sixStreak(balls: InningsState["balls"], id: string) {
  let best = 0;
  let run = 0;
  for (const b of balls) {
    if (b.batsmanId !== id || !isFacedByBatsman(b)) continue;
    run = isSix(b) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** Collects labels with their weight; the heaviest one ranks the milestone. */
function labeller() {
  const found: { text: string; weight: number }[] = [];
  return {
    add: (when: boolean, text: string, weight: number) =>
      void (when && found.push({ text, weight })),
    done: () => {
      found.sort((a, b) => b.weight - a.weight);
      return {
        labels: found.map((f) => f.text),
        priority: found[0]?.weight ?? 0,
      };
    },
  };
}

/**
 * Milestones reached in a match, biggest first: one entry per player's innings or
 * spell, however many marks it passed. `bests` (from before the match) adds
 * personal bests and records; leave it out while it loads. `period` says which matches the records
 * cover ("of the month").
 */
export function matchMilestones(
  innings: readonly InningsState[],
  bests: AllTimeBests | null,
  period = "ever",
): MatchMilestone[] {
  // Bigger innings first, which settles ties in the final order.
  const batting = innings
    .flatMap((inn) =>
      battingOrder(inn.balls).map((id) => ({
        inn,
        id,
        line: battingLine(inn.balls, id),
      })),
    )
    .sort((a, b) => b.line.runs - a.line.runs);
  const bowling = innings.flatMap((inn) =>
    [
      ...groupBy(
        inn.balls.filter((b) => !isRetirement(b)),
        (b) => b.bowlerId,
      ).keys(),
    ].map((id) => ({
      inn,
      id,
      line: bowlingLine(inn.balls, id),
    })),
  );
  // Two players can pass the old record in one match; only the better one holds it.
  const topScore = Math.max(0, ...batting.map((b) => b.line.runs));
  const topFigures = bowling.reduce<Figures | null>(
    (top, b) => (better(b.line, top) ? b.line : top),
    null,
  );

  const out: MatchMilestone[] = [];

  for (const { inn, id, line } of batting) {
    const l = labeller();
    const record = bests?.highestScore;
    const isRecord =
      !!record &&
      record.runs >= MIN_RECORD.score &&
      line.runs > record.runs &&
      line.runs === topScore;
    const personal = bests?.playerScore.get(id);
    l.add(isRecord, `Highest score ${period} (was ${record?.runs})`, 100);
    l.add(line.runs >= 100, "Century", 95);
    l.add(line.runs >= 50 && line.runs < 100, "Fifty", 80);
    l.add(line.runs >= 30 && line.runs < 50, "30+ score", 40);
    l.add(
      !isRecord &&
        personal !== undefined &&
        personal >= MIN_PERSONAL.score &&
        line.runs > personal,
      `Personal best (was ${personal})`,
      70,
    );
    const streak = sixStreak(inn.balls, id);
    l.add(streak >= 3, `${streak} sixes in a row`, 75);
    const { labels, priority } = l.done();
    if (labels.length)
      out.push({
        id: `bat-${inn.index}-${id}`,
        kind: "batting",
        playerIds: [id],
        value: `${line.runs}${line.isOut ? "" : "*"} (${line.balls})`,
        labels,
        priority,
      });
  }

  for (const { inn, id, line } of bowling) {
    const l = labeller();
    const record = bests?.bestFigures;
    const isRecord =
      !!record &&
      record.wickets >= MIN_RECORD.wickets &&
      better(line, record) &&
      !better(topFigures!, line);
    const personal = bests?.playerFigures.get(id);
    l.add(
      hatTricks(inn.balls.filter((b) => b.bowlerId === id)) > 0,
      "Hat-trick",
      98,
    );
    l.add(
      isRecord,
      `Best figures ${period} (was ${record?.runs}/${record?.wickets})`,
      97,
    );
    l.add(
      line.wickets >= 3,
      `${line.wickets}-wicket haul`,
      line.wickets >= 5 ? 90 : 78,
    );
    l.add(
      !isRecord &&
        !!personal &&
        line.wickets >= MIN_PERSONAL.wickets &&
        better(line, personal),
      `Personal best (was ${personal?.runs}/${personal?.wickets})`,
      70,
    );
    const { labels, priority } = l.done();
    if (labels.length)
      out.push({
        id: `bowl-${inn.index}-${id}`,
        kind: "bowling",
        playerIds: [id],
        value: `${line.runs}/${line.wickets} (${oversStr(line.balls)})`,
        labels,
        priority,
      });
  }

  for (const inn of innings)
    partnerships(inn.balls).forEach((p, i) => {
      const mark = [...PARTNERSHIP_MILESTONES]
        .reverse()
        .find((m) => p.runs >= m);
      if (mark && p.batters.length === 2)
        out.push({
          id: `stand-${inn.index}-${i}`,
          kind: "partnership",
          playerIds: p.batters.map((b) => b.id),
          value: `${p.runs}${p.unbroken ? "*" : ""} (${p.balls})`,
          labels: [`${mark}+ partnership`],
          priority: mark >= 100 ? 76 : 60,
        });
    });

  return out.sort((a, b) => b.priority - a.priority);
}
