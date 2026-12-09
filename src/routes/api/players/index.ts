import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import {
  createOrUpdateWithUniqueName,
  getValidatedUser,
} from "@/lib/server/auth";
import { createPlayerSchema } from "@/lib/validation/player";

export const Route = createFileRoute("/api/players/")({
  server: {
    handlers: {
      GET: async ({ request: req }) => {
        try {
          const userRef = new URL(req.url).searchParams.get("user");
          const userId = userRef ?? (await getValidatedUser());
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
              select: { id: true, name: true, order: true },
              // id breaks ties so pages and the reorder view agree when orders repeat
              orderBy: [{ order: "asc" as const }, { id: "asc" as const }],
              ...(paginated
                ? { skip: (page - 1) * pageSize, take: pageSize }
                : {}),
            }),
            prisma.player.count({ where }),
          ]);

          return Response.json({ players, count });
        } catch {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
      },
      POST: async ({ request: req }) => {
        try {
          const userId = await getValidatedUser();
          const body = await req.json();
          const parsed = createPlayerSchema.safeParse(body);
          if (!parsed.success)
            return Response.json({ error: "Invalid input" }, { status: 400 });

          const newName = await createOrUpdateWithUniqueName(
            parsed.data.name,
            prisma.player,
          );
          const player = await prisma.player.create({
            data: { userId, name: newName },
            select: { id: true, name: true },
          });
          return Response.json(player, { status: 201 });
        } catch {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
      },
    },
  },
});
