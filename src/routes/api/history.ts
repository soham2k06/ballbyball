import { createFileRoute } from "@tanstack/react-router";

import { loadHistory } from "@/lib/server/history";
import { errorResponse } from "@/lib/server/http";
import { NO_STORE, sharedCache } from "@/lib/server/shared-cache";
import { getOwnerId } from "@/lib/server/user-ref";

/**
 * Every match on a profile, compact (see lib/history). The records, match and
 * player pages work everything out from this one answer.
 *
 * Visitors with a share link send `viewer=1` and may get a copy up to 15
 * seconds old, so a reload soon after a match shows it. The owner and
 * collaborators don't, so they see their own changes.
 */
export const Route = createFileRoute("/api/history")({
  server: {
    handlers: {
      GET: async ({ request: req }) => {
        try {
          const params = new URL(req.url).searchParams;
          const shared = !!params.get("user") && params.get("viewer") === "1";
          return Response.json(await loadHistory(await getOwnerId(req)), {
            headers: shared ? sharedCache(15, 0) : NO_STORE,
          });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
