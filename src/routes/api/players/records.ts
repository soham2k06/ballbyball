import { createFileRoute } from "@tanstack/react-router";

import { parseDateRange } from "@/lib/date-range";
import { errorResponse } from "@/lib/server/http";
import { buildRecords, loadMatchesWithBalls } from "@/lib/server/records";
import { getValidatedUser } from "@/lib/server/auth";

export const Route = createFileRoute("/api/players/records")({
  server: {
    handlers: {
      GET: async ({ request: req }) => {
        try {
          const params = new URL(req.url).searchParams;
          const userRef = params.get("user");
          const numMatches = params.get("matches");
          const range = parseDateRange(params.get("date"));
          const userId = userRef ?? (await getValidatedUser());

          const take =
            numMatches && numMatches !== "all"
              ? parseInt(numMatches)
              : undefined;
          const matches = await loadMatchesWithBalls(
            {
              userId,
              ...(range && { createdAt: { gte: range.from, lte: range.to } }),
            },
            Number.isFinite(take) ? take : undefined,
          );

          return Response.json(buildRecords(matches));
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
