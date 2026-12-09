import { createFileRoute } from "@tanstack/react-router";

import { errorResponse, HttpError } from "@/lib/server/http";
import { rivalryCardResponse, rivalryCardSchema } from "@/lib/server/rivalry-card";

/** Shareable head-to-head image, drawn from the rivalry the client already has on screen. */
export const Route = createFileRoute("/api/rivalry-card")({
  server: {
    handlers: {
      POST: async ({ request: req }) => {
        try {
          const parsed = rivalryCardSchema.safeParse(await req.json().catch(() => null));
          if (!parsed.success) throw new HttpError(400, "Invalid rivalry");
          return await rivalryCardResponse(parsed.data);
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
