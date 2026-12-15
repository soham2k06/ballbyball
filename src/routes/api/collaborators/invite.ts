import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { getValidatedUser } from "@/lib/server/auth";
import { newInviteToken } from "@/lib/server/collaborators";
import { errorResponse } from "@/lib/server/http";

/**
 * The owner's invite link. POST turns it on, or resets it (a new token, so the
 * old link stops working). DELETE turns it off. People who already joined keep
 * their access either way: remove them one by one.
 */
export const Route = createFileRoute("/api/collaborators/invite")({
  server: {
    handlers: {
      POST: async () => {
        try {
          const ownerId = await getValidatedUser();
          const token = newInviteToken();
          await prisma.collaboratorInvite.upsert({
            where: { ownerId },
            create: { ownerId, token },
            update: { token, createdAt: new Date() },
          });
          return Response.json({ token });
        } catch (err) {
          return errorResponse(err);
        }
      },
      DELETE: async () => {
        try {
          const ownerId = await getValidatedUser();
          await prisma.collaboratorInvite.deleteMany({ where: { ownerId } });
          return Response.json({ ok: true });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
