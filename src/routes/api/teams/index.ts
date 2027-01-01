import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { assertOwned, getWriteAccess } from "@/lib/server/write-access";
import { errorResponse } from "@/lib/server/http";
import { createOrUpdateWithUniqueName } from "@/lib/server/auth";
import { createTeamSchema } from "@/lib/validation/team";
import type { TeamWithPlayers } from "@/types";
import { pagingOf } from "@/lib/server/paging";
import { getOwnerId } from "@/lib/server/user-ref";

export const Route = createFileRoute("/api/teams/")({
  server: {
    handlers: {
      GET: async ({ request: req }) => {
        try {
          const userId = await getOwnerId(req);
          const sort = new URL(req.url).searchParams.get("sort") ?? "desc";
          const search = new URL(req.url).searchParams.get("search") ?? "";

          const where = {
            userId,
            ...(search
              ? { name: { contains: search, mode: "insensitive" as const } }
              : {}),
          };

          const paging = pagingOf(new URL(req.url).searchParams);

          const [rawTeams, count] = await Promise.all([
            prisma.team.findMany({
              where,
              select: {
                id: true,
                name: true,
                captain: true,
                teamPlayers: {
                  select: { player: { select: { id: true, name: true } } },
                },
              },
              orderBy: { createdAt: sort === "asc" ? "asc" : "desc" },
              ...paging,
            }),
            prisma.team.count({ where }),
          ]);

          const teams = rawTeams.map(({ teamPlayers, ...rest }) => ({
            ...rest,
            players: teamPlayers.map((tp) => tp.player),
          }));

          return Response.json({ teams: teams as TeamWithPlayers[], count });
        } catch (err) {
          return errorResponse(err);
        }
      },
      POST: async ({ request: req }) => {
        try {
          const { ownerId: userId } = await getWriteAccess(req);
          const body = await req.json();
          const parsed = createTeamSchema.safeParse(body);
          if (!parsed.success)
            return Response.json({ error: "Invalid input" }, { status: 400 });

          const { name, playerIds, captain } = parsed.data;
          await assertOwned("player", playerIds, userId);
          const newName = await createOrUpdateWithUniqueName(name, prisma.team, userId);
          await prisma.team.create({
            data: {
              matchId: null,
              userId,
              name: newName,
              teamPlayers: {
                create: playerIds
                  .reverse()
                  .map((playerId) => ({
                    player: { connect: { id: playerId } },
                  })),
              },
              ...(captain && { captain }),
            },
          });
          return Response.json({ name: newName }, { status: 201 });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
