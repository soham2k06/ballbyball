import { createFileRoute } from "@tanstack/react-router";

import { Prisma } from "@prisma/client";

import { parseDateRange } from "@/lib/date-range";
import prisma from "@/lib/db/prisma";
import { buildRivalries } from "@/lib/scoring";
import { errorResponse } from "@/lib/server/http";
import { matchInningsOnly } from "@/lib/server/match";
import { getOwnerId } from "@/lib/server/user-ref";

export const Route = createFileRoute("/api/rivalries")({
  server: {
    handlers: {
      GET: async ({ request: req }) => {
        try {
          const sp = new URL(req.url).searchParams;
          const player = sp.get("player");
          const batsman = sp.get("batsman");
          const bowler = sp.get("bowler");
          const all = sp.get("all") === "true";
          const range = parseDateRange(sp.get("date"));

          const userId = await getOwnerId(req);

          const where: Prisma.BallEventWhereInput = {
            userId,
            ...matchInningsOnly,
            ...(!all && {
              ...(player && {
                OR: [{ batsmanId: player }, { bowlerId: player }],
              }),
              ...(batsman && { batsmanId: batsman }),
              ...(bowler && { bowlerId: bowler }),
            }),
            ...(range && {
              Match: { createdAt: { gte: range.from, lte: range.to } },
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
          const rivalries = buildRivalries(
            events,
            (id) => names.get(id) ?? "Unknown",
          );

          return Response.json(rivalries);
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
