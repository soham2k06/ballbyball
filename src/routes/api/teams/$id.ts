import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { assertOwned, getWriteAccess } from "@/lib/server/write-access";
import { errorResponse } from "@/lib/server/http";
import { createOrUpdateWithUniqueName } from "@/lib/server/auth";
import { updateTeamSchema } from "@/lib/validation/team";

export const Route = createFileRoute("/api/teams/$id")({
  server: {
    handlers: {
      PATCH: async ({ request: req, params }) => {
        try {
          const { ownerId: userId } = await getWriteAccess(req);
          const { id } = params;
          const body = await req.json();
          const parsed = updateTeamSchema.safeParse({ ...body, id });
          if (!parsed.success)
            return Response.json({ error: "Invalid input" }, { status: 400 });

          const team = await prisma.team.findFirst({ where: { id } });
          if (!team || team.userId !== userId)
            return Response.json({ error: "Not found" }, { status: 404 });

          const { name, playerIds, captain } = parsed.data;
          await assertOwned("player", playerIds, userId);
          const newName = await createOrUpdateWithUniqueName(name, prisma.team, userId, id);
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
          return Response.json({ name: newName });
        } catch (err) {
          return errorResponse(err);
        }
      },
      DELETE: async ({ request: req, params }) => {
        try {
          const { ownerId: userId } = await getWriteAccess(req);
          const { id } = params;
          const team = await prisma.team.findFirst({ where: { userId, id } });
          if (!team)
            return Response.json({ error: "Not found" }, { status: 404 });

          await prisma.teamPlayer.deleteMany({ where: { teamId: id } });
          await prisma.team.delete({ where: { id } });
          return Response.json({ ok: true });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
