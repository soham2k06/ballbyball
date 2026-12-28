import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { playerInsights } from "@/lib/scoring";
import { errorResponse, HttpError } from "@/lib/server/http";
import { loadMatchesWithBalls } from "@/lib/server/records";
import { getOwnerId } from "@/lib/server/user-ref";
import type { PlayerInsightsResponse } from "@/types";

export const Route = createFileRoute("/api/players/insights/$id")({
  server: {
    handlers: {
      GET: async ({ request: req, params }) => {
        try {
          const userId = await getOwnerId(req);
          const { id } = params;
          const player = await prisma.player.findFirst({
            where: { id, userId },
            select: { id: true },
          });
          if (!player) throw new HttpError(404, "No data found");

          const matches = await loadMatchesWithBalls({
            userId,
            matchTeams: {
              some: { team: { teamPlayers: { some: { playerId: id } } } },
            },
          });
          const { partners, ...rest } = playerInsights(
            id,
            matches.map((m) => {
              const w = m.hasEnded ? m.result?.winner : null;
              return { ...m, winner: w === 0 || w === 1 ? w : null };
            }),
          );
          const names = new Map(
            matches.flatMap((m) =>
              m.teams.flatMap((t) =>
                t.players.map((p) => [p.id, p.name] as const),
              ),
            ),
          );
          const body: PlayerInsightsResponse = {
            ...rest,
            partners: partners.map((p) => ({
              ...p,
              name: names.get(p.id) ?? "Unknown",
            })),
          };
          return Response.json(body);
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
