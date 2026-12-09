import { createFileRoute } from "@tanstack/react-router";

import { Player } from "@prisma/client";

import prisma from "@/lib/db/prisma";
import { errorResponse } from "@/lib/server/http";
import { getValidatedUser } from "@/lib/server/auth";

export const Route = createFileRoute("/api/players/sort")({
  server: {
    handlers: {
      PATCH: async ({ request: req }) => {
        try {
          const userId = await getValidatedUser();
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
