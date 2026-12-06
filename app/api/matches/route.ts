import { NextRequest, NextResponse } from "next/server";

import prisma from "@/lib/db/prisma";
import { errorResponse } from "@/lib/server/http";
import { ballSelect, matchTeamsInclude } from "@/lib/server/match";
import { createOrUpdateWithUniqueName, getValidatedUser } from "@/lib/utils";
import { createMatchSchema } from "@/lib/validation/match";
import { MatchExtended } from "@/types";

export async function GET(req: NextRequest) {
  try {
    const userRef = req.nextUrl.searchParams.get("user");
    const userId = userRef ?? (await getValidatedUser());
    const page = parseInt(req.nextUrl.searchParams.get("page") ?? "1");
    const pageSize = parseInt(req.nextUrl.searchParams.get("pageSize") ?? "10");
    const sort = req.nextUrl.searchParams.get("sort") ?? "desc";
    const search = req.nextUrl.searchParams.get("search") ?? "";

    const where = {
      userId,
      ...(search ? { name: { contains: search, mode: "insensitive" as const } } : {}),
    };

    const [matches, count] = await Promise.all([
      prisma.match.findMany({
        where,
        orderBy: { createdAt: sort === "asc" ? "asc" : "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          name: true,
          hasEnded: true,
          overs: true,
          createdAt: true,
          curTeam: true,
          allowSinglePlayer: true,
          userId: true,
          updatedAt: true,
          revision: true,
          lineup: true,
          ballEvents: { select: ballSelect, orderBy: { seq: "asc" } },
          matchTeams: matchTeamsInclude,
        },
      }),
      prisma.match.count({ where }),
    ]);

    // Same team shape as GET /api/matches/[id] (teams[0] bats first).
    const result: MatchExtended[] = matches.map(({ matchTeams, ...rest }) => ({
      ...rest,
      teams: matchTeams.map(({ team, batFirst }) => ({
        id: team.id,
        name: team.name,
        batFirst: !!batFirst,
        players: team.teamPlayers.map((tp) => tp.player),
        playerIds: team.teamPlayers.map((tp) => tp.player.id),
      })),
      ballEvents: rest.ballEvents as MatchExtended["ballEvents"],
    }));

    return NextResponse.json({ matches: result, count });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await getValidatedUser();
    const body = await req.json();
    const parsed = createMatchSchema.safeParse(body);
    if (!parsed.success)
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });

    const { name, teamIds, batFirst, overs, allowSinglePlayer } = parsed.data;
    const newName = await createOrUpdateWithUniqueName(name, prisma.match);
    const match = await prisma.match.create({
      data: {
        userId,
        name: newName,
        curTeam: 0,
        matchTeams: {
          createMany: {
            data: teamIds.map((teamId) => ({
              teamId,
              batFirst: teamId === batFirst,
            })),
          },
        },
        overs,
        allowSinglePlayer,
      },
    });
    await prisma.team.updateMany({
      where: { id: { in: teamIds } },
      data: { matchId: match.id },
    });
    return NextResponse.json({ id: match.id }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
