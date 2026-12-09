import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { errorResponse, HttpError } from "@/lib/server/http";
import { getValidatedUser } from "@/lib/server/auth";
import type { RevisionResponse } from "@/lib/validation/sync";

/**
 * Cheap poll target for live viewers: returns only the match's revision, so
 * clients refetch the full match only when something actually changed.
 */

export const Route = createFileRoute("/api/matches/$id/revision")({
  server: {
    handlers: {
      GET: async ({ request: req, params }) => {
        try {
          const userRef = new URL(req.url).searchParams.get("user");
          const userId = userRef ?? (await getValidatedUser());
          const match = await prisma.match.findFirst({
            where: { id: params.id, userId },
            select: { revision: true, hasEnded: true },
          });
          if (!match) throw new HttpError(404, "Not found");
          return Response.json(
            { revision: match.revision, hasEnded: !!match.hasEnded } satisfies RevisionResponse,
            { headers: { "Cache-Control": "no-store" } },
          );
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
