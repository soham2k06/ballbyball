import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { errorResponse, HttpError } from "@/lib/server/http";
import { NO_STORE, sharedCache } from "@/lib/server/shared-cache";
import type { RevisionResponse } from "@/lib/validation/sync";
import { getOwnerId } from "@/lib/server/user-ref";

/**
 * Cheap poll target for live viewers: returns only the match's revision, so
 * clients refetch the full match only when something actually changed.
 *
 * With a `?user=` ref the answer is the same for everyone, so Vercel's cache
 * serves it: however many people watch, the database is asked every 2 seconds
 * at most per region. Without a ref it depends on who's signed in: never cached.
 */

export const Route = createFileRoute("/api/matches/$id/revision")({
  server: {
    handlers: {
      GET: async ({ request: req, params }) => {
        try {
          const shared = !!new URL(req.url).searchParams.get("user");
          const userId = await getOwnerId(req);
          const match = await prisma.match.findFirst({
            where: { id: params.id, userId },
            select: { revision: true, hasEnded: true },
          });
          if (!match) throw new HttpError(404, "Not found");
          return Response.json(
            { revision: match.revision, hasEnded: !!match.hasEnded } satisfies RevisionResponse,
            { headers: shared ? sharedCache(2) : NO_STORE },
          );
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
