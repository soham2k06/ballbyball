import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { errorResponse } from "@/lib/server/http";
import {
  createOrUpdateWithUniqueName,
  getValidatedUser,
} from "@/lib/server/auth";
import { CreateTeamSchema } from "@/lib/validation/team";

export const Route = createFileRoute("/api/teams/multiple")({
  server: {
    handlers: {
      POST: async ({ request: req }) => {
        try {
          const userId = await getValidatedUser();
          const { teams }: { teams: CreateTeamSchema[] } = await req.json();
          if (!Array.isArray(teams) || !teams.length)
            return Response.json({ error: "Invalid input" }, { status: 400 });

          await Promise.all(
            teams.map(async ({ name, playerIds, captain }) => {
              const newName = await createOrUpdateWithUniqueName(
                name,
                prisma.team,
              );
              return prisma.team.create({
                data: {
                  userId,
                  name: newName,
                  teamPlayers: {
                    create: [...playerIds].reverse().map((playerId) => ({
                      player: { connect: { id: playerId } },
                    })),
                  },
                  ...(captain && { captain }),
                },
              });
            }),
          );
          return Response.json({ ok: true }, { status: 201 });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
