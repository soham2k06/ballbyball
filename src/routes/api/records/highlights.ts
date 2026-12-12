import { createFileRoute } from "@tanstack/react-router";

import { parseDateRange } from "@/lib/date-range";
import { buildHighlights } from "@/lib/scoring";
import { errorResponse } from "@/lib/server/http";
import { loadMatchesWithBalls } from "@/lib/server/records";
import { getOwnerId } from "@/lib/server/user-ref";

/** Match-level records (totals, stands, streaks, chemistry…), with the same filters as player records. */
export const Route = createFileRoute("/api/records/highlights")({
  server: {
    handlers: {
      GET: async ({ request: req }) => {
        try {
          const params = new URL(req.url).searchParams;
          const numMatches = params.get("matches");
          const range = parseDateRange(params.get("date"));
          const userId = await getOwnerId(req);

          const take = numMatches && numMatches !== "all" ? parseInt(numMatches) : undefined;
          const matches = await loadMatchesWithBalls(
            {
              userId,
              ...(range && { createdAt: { gte: range.from, lte: range.to } }),
            },
            Number.isFinite(take) ? take : undefined,
          );

          const names = new Map(matches.flatMap((m) => m.teams.flatMap((t) => t.players.map((p) => [p.id, p.name] as const))));
          return Response.json(buildHighlights(matches, (id) => names.get(id) ?? "Unknown"));
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
