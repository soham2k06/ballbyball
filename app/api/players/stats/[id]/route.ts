import { NextRequest, NextResponse } from "next/server";

import prisma from "@/lib/db/prisma";
import { careerBatting, careerBowling, careerFielding, type RecordBall } from "@/lib/scoring";
import { errorResponse, HttpError } from "@/lib/server/http";
import { ballSelect } from "@/lib/server/match";
import { getValidatedUser } from "@/lib/utils";
import type { PlayerStats } from "@/types";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = req.nextUrl.searchParams.get("user");
    const userId = user ?? (await getValidatedUser());
    const { id } = await params;

    const player = await prisma.player.findFirst({ where: { id, userId }, select: { id: true } });
    if (!player) throw new HttpError(404, "No data found");

    const select = { ...ballSelect, matchId: true };
    const [batBalls, bowlBalls, fieldBalls, matchesPlayed] = await Promise.all([
      prisma.ballEvent.findMany({
        where: { userId, OR: [{ batsmanId: id }, { wicket: { is: { playerOutId: id } } }] },
        select,
      }),
      prisma.ballEvent.findMany({ where: { userId, bowlerId: id }, select }),
      prisma.ballEvent.findMany({
        where: {
          userId,
          OR: [
            { wicket: { is: { fielderId: id } } },
            { bowlerId: id, wicket: { is: { kind: "CAUGHT_AND_BOWLED" } } },
          ],
        },
        select,
      }),
      prisma.match.count({
        where: { matchTeams: { some: { team: { teamPlayers: { some: { playerId: id } } } } } },
      }),
    ]);

    const bat = careerBatting(id, batBalls as RecordBall[]);
    const bowl = careerBowling(id, bowlBalls as RecordBall[]);
    const field = careerFielding(id, fieldBalls as RecordBall[]);

    const stats: PlayerStats = {
      matchesPlayed,
      batting: {
        runs: bat.runs,
        balls: bat.balls,
        wickets: bat.outs,
        ducks: bat.ducks,
        twenties: bat.twenties,
        thirties: bat.thirties,
        fifties: bat.fifties,
        centuries: bat.centuries,
        highestScore: bat.highest,
        boundaryRate: bat.boundaryRate,
        dotsPlayed: bat.dots,
        singles: bat.singles,
        fours: bat.fours,
        sixes: bat.sixes,
      },
      bowling: {
        runs: bowl.runs,
        balls: bowl.balls,
        wickets: bowl.wickets,
        maidens: bowl.maidens,
        dotBalls: bowl.dots,
        bestSpell: bowl.bestSpell ?? { wickets: 0, runs: 0, balls: 0 },
        extras: bowl.extras,
        economy: bowl.economy,
        fiveHauls: bowl.fiveHauls,
        threeHauls: bowl.threeHauls,
        hattricks: bowl.hatTricks,
      },
      fielding: field,
    };
    return NextResponse.json(stats);
  } catch (err) {
    return errorResponse(err);
  }
}
