import { createFileRoute } from "@tanstack/react-router";

import { getValidatedUser } from "@/lib/server/auth";
import { errorResponse, HttpError } from "@/lib/server/http";
import { loadSettings, saveSettings } from "@/lib/server/settings";
import { settingsSchema } from "@/lib/validation/settings";

/** The signed-in user's own settings. Everyone else gets them with the profile's history. */
export const Route = createFileRoute("/api/settings")({
  server: {
    handlers: {
      GET: async () => {
        try {
          return Response.json(await loadSettings(await getValidatedUser()), {
            headers: { "Cache-Control": "no-store" },
          });
        } catch (err) {
          return errorResponse(err);
        }
      },
      PATCH: async ({ request: req }) => {
        try {
          const userId = await getValidatedUser();
          const body = settingsSchema.safeParse(await req.json().catch(() => undefined));
          if (!body.success) throw new HttpError(400, "Invalid input");
          return Response.json(await saveSettings(userId, body.data));
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
