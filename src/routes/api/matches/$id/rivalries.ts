import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { pairTotals } from "@/lib/scoring";
import { getWriteAccess } from "@/lib/server/write-access";
import { errorResponse, HttpError } from "@/lib/server/http";
import { matchInningsOnly } from "@/lib/server/match";

const OBJECT_ID = /^[a-f\d]{24}$/i;

/**
 * All-time head-to-heads (from other matches) for the given batters against every
 * bowler they've faced, so the scorer can call out a notable rivalry live.
 * Aggregated here so the response stays tiny however many balls are behind it.
 */

export const Route = createFileRoute("/api/matches/$id/rivalries")({
  server: {
    handlers: {
      GET: async ({ request: req, params }) => {
        try {
          const { ownerId: userId } = await getWriteAccess(req);
          const { id } = params;
          const batsmen = (new URL(req.url).searchParams.get("batsmen") ?? "")
            .split(",")
            .filter((x) => OBJECT_ID.test(x))
            .slice(0, 50);
          if (!OBJECT_ID.test(id)) throw new HttpError(404, "Not found");
          if (!batsmen.length) return Response.json([]);

          const match = await prisma.match.findFirst({
            where: { id, userId },
            select: { id: true },
          });
          if (!match) throw new HttpError(404, "Not found");

          const balls = await prisma.ballEvent.findMany({
            where: { userId, batsmanId: { in: batsmen }, matchId: { not: id }, ...matchInningsOnly },
            select: {
              batsmanId: true,
              bowlerId: true,
              runs: true,
              extra: true,
              wicket: true,
            },
          });

          return Response.json(pairTotals(balls));
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
