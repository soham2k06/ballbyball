import { NextRequest, NextResponse } from "next/server";

import { Prisma } from "@prisma/client";
import { endOfDay, startOfDay } from "date-fns";

import prisma from "@/lib/db/prisma";
import { buildRivalries } from "@/lib/scoring";
import { errorResponse } from "@/lib/server/http";
import { getValidatedUser } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const user = sp.get("user");
    const player = sp.get("player");
    const batsman = sp.get("batsman");
    const bowler = sp.get("bowler");
    const all = sp.get("all") === "true";
    const date = sp.get("date");

    const userId = user ?? (await getValidatedUser());

    const where: Prisma.BallEventWhereInput = {
      userId,
      ...(!all && {
        ...(player && { OR: [{ batsmanId: player }, { bowlerId: player }] }),
        ...(batsman && { batsmanId: batsman }),
        ...(bowler && { bowlerId: bowler }),
      }),
      ...(date && {
        Match: {
          createdAt: { gte: startOfDay(new Date(date)), lt: endOfDay(new Date(date)) },
        },
      }),
    };

    const events = await prisma.ballEvent.findMany({
      where,
      select: {
        batsman: { select: { name: true } },
        bowler: { select: { name: true } },
        batsmanId: true,
        bowlerId: true,
        runs: true,
        extra: true,
        wicket: true,
        matchId: true,
      },
      orderBy: { id: "desc" },
    });

    const names = new Map<string, string>();
    for (const e of events) {
      names.set(e.batsmanId, e.batsman.name);
      names.set(e.bowlerId, e.bowler.name);
    }
    const rivalries = buildRivalries(events, (id) => names.get(id) ?? "Unknown");

    return NextResponse.json(rivalries);
  } catch (err) {
    return errorResponse(err);
  }
}
