import { getOverStr, round } from "@/lib/utils";
import type { PlayerMatches, PlayerStats } from "@/types";

/** A player who played for both sides counts one appearance per side; show the real match count too. */
export const playedStr = (d: PlayerStats) =>
  d.distinctMatches < d.matchesPlayed
    ? `${d.matchesPlayed} (${d.distinctMatches})`
    : d.matchesPlayed;

export const playedLine = (d: PlayerStats) =>
  d.distinctMatches < d.matchesPlayed
    ? `${d.matchesPlayed} appearances (${d.distinctMatches} match${d.distinctMatches === 1 ? "" : "es"})`
    : `${d.matchesPlayed} match${d.matchesPlayed === 1 ? "" : "es"} played`;

/** Runs per dismissal; "-" until they've scored and been out. */
export const batAverage = ({ batting: b }: PlayerStats) =>
  b.runs && b.wickets ? round(b.runs / b.wickets) : "-";

export const batStrikeRate = ({ batting: b }: PlayerStats) =>
  b.balls ? round((b.runs / b.balls) * 100) : "-";

export const economy = ({ bowling: b }: PlayerStats) =>
  b.economy ? round(b.economy) : "-";

/** A best of nought is still a best: only "-" if they've never faced a ball. */
export const bestScore = ({ batting: b }: PlayerStats) =>
  b.balls ? `${b.highestScore.runs}${b.highestScore.isNotout ? "*" : ""}` : "-";

export const bestFigures = ({ bowling: { bestSpell: b } }: PlayerStats) =>
  b.balls ? `${b.runs}/${b.wickets}` : "-";

/** What the best score or figures came off: "(14)" balls, "(1.2)" overs. */
export const bestScoreBalls = ({
  batting: { highestScore: h },
}: PlayerStats) => (h?.balls ? `(${h.balls})` : "");

export const bestFiguresOvers = ({ bowling: { bestSpell: b } }: PlayerStats) =>
  b.balls ? `(${getOverStr(b.balls)})` : "";

/** Ties and unfinished matches have no winner, so they don't count either way. */
export function winRate(matches: PlayerMatches[]) {
  const decided = matches.filter((m) => m.hasPlayerWon !== undefined);
  const won = decided.filter((m) => m.hasPlayerWon).length;
  return {
    won,
    decided: decided.length,
    percent: decided.length ? round((won / decided.length) * 100, 0) : null,
  };
}

export const oversBowled = ({ bowling: b }: PlayerStats) => getOverStr(b.balls);

export const didBat = (m: PlayerMatches) =>
  m.batScore.totalBalls > 0 || m.batScore.wickets > 0;

export const didBowl = (m: PlayerMatches) =>
  m.bowlScore.totalBalls > 0 || m.bowlScore.runs > 0;
