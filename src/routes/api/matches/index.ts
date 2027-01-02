import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { assertOwned, getWriteAccess } from "@/lib/server/write-access";
import { errorResponse, HttpError } from "@/lib/server/http";
import { ballSelect } from "@/lib/server/match";
import { matchTeamsInclude, rostersOf, withSquads } from "@/lib/server/squads";
import { createOrUpdateWithUniqueName } from "@/lib/server/auth";
import { sharedPlayerIds } from "@/lib/scoring";
import { createMatchSchema } from "@/lib/validation/match";
import { MatchExtended } from "@/types";
import { pagingOf } from "@/lib/server/paging";
import { getOwnerId } from "@/lib/server/user-ref";

export const Route = createFileRoute("/api/matches/")({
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

          const [matches, count] = await Promise.all([
            prisma.match.findMany({
              where,
              orderBy: { createdAt: sort === "asc" ? "asc" : "desc" },
              ...pagingOf(new URL(req.url).searchParams, 10),
              select: {
                id: true,
                name: true,
                hasEnded: true,
                overs: true,
                createdAt: true,
                curTeam: true,
                allowSinglePlayer: true,
                allowSharedPlayers: true,
                userId: true,
                updatedAt: true,
                revision: true,
                lineup: true,
                createdById: true,
                scoredById: true,
                ballEvents: { select: ballSelect, orderBy: { seq: "asc" } },
                matchTeams: matchTeamsInclude,
              },
            }),
            prisma.match.count({ where }),
          ]);

          // Name matches scored by a collaborator, so the owner can see who scored them.
          const scorerIds = [
            ...new Set(matches.flatMap((m) => (m.scoredById && m.scoredById !== userId ? [m.scoredById] : []))),
          ];
          const scorers = scorerIds.length
            ? await prisma.user.findMany({ where: { id: { in: scorerIds } }, select: { id: true, name: true } })
            : [];
          const scorerName = new Map(scorers.map((u) => [u.id, u.name?.split(" ")[0] ?? null]));

          // Same team shape as GET /api/matches/[id] (teams[0] bats first).
          const result: MatchExtended[] = (await withSquads(matches)).map((m) => ({
            ...m,
            ballEvents: m.ballEvents as MatchExtended["ballEvents"],
            scoredByName: m.scoredById ? scorerName.get(m.scoredById) : undefined,
          }));

          return Response.json({ matches: result, count });
        } catch (err) {
          return errorResponse(err);
        }
      },
      POST: async ({ request: req }) => {
        try {
          const { ownerId: userId, actorId } = await getWriteAccess(req);
          const body = await req.json();
          const parsed = createMatchSchema.safeParse(body);
          if (!parsed.success)
            return Response.json({ error: "Invalid input" }, { status: 400 });

          const { name, teamIds, batFirst, overs, allowSinglePlayer } =
            parsed.data;
          await assertOwned("team", teamIds, userId);
          // Teams may share players only when the scorer said so.
          const rosters = await rostersOf(teamIds);
          const shared = sharedPlayerIds([...rosters.values()].map((playerIds) => ({ playerIds })));
          if (shared.length && !parsed.data.allowSharedPlayers)
            throw new HttpError(400, "The teams share players: turn on shared players to continue");
          const newName = await createOrUpdateWithUniqueName(name, prisma.match, userId);
          const match = await prisma.match.create({
            data: {
              userId,
              createdById: actorId,
              name: newName,
              curTeam: 0,
              matchTeams: {
                createMany: {
                  data: teamIds.map((teamId) => ({
                    teamId,
                    batFirst: teamId === batFirst,
                    playerIds: rosters.get(teamId),
                  })),
                },
              },
              overs,
              allowSinglePlayer,
              allowSharedPlayers: shared.length > 0,
            },
          });
          await prisma.team.updateMany({
            where: { id: { in: teamIds } },
            data: { matchId: match.id },
          });
          return Response.json({ id: match.id }, { status: 201 });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
