import { createFileRoute } from "@tanstack/react-router";

import { errorResponse, HttpError } from "@/lib/server/http";
import { findMatch } from "@/lib/server/match";
import { matchCardResponse } from "@/lib/server/match-card";
import { getOwnerId } from "@/lib/server/user-ref";

/** Shareable match card image. */

export const Route = createFileRoute("/api/matches/$id/card")({
  server: {
    handlers: {
      GET: async ({ request: req, params }) => {
        try {
          const userId = await getOwnerId(req);
          const { id } = params;
          const match = await findMatch(id, userId);
          if (!match || match.teams.length !== 2)
            throw new HttpError(404, "Not found");
          return await matchCardResponse(match);
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
