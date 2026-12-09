import {
  battingLine,
  bowlerRuns,
  bowlingLine,
  fielderOf,
  isBowlerWicket,
  isLegal,
  isRetirement,
  isTeamWicket,
  splitOvers,
  teamRuns,
  type Ball,
} from "@/lib/scoring";

export interface OverSummary {
  /** 1-based over number. */
  number: number;
  balls: {
    ball: Ball;
    /** e.g. "3.4" — the legal ball count at this delivery. */
    overStr: string;
    batsman: string;
    bowler: string;
    fielder: string | null;
  }[];
  /** Runs / wickets in this over. */
  overScore: { runs: number; wickets: number };
  /** Team score at the end of the over. */
  teamScore: { runs: number; wickets: number; legalBalls: number };
  /** Batsmen still in at the end of the over, with their score so far. */
  batsmen: { id: string; name: string; runs: number; balls: number }[];
  /** The over's bowler, with their figures so far. */
  bowler: { id: string; name: string; runs: number; balls: number; wickets: number }[];
  /** Current stand at the end of the over (since the last wicket or retirement). */
  partnership: { runs: number; balls: number };
  /** Six legal balls, nothing conceded by the bowler. */
  maiden: boolean;
  /** A maiden in which the bowler also took a wicket. */
  wicketMaiden: boolean;
}

/** Team score right after the `legalBalls`-th legal delivery, or null if the innings never got there. */
export function scoreAtLegalBall(inningsBalls: Ball[], legalBalls: number) {
  let legal = 0;
  let runs = 0;
  let wickets = 0;
  for (const b of inningsBalls) {
    if (isLegal(b)) {
      if (legal === legalBalls) break;
      legal++;
    }
    runs += teamRuns(b);
    if (isTeamWicket(b)) wickets++;
  }
  return legal === legalBalls ? { runs, wickets } : null;
}

/** Over-by-over breakdown of one innings. */
export function overSummaries(inningsBalls: Ball[], nameOf: (id: string) => string): OverSummary[] {
  const overs = splitOvers(inningsBalls);
  const result: OverSummary[] = [];
  let done = 0;
  let legal = 0;
  let runs = 0;
  let wickets = 0;
  let standRuns = 0;
  let standBalls = 0;

  overs.forEach((over, i) => {
    const balls: OverSummary["balls"] = [];
    let inOver = 0;
    for (const b of over) {
      if (isLegal(b)) {
        legal++;
        inOver++;
      }
      runs += teamRuns(b);
      if (isTeamWicket(b)) wickets++;
      standRuns += teamRuns(b);
      if (isLegal(b)) standBalls++;
      if (b.wicket) {
        standRuns = 0;
        standBalls = 0;
      }
      const fielder = fielderOf(b);
      balls.push({
        ball: b,
        // Extras before the first legal ball of over 3 read 2.0, not 1.6.
        overStr: `${i}.${inOver}`,
        batsman: nameOf(b.batsmanId),
        bowler: nameOf(b.bowlerId),
        fielder: fielder ? nameOf(fielder) : null,
      });
    }
    done += over.length;
    const soFar = inningsBalls.slice(0, done);

    const atCrease: string[] = [];
    for (const b of over)
      for (const id of [b.batsmanId, b.nonStrikerId])
        if (id && !atCrease.includes(id)) atCrease.push(id);
    const batsmen = atCrease
      .map((id) => ({ id, line: battingLine(soFar, id) }))
      .filter(({ id, line }) => {
        if (line.isOut) return false;
        // Left the crease retired during or before the end of this over (and not back yet).
        const last = [...soFar].reverse().find((b) => b.batsmanId === id || b.nonStrikerId === id || b.wicket?.playerOutId === id);
        return !(last && isRetirement(last) && last.wicket!.playerOutId === id);
      })
      .map(({ id, line }) => ({ id, name: nameOf(id), runs: line.runs, balls: line.balls }));

    const bowlerId = over.find((b) => !isRetirement(b))?.bowlerId;
    const bowler = bowlerId
      ? (() => {
          const line = bowlingLine(soFar, bowlerId);
          return [{ id: bowlerId, name: nameOf(bowlerId), runs: line.runs, balls: line.balls, wickets: line.wickets }];
        })()
      : [];

    const maiden =
      over.filter(isLegal).length === 6 && over.reduce((a, b) => a + bowlerRuns(b), 0) === 0;

    result.push({
      number: i + 1,
      balls,
      overScore: {
        runs: over.reduce((a, b) => a + teamRuns(b), 0),
        wickets: over.filter(isTeamWicket).length,
      },
      teamScore: { runs, wickets, legalBalls: legal },
      batsmen,
      bowler,
      partnership: { runs: standRuns, balls: standBalls },
      maiden,
      wicketMaiden: maiden && over.some(isBowlerWicket),
    });
  });
  return result;
}
