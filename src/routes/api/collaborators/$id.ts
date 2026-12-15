import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { getValidatedUser } from "@/lib/server/auth";
import { errorResponse, HttpError } from "@/lib/server/http";
import { isObjectId } from "@/lib/user-code";

/** Ends a collaboration: the owner removes someone, or a collaborator leaves. */
export const Route = createFileRoute("/api/collaborators/$id")({
  server: {
    handlers: {
      DELETE: async ({ params }) => {
        try {
          const userId = await getValidatedUser();
          if (!isObjectId(params.id)) throw new HttpError(404, "Not found");
          const { count } = await prisma.collaborator.deleteMany({
            where: { id: params.id, OR: [{ ownerId: userId }, { userId }] },
          });
          if (!count) throw new HttpError(404, "Not found");
          return Response.json({ ok: true });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
