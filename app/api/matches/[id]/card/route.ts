import { NextRequest } from "next/server";

import { errorResponse, HttpError } from "@/lib/server/http";
import { findMatch } from "@/lib/server/match";
import { matchCardResponse } from "@/lib/server/match-card";
import { getValidatedUser } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

/** Shareable match card image. */
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const userRef = req.nextUrl.searchParams.get("user");
    const userId = userRef ?? (await getValidatedUser());
    const { id } = await params;
    const match = await findMatch(id, userId);
    if (!match || match.teams.length !== 2) throw new HttpError(404, "Not found");
    return await matchCardResponse(match);
  } catch (err) {
    return errorResponse(err);
  }
}
