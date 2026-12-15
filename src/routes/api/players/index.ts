import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { getWriteAccess } from "@/lib/server/write-access";
import { errorResponse } from "@/lib/server/http";
import { createOrUpdateWithUniqueName } from "@/lib/server/auth";
import { createPlayerSchema } from "@/lib/validation/player";
import { getOwnerId } from "@/lib/server/user-ref";
import { newPlayerCodes } from "@/lib/server/player-code";
import { nextPlayerOrder } from "@/lib/server/player-order";

export const Route = createFileRoute("/api/players/")({
  server: {
    handlers: {
      GET: async ({ request: req }) => {
        try {
          const userId = await getOwnerId(req);
          const pageParam = new URL(req.url).searchParams.get("page");
          const pageSizeParam = new URL(req.url).searchParams.get("pageSize");
          const search = new URL(req.url).searchParams.get("search") ?? "";

          const where = {
            userId,
            ...(search
              ? { name: { contains: search, mode: "insensitive" as const } }
              : {}),
          };

          const paginated = !!pageSizeParam;
          const page = parseInt(pageParam ?? "1");
          const pageSize = parseInt(pageSizeParam ?? "0");

          const [players, count] = await Promise.all([
            prisma.player.findMany({
              where,
              select: { id: true, name: true, code: true, order: true },
              // id breaks ties so pages and the reorder view agree when orders repeat
              orderBy: [{ order: "asc" as const }, { id: "asc" as const }],
              ...(paginated
                ? { skip: (page - 1) * pageSize, take: pageSize }
                : {}),
            }),
            prisma.player.count({ where }),
          ]);

          return Response.json({ players, count });
        } catch (err) {
          return errorResponse(err);
        }
      },
      POST: async ({ request: req }) => {
        try {
          const { ownerId: userId } = await getWriteAccess(req);
          const body = await req.json();
          const parsed = createPlayerSchema.safeParse(body);
          if (!parsed.success)
            return Response.json({ error: "Invalid input" }, { status: 400 });

          const newName = await createOrUpdateWithUniqueName(parsed.data.name, prisma.player, userId);
          const [[code], order] = await Promise.all([
            newPlayerCodes(userId, 1),
            nextPlayerOrder(userId),
          ]);
          const player = await prisma.player.create({
            data: { userId, name: newName, code, order },
            select: { id: true, name: true, code: true },
          });
          return Response.json(player, { status: 201 });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
