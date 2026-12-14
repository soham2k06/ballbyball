import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { errorResponse } from "@/lib/server/http";
import { getValidatedUser } from "@/lib/server/auth";
import { newPlayerCodes } from "@/lib/server/player-code";
import { nextPlayerOrder } from "@/lib/server/player-order";

export const Route = createFileRoute("/api/players/multiple")({
  server: {
    handlers: {
      POST: async ({ request: req }) => {
        try {
          const userId = await getValidatedUser();
          const { names }: { names: string[] } = await req.json();
          if (!Array.isArray(names) || !names.length)
            return Response.json({ error: "Invalid input" }, { status: 400 });

          const [codes, firstOrder] = await Promise.all([
            newPlayerCodes(userId, names.length),
            nextPlayerOrder(userId),
          ]);
          await prisma.player.createMany({
            data: names.map((name, i) => ({
              userId,
              name,
              code: codes[i],
              order: firstOrder + i,
            })),
          });
          return Response.json({ ok: true }, { status: 201 });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
