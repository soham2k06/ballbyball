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

          // One at a time, so each name check sees the teams saved before it
          // and two teams in the batch can't both take the same name.
          const names: string[] = [];
          for (const { name, playerIds, captain } of teams) {
            const newName = await createOrUpdateWithUniqueName(
              name,
              prisma.team,
            );
            await prisma.team.create({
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
            names.push(newName);
          }
          return Response.json({ names }, { status: 201 });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
