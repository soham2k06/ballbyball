import { redirect } from "next/navigation";

import { PrismaClient } from "@prisma/client";
import { type ClassValue, clsx } from "clsx";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";

import { careerBatting, careerBowling, careerFielding } from "@/lib/scoring/career";
import { abbreviateEntity, abbreviateName } from "@/lib/scoring/format";
import { oversStr, round } from "@/lib/scoring/stats";
import type { PlayerPerformance, RecordType } from "@/types";

import getCachedSession from "./auth/session";

// Scoring maths lives in lib/scoring; this file only holds general helpers.

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const getOverStr = oversStr;

function toastError(err: unknown) {
  if (err instanceof Error) toast.error(err.message);
  else toast.error("Something went wrong!");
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
      points: 0,
    };
  });
}

function calcBestPerformance({
  playersPerformance,
}: {
  playersPerformance: PlayerPerformance[];
}) {
  playersPerformance.forEach((player) => {
    let curPlayerPoints = 0;

    // Batting points
    curPlayerPoints += player.runsScored * 1;
    curPlayerPoints += player.fours * 1;
    curPlayerPoints += player.sixes * 2;
    curPlayerPoints += player.thirties * 4;
    curPlayerPoints += player.fifties * 8;
    curPlayerPoints += player.centuries * 16;
    curPlayerPoints += player.isDuck ? -2 : 0;

    // Bowling Points
    curPlayerPoints += player.wicketsTaken * 20;
    if (player.is2) curPlayerPoints += 4;
    if (player.is3) curPlayerPoints += 8;
    curPlayerPoints += player.maidens * 12;

    // Fielding Points
    curPlayerPoints += player.catches * 8;
    curPlayerPoints += player.stumpings * 12;
    curPlayerPoints += player.runOuts * 10;

    let strikeRatePoints = 0;
    if (player.strikeRate > 200) strikeRatePoints += 8;
    else if (player.strikeRate >= 170 && player.strikeRate <= 200)
      strikeRatePoints += 6;
    else if (player.strikeRate >= 150 && player.strikeRate <= 170)
      strikeRatePoints += 4;
    else if (player.strikeRate >= 130 && player.strikeRate <= 150)
      strikeRatePoints += 2;
    else if (player.strikeRate >= 70 && player.strikeRate <= 100)
      strikeRatePoints -= 4;
    else if (player.strikeRate <= 70) strikeRatePoints -= 8;

    let economyPoints = 0;
    if (player.economy <= 4) economyPoints += 8;
    else if (player.economy > 4 && player.economy <= 6) economyPoints += 6;
    else if (player.economy > 6 && player.economy <= 8) economyPoints += 4;
    else if (player.economy > 8 && player.economy <= 10) economyPoints += 2;
    else if (player.economy > 10 && player.economy <= 12) economyPoints -= 4;
    else if (player.economy > 12) economyPoints -= 8;

    curPlayerPoints +=
      strikeRatePoints * (player.ballsFaced / 6) +
      economyPoints * (player.ballsBowled / 6);

    // Winner points
    curPlayerPoints += 25 * player.matchesWon;

    player.points = round(curPlayerPoints, 0);
  });

  return playersPerformance.sort((a, b) => (b.points ?? 0) - (a.points ?? 0));
}

// ** Backend

async function getValidatedUser() {
  const session = await getCachedSession();
  if (!session?.user?.id) throw new Error("User not authenticated");
  return session.user.id;
}

async function createOrUpdateWithUniqueName(
  name: string,
  schema: PrismaClient["player"] | PrismaClient["team"] | PrismaClient["match"],
  entityId?: string,
) {
  const userId = await getValidatedUser();

  if (!userId) throw new Error("User not authenticated");

  let newName = name;
  let counter = 0;
  let entityExists = true;

  if (entityId) {
    while (entityExists) {
      const existingEntity = await (schema as PrismaClient["player"]).findFirst(
        {
          where: {
            AND: [{ id: { not: entityId } }, { userId }, { name: newName }],
          },
        },
      );

      if (existingEntity) {
        counter++;
        newName = `${name} (${counter})`;
      } else {
        entityExists = false;
      }
    }
  } else {
    while (entityExists) {
      const existingEntity = await (schema as PrismaClient["player"]).findFirst(
        {
          where: {
            userId,
            name: newName,
          },
        },
      );

      if (existingEntity) {
        counter++;
        newName = `${name} (${counter})`;
      } else {
        entityExists = false;
      }
    }
  }

  return newName;
}

function handleError(err: unknown) {
  if (err instanceof Error) throw new Error(err.message);
  else throw new Error("Something went wrong!");
}

async function checkSession() {
  const session = await getCachedSession();
  if (!session) redirect("/");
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
    ? `${bestSpell.runs}-${bestSpell.wickets}${bestSpell.balls ? ` (${getOverStr(bestSpell.balls)})` : ""}`
    : "-";
}

export {
  cn,
  round,
  getOverStr,
  abbreviateName,
  abbreviateEntity,
  toastError,
  toPercentage,
  getMVP,
  calcBestPerformance,
  getBowlerBestSpellStr,
  // Backend
  getValidatedUser,
  createOrUpdateWithUniqueName,
  handleError,
  checkSession,
};
