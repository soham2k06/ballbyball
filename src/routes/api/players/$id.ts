import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import {
  createOrUpdateWithUniqueName,
  getValidatedUser,
} from "@/lib/server/auth";
import { updatePlayerSchema } from "@/lib/validation/player";

export const Route = createFileRoute("/api/players/$id")({
  server: {
    handlers: {
      PATCH: async ({ request: req, params }) => {
        try {
          const userId = await getValidatedUser();
          const { id } = params;
          const body = await req.json();
          const parsed = updatePlayerSchema.safeParse({ ...body, id });
          if (!parsed.success)
            return Response.json({ error: "Invalid input" }, { status: 400 });

          const player = await prisma.player.findFirst({
            where: { id, userId },
          });
          if (!player)
            return Response.json({ error: "Not found" }, { status: 404 });

          const newName = await createOrUpdateWithUniqueName(
            parsed.data.name,
            prisma.player,
            id,
          );
          await prisma.player.update({
            where: { id },
            data: { name: newName },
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
          const player = await prisma.player.findUnique({
            where: { id, userId },
          });
          if (!player)
            return Response.json({ error: "Not found" }, { status: 404 });

          // Deleting someone's balls would rewrite every match they played in, so a
          // player with match history can't be deleted (remove them from teams instead).
          const played = await prisma.ballEvent.findFirst({
            where: {
              userId,
              OR: [
                { batsmanId: id },
                { bowlerId: id },
                { nonStrikerId: id },
                { wicket: { is: { playerOutId: id } } },
                { wicket: { is: { fielderId: id } } },
              ],
            },
            select: { id: true },
          });
          if (played)
            return Response.json(
              {
                error:
                  "This player has match history and can't be deleted. Remove them from teams instead.",
              },
              { status: 409 },
            );

          await prisma.$transaction([
            prisma.teamPlayer.deleteMany({ where: { playerId: id } }),
            prisma.player.delete({ where: { id } }),
          ]);
          return Response.json({ ok: true });
        } catch {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
      },
    },
  },
});
