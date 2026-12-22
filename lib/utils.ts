import { type ClassValue, clsx } from "clsx";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";

import { careerBatting, careerBowling, careerFielding } from "@/lib/scoring/career";
import { abbreviateEntity, abbreviateName } from "@/lib/scoring/format";
import { oversStr, round } from "@/lib/scoring/stats";
import type { PlayerPerformance, RecordType } from "@/types";

// Scoring maths lives in lib/scoring; this file only holds general helpers.

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const getOverStr = oversStr;

function toastError(err: unknown) {
  if (err instanceof Error) toast.error(err.message);
  else toast.error("Something went wrong!");
}

/**
 * Tells the user when the server saved a different name than they typed,
 * because the one they asked for was taken (see createOrUpdateWithUniqueName).
 */
function toastIfRenamed(asked: string, saved: string | undefined) {
  if (saved && saved !== asked.trim()) toast.info(`"${asked.trim()}" is taken, saved as "${saved}"`);
}

function toPercentage(value1: number, value2: number): [number, number] {
  const total = value1 + value2;
  if (!total) return [50, 50];
  const percentage1 = Math.round((value1 / total) * 100);
  return [percentage1, 100 - percentage1];
}

/** Aggregate per-player performance for the MVP table. */
function getMVP(records: RecordType[]): PlayerPerformance[] {
  return records.map((player) => {
    const bat = careerBatting(player.id, player.batBalls);
    const bowl = careerBowling(player.id, player.bowlBalls);
    const field = careerFielding(player.id, player.fieldBalls);
    return {
      name: player.name,
      playerId: player.id,
      runsScored: bat.runs,
      ballsFaced: bat.balls,
      strikeRate: bat.strikeRate,
      fours: bat.fours,
      sixes: bat.sixes,
      thirties: bat.thirties,
      fifties: bat.fifties,
      centuries: bat.centuries,
      is2: false,
      is3: false,
      isDuck: false,
      wicketsTaken: bowl.wickets,
      ballsBowled: bowl.balls,
      runConceded: bowl.runs,
      economy: bowl.economy,
      maidens: bowl.maidens,
      catches: field.catches,
      runOuts: field.runOuts,
      stumpings: field.stumpings,
      team: "",
      matchesPlayed: player.matchesPlayed,
      inningsPlayed: player.inningsPlayed,
      matchesWon: player.matchesWon,
      potm: player.potm,
      points: 0,
    };
  });
}

/** Flat MVP points per event. Shown as-is by the points guide, so keep the two in step. */
const MVP_POINTS = {
  run: 1,
  four: 1,
  six: 2,
  thirty: 4,
  fifty: 8,
  century: 16,
  duck: -2,
  wicket: 20,
  twoWickets: 4,
  threeWickets: 8,
  maiden: 12,
  catch: 8,
  stumping: 12,
  runOut: 10,
  win: 25,
  potm: 30,
} as const;

/** Strike-rate bands, first match wins. Points are per 6 balls faced. */
const STRIKE_RATE_BANDS: {
  label: string;
  points: number;
  test: (sr: number) => boolean;
}[] = [
  { label: "Over 200", points: 8, test: (sr) => sr > 200 },
  { label: "170 to 200", points: 6, test: (sr) => sr >= 170 },
  { label: "150 to 170", points: 4, test: (sr) => sr >= 150 },
  { label: "130 to 150", points: 2, test: (sr) => sr >= 130 },
  { label: "100 to 130", points: 0, test: (sr) => sr > 100 },
  { label: "70 to 100", points: -4, test: (sr) => sr >= 70 },
  { label: "Under 70", points: -8, test: () => true },
];

/** Economy bands, first match wins. Points are per over bowled. */
const ECONOMY_BANDS: {
  label: string;
  points: number;
  test: (econ: number) => boolean;
}[] = [
  { label: "4 or less", points: 8, test: (e) => e <= 4 },
  { label: "4 to 6", points: 6, test: (e) => e <= 6 },
  { label: "6 to 8", points: 4, test: (e) => e <= 8 },
  { label: "8 to 10", points: 2, test: (e) => e <= 10 },
  { label: "10 to 12", points: -4, test: (e) => e <= 12 },
  { label: "Over 12", points: -8, test: () => true },
];

const bandPoints = (bands: { points: number; test: (v: number) => boolean }[], v: number) =>
  bands.find((b) => b.test(v))?.points ?? 0;

/** Scores each player's MVP points (mutating `points`) and returns them best first. */
function calcBestPerformance({ playersPerformance }: { playersPerformance: PlayerPerformance[] }) {
  const P = MVP_POINTS;
  playersPerformance.forEach((player) => {
    let curPlayerPoints = 0;

    // Batting points
    curPlayerPoints += player.runsScored * P.run;
    curPlayerPoints += player.fours * P.four;
    curPlayerPoints += player.sixes * P.six;
    curPlayerPoints += player.thirties * P.thirty;
    curPlayerPoints += player.fifties * P.fifty;
    curPlayerPoints += player.centuries * P.century;
    curPlayerPoints += player.isDuck ? P.duck : 0;

    // Bowling Points
    curPlayerPoints += player.wicketsTaken * P.wicket;
    if (player.is2) curPlayerPoints += P.twoWickets;
    if (player.is3) curPlayerPoints += P.threeWickets;
    curPlayerPoints += player.maidens * P.maiden;

    // Fielding Points
    curPlayerPoints += player.catches * P.catch;
    curPlayerPoints += player.stumpings * P.stumping;
    curPlayerPoints += player.runOuts * P.runOut;

    curPlayerPoints +=
      bandPoints(STRIKE_RATE_BANDS, player.strikeRate) * (player.ballsFaced / 6) +
      bandPoints(ECONOMY_BANDS, player.economy) * (player.ballsBowled / 6);

    // Winner points
    curPlayerPoints += P.win * player.matchesWon;

    // Player of the match awards (career totals only)
    curPlayerPoints += P.potm * (player.potm ?? 0);

    player.points = round(curPlayerPoints, 0);
  });

  return playersPerformance.sort((a, b) => (b.points ?? 0) - (a.points ?? 0));
}

function getBowlerBestSpellStr(
  bestSpell:
    | {
        wickets: number;
        runs: number;
        balls?: number;
      }
    | undefined,
) {
  return bestSpell
    ? `${bestSpell.runs}/${bestSpell.wickets}${bestSpell.balls ? ` (${getOverStr(bestSpell.balls)})` : ""}`
    : "-";
}

export {
  cn,
  round,
  getOverStr,
  abbreviateName,
  abbreviateEntity,
  toastError,
  toastIfRenamed,
  toPercentage,
  getMVP,
  calcBestPerformance,
  MVP_POINTS,
  STRIKE_RATE_BANDS,
  ECONOMY_BANDS,
  getBowlerBestSpellStr,
};
