import { NextRequest, NextResponse } from "next/server";

import { endOfDay, startOfDay } from "date-fns";

import { errorResponse } from "@/lib/server/http";
import { buildRecords, loadMatchesWithBalls } from "@/lib/server/records";
import { getValidatedUser } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    const params = req.nextUrl.searchParams;
    const userRef = params.get("user");
    const numMatches = params.get("matches");
    const date = params.get("date");
    const userId = userRef ?? (await getValidatedUser());

    const take = numMatches && numMatches !== "all" ? parseInt(numMatches) : undefined;
    const matches = await loadMatchesWithBalls(
      {
        userId,
        ...(date && {
          createdAt: { gte: startOfDay(new Date(date)), lte: endOfDay(new Date(date)) },
        }),
      },
      Number.isFinite(take) ? take : undefined,
    );

    return NextResponse.json(buildRecords(matches));
  } catch (err) {
    return errorResponse(err);
  }
}
