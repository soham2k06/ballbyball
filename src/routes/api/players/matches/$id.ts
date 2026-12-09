import { createFileRoute } from "@tanstack/react-router";

import { battingLine, bowlingLine, inningsTotals } from "@/lib/scoring";
import { errorResponse } from "@/lib/server/http";
import { loadMatchesWithBalls } from "@/lib/server/records";
import type { PlayerMatches } from "@/types";

export const Route = createFileRoute("/api/players/matches/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const { id } = params;
          const matches = await loadMatchesWithBalls({
            matchTeams: {
              some: { team: { teamPlayers: { some: { playerId: id } } } },
            },
          });

          const result: PlayerMatches[] = matches.map((m) => {
            const bat = battingLine(m.balls, id);
            const bowled = m.balls.filter((b) => b.bowlerId === id);
            const bowl = bowlingLine(m.balls, id);
            const winnerIndex = m.result?.winner;
            return {
              id: m.id,
              name: m.name,
              createdAt: m.createdAt,
              winInfo: m.hasEnded && m.result ? m.result.text : "Not ended yet",
              // undefined = no result yet (or a tie), so it isn't counted as a loss.
              hasPlayerWon:
                m.hasEnded && (winnerIndex === 0 || winnerIndex === 1)
                  ? m.setup.teams[winnerIndex].playerIds.includes(id)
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

          return Response.json(result);
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
