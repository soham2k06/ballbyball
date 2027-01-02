import { createFileRoute } from "@tanstack/react-router";

import { battingLine, bowlingLine, inningsTotals, sharedPlayerIds } from "@/lib/scoring";
import { errorResponse } from "@/lib/server/http";
import { matchIdsWith } from "@/lib/server/squads";
import { loadMatchesWithBalls } from "@/lib/server/records";
import { getOwnerId } from "@/lib/server/user-ref";
import type { PlayerMatches } from "@/types";

export const Route = createFileRoute("/api/players/matches/$id")({
  server: {
    handlers: {
      GET: async ({ request: req, params }) => {
        try {
          const userId = await getOwnerId(req);
          const { id } = params;
          const matches = await loadMatchesWithBalls({
            userId,
            id: { in: await matchIdsWith(userId, id) },
          });

          // A player on both teams gets one row per side: batting from that side's
          // innings, bowling from the other, and that side's result.
          const result: PlayerMatches[] = matches.flatMap((m) => {
            const shared = sharedPlayerIds(m.setup.teams).includes(id);
            const sides: (0 | 1 | null)[] = shared ? [0, 1] : [null];
            const winnerIndex = m.result?.winner;
            return sides.map((side) => {
              const batBalls = side === null ? m.balls : m.balls.filter((b) => b.innings === side);
              const bowlBalls = side === null ? m.balls : m.balls.filter((b) => b.innings !== side);
              const bat = battingLine(batBalls, id);
              const bowled = bowlBalls.filter((b) => b.bowlerId === id);
              const bowl = bowlingLine(bowlBalls, id);
              const decided = m.hasEnded && (winnerIndex === 0 || winnerIndex === 1);
              return {
                id: m.id,
                name: m.name,
                createdAt: m.createdAt,
                ...(side !== null && { team: m.setup.teams[side].name }),
                winInfo: m.hasEnded && m.result ? m.result.text : "Not ended yet",
                // undefined = no result yet (or a tie), so it isn't counted as a loss.
                hasPlayerWon: decided
                  ? side === null
                    ? m.setup.teams[winnerIndex].playerIds.includes(id)
                    : winnerIndex === side
                  : undefined,
                batScore: {
                  runs: bat.runs,
                  totalBalls: bat.balls,
                  wickets: Number(bat.isOut),
                  runRate: bat.balls ? (bat.runs / bat.balls) * 6 : 0,
                  extras: 0,
                  isNotout: !bat.isOut,
                },
                bowlScore: {
                  runs: bowl.runs,
                  totalBalls: bowl.balls,
                  wickets: bowl.wickets,
                  runRate: bowl.economy,
                  extras: inningsTotals(bowled).extras.total,
                },
              };
            });
          });

          return Response.json(result);
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
