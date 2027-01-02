import { createFileRoute } from "@tanstack/react-router";

import { errorResponse, HttpError } from "@/lib/server/http";
import { saveMatchSquads } from "@/lib/server/squads";
import { getWriteAccess } from "@/lib/server/write-access";
import { matchSquadsSchema } from "@/lib/validation/match";

/** PATCH: who is on each side of this match. Its teams take the same changes; matches already played don't. */
export const Route = createFileRoute("/api/matches/$id/squads")({
  server: {
    handlers: {
      PATCH: async ({ request: req, params }) => {
        try {
          const { ownerId } = await getWriteAccess(req);
          const parsed = matchSquadsSchema.safeParse(await req.json());
          if (!parsed.success) throw new HttpError(400, "Invalid input");
          await saveMatchSquads(ownerId, params.id, parsed.data.teams);
          return Response.json({ ok: true });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
