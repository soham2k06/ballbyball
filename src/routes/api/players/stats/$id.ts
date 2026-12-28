import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import {
  careerBatting,
  careerBowling,
  careerDismissals,
  careerFielding,
  playerRivals,
  type RecordBall,
} from "@/lib/scoring";
import { errorResponse, HttpError } from "@/lib/server/http";
import { ballSelect, matchInningsOnly } from "@/lib/server/match";
import { loadMatchesWithBalls, potmOf } from "@/lib/server/records";
import type { PlayerStats } from "@/types";
import { getOwnerId } from "@/lib/server/user-ref";

export const Route = createFileRoute("/api/players/stats/$id")({
  server: {
    handlers: {
      GET: async ({ request: req, params }) => {
        try {
          const userId = await getOwnerId(req);
          const { id } = params;

          const player = await prisma.player.findFirst({
            where: { id, userId },
            select: { name: true },
          });
          if (!player) throw new HttpError(404, "No data found");

          const select = { ...ballSelect, matchId: true };
          const [batBalls, bowlBalls, fieldBalls, rosterMatches, sharedMatches, endedMatches] =
            await Promise.all([
              prisma.ballEvent.findMany({
                where: {
                  userId,
                  ...matchInningsOnly,
                  OR: [
                    { batsmanId: id },
                    { wicket: { is: { playerOutId: id } } },
                  ],
                },
                select,
              }),
              prisma.ballEvent.findMany({
                where: { userId, bowlerId: id, ...matchInningsOnly },
                select,
              }),
              prisma.ballEvent.findMany({
                where: {
                  userId,
                  ...matchInningsOnly,
                  OR: [
                    { wicket: { is: { fielderId: id } } },
                    {
                      bowlerId: id,
                      wicket: { is: { kind: "CAUGHT_AND_BOWLED" } },
                    },
                  ],
                },
                select,
              }),
              prisma.match.count({
                where: {
                  matchTeams: {
                    some: { team: { teamPlayers: { some: { playerId: id } } } },
                  },
                },
              }),
              // On both rosters: one appearance per side.
              prisma.match.count({
                where: {
                  matchTeams: {
                    some: {},
                    every: { team: { teamPlayers: { some: { playerId: id } } } },
                  },
                },
              }),
              loadMatchesWithBalls({
                hasEnded: true,
                matchTeams: {
                  some: { team: { teamPlayers: { some: { playerId: id } } } },
                },
              }),
            ]);
          const potm = endedMatches.filter((m) => potmOf(m) === id).length;
          const matchesPlayed = rosterMatches + sharedMatches;
          // A player on both sides wins with one of them (and loses with the other).
          const matchesWon = endedMatches.filter((m) => {
            const w = m.result?.winner;
            return (w === 0 || w === 1) && m.setup.teams[w].playerIds.includes(id);
          }).length;

          const bat = careerBatting(id, batBalls as RecordBall[]);
          const bowl = careerBowling(id, bowlBalls as RecordBall[]);
          const field = careerFielding(id, fieldBalls as RecordBall[]);

          const rivals = playerRivals(id, batBalls, bowlBalls);
          const rivalIds = [
            rivals.nemesis,
            rivals.favouriteBowler,
            rivals.bunny,
            rivals.toughestBatter,
          ]
            .filter((r) => !!r)
            .map((r) => r!.id);
          const names = new Map(
            (
              await prisma.player.findMany({
                where: { id: { in: rivalIds }, userId },
                select: { id: true, name: true },
              })
            ).map((p) => [p.id, p.name]),
          );
          const named = <T extends { id: string }>(r: T | null) =>
            r && { ...r, name: names.get(r.id) ?? "Unknown" };

          const stats: PlayerStats = {
            name: player.name,
            matchesPlayed,
            distinctMatches: rosterMatches,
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
            dismissals: careerDismissals(id, batBalls as RecordBall[]),
            matchesWon,
            potm,
            rivals: {
              nemesis: named(rivals.nemesis),
              favouriteBowler: named(rivals.favouriteBowler),
              bunny: named(rivals.bunny),
              toughestBatter: named(rivals.toughestBatter),
            },
          };
          return Response.json(stats);
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
