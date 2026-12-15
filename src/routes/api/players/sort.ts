import { createFileRoute } from "@tanstack/react-router";

import { Player } from "@prisma/client";

import prisma from "@/lib/db/prisma";
import { getWriteAccess } from "@/lib/server/write-access";
import { errorResponse } from "@/lib/server/http";

export const Route = createFileRoute("/api/players/sort")({
  server: {
    handlers: {
      PATCH: async ({ request: req }) => {
        try {
          const { ownerId: userId } = await getWriteAccess(req);
          const { players }: { players: Player[] } = await req.json();
          if (!Array.isArray(players))
            return Response.json({ error: "Invalid input" }, { status: 400 });

          for (let index = 0; index < players.length; index++) {
            await prisma.player.update({
              where: { id: players[index].id, userId },
              data: { order: index },
            });
          }
          return Response.json({ ok: true });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
