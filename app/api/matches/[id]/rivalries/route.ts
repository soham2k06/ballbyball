import { NextRequest, NextResponse } from "next/server";

import prisma from "@/lib/db/prisma";
import { pairTotals } from "@/lib/scoring";
import { errorResponse, HttpError } from "@/lib/server/http";
import { getValidatedUser } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

const OBJECT_ID = /^[a-f\d]{24}$/i;

/**
 * All-time head-to-heads (from other matches) for the given batters against every
 * bowler they've faced, so the scorer can call out a notable rivalry live.
 * Aggregated here so the response stays tiny however many balls are behind it.
 */
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const userId = await getValidatedUser();
    const { id } = await params;
    const batsmen = (req.nextUrl.searchParams.get("batsmen") ?? "")
      .split(",")
      .filter((x) => OBJECT_ID.test(x))
      .slice(0, 50);
    if (!OBJECT_ID.test(id)) throw new HttpError(404, "Not found");
    if (!batsmen.length) return NextResponse.json([]);

    const match = await prisma.match.findFirst({ where: { id, userId }, select: { id: true } });
    if (!match) throw new HttpError(404, "Not found");

    const balls = await prisma.ballEvent.findMany({
      where: { userId, batsmanId: { in: batsmen }, matchId: { not: id } },
      select: { batsmanId: true, bowlerId: true, runs: true, extra: true, wicket: true },
    });

    return NextResponse.json(pairTotals(balls));
  } catch (err) {
    return errorResponse(err);
  }
}
