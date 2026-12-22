import { createFileRoute } from "@tanstack/react-router";

import { parseDateRange } from "@/lib/date-range";
import { buildHighlights, HIGHLIGHT_MAX, HIGHLIGHT_TOP } from "@/lib/scoring";
import { errorResponse } from "@/lib/server/http";
import { loadMatchesWithBalls } from "@/lib/server/records";
import { getOwnerId } from "@/lib/server/user-ref";

/**
 * Match-level records (totals, stands, streaks, chemistry…), with the same filters as player records.
 * `?limit=` asks for longer lists (up to HIGHLIGHT_MAX) for the "view all" sheets.
 */
export const Route = createFileRoute("/api/records/highlights")({
  server: {
    handlers: {
      GET: async ({ request: req }) => {
        try {
          const params = new URL(req.url).searchParams;
          const numMatches = params.get("matches");
          const range = parseDateRange(params.get("date"));
          const limit = Math.min(Math.max(Number(params.get("limit")) || HIGHLIGHT_TOP, 1), HIGHLIGHT_MAX);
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
          return Response.json(buildHighlights(matches, (id) => names.get(id) ?? "Unknown", limit));
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
