import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import {
  createOrUpdateWithUniqueName,
  getValidatedUser,
} from "@/lib/server/auth";
import { updateTeamSchema } from "@/lib/validation/team";

export const Route = createFileRoute("/api/teams/$id")({
  server: {
    handlers: {
      PATCH: async ({ request: req, params }) => {
        try {
          const userId = await getValidatedUser();
          const { id } = params;
          const body = await req.json();
          const parsed = updateTeamSchema.safeParse({ ...body, id });
          if (!parsed.success)
            return Response.json({ error: "Invalid input" }, { status: 400 });

          const team = await prisma.team.findFirst({ where: { id } });
          if (!team || team.userId !== userId)
            return Response.json({ error: "Not found" }, { status: 404 });

          const { name, playerIds, captain } = parsed.data;
          const newName = await createOrUpdateWithUniqueName(
            name,
            prisma.team,
            id,
          );
          await prisma.team.update({
            where: { id },
            data: {
              name: newName,
              teamPlayers: {
                deleteMany: {},
                create: playerIds.map((playerId) => ({
                  player: { connect: { id: playerId } },
                })),
              },
              captain,
            },
          });
          return Response.json({ ok: true });
        } catch {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
      },
      DELETE: async ({ params }) => {
        try {
          const userId = await getValidatedUser();
          const { id } = params;
          const team = await prisma.team.findFirst({ where: { userId, id } });
          if (!team)
            return Response.json({ error: "Not found" }, { status: 404 });

          await prisma.teamPlayer.deleteMany({ where: { teamId: id } });
          await prisma.team.delete({ where: { id } });
          return Response.json({ ok: true });
        } catch {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
      },
    },
  },
});
