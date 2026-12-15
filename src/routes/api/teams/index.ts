import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { assertOwned, getWriteAccess } from "@/lib/server/write-access";
import { errorResponse } from "@/lib/server/http";
import { loadMatchesWithBalls } from "@/lib/server/records";
import { createOrUpdateWithUniqueName } from "@/lib/server/auth";
import { createTeamSchema } from "@/lib/validation/team";
import type { TeamRecord, TeamWithPlayers } from "@/types";
import { getOwnerId } from "@/lib/server/user-ref";

/** Win/loss record per team, from finished matches (replayed, so results match the scorer). */
async function teamRecords(userId: string, teamIds: string[]) {
  const records = new Map<string, TeamRecord>(
    teamIds.map((id) => [id, { played: 0, won: 0, lost: 0, tied: 0 }]),
  );
  if (!teamIds.length) return records;
  const matches = await loadMatchesWithBalls({
    userId,
    hasEnded: true,
    matchTeams: { some: { teamId: { in: teamIds } } },
  });
  for (const m of matches) {
    if (!m.result || !m.balls.length) continue;
    m.setup.teams.forEach((t, i) => {
      const r = records.get(t.id);
      if (!r) return;
      r.played++;
      if (m.result!.winner === -1) r.tied++;
      else if (m.result!.winner === i) r.won++;
      else r.lost++;
    });
  }
  return records;
}

export const Route = createFileRoute("/api/teams/")({
  server: {
    handlers: {
      GET: async ({ request: req }) => {
        try {
          const userId = await getOwnerId(req);
          const pageParam = new URL(req.url).searchParams.get("page");
          const pageSizeParam = new URL(req.url).searchParams.get("pageSize");
          const sort = new URL(req.url).searchParams.get("sort") ?? "desc";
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
              ...(paginated
                ? { skip: (page - 1) * pageSize, take: pageSize }
                : {}),
            }),
            prisma.team.count({ where }),
          ]);

          // Only the teams page (paginated) shows records; the match-start picker skips the cost.
          const records = paginated
            ? await teamRecords(
                userId,
                rawTeams.map((t) => t.id),
              )
            : null;

          const teams = rawTeams.map(({ teamPlayers, ...rest }) => ({
            ...rest,
            players: teamPlayers.map((tp) => tp.player),
            ...(records && { record: records.get(rest.id) }),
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
