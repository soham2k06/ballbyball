import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { getServerSession } from "@/lib/auth/server";
import { getValidatedUser } from "@/lib/server/auth";
import { findInvite } from "@/lib/server/collaborators";
import { errorResponse, HttpError } from "@/lib/server/http";
import type { InviteInfo } from "@/lib/validation/collaborator";

/**
 * An invite link. GET says whose profile it is (anyone holding the link may see
 * that). POST joins it, and needs a signed-in user, so every ball scored can be
 * traced to a real account.
 */
export const Route = createFileRoute("/api/invite/$token")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const owner = await findInvite(params.token);
          if (!owner) throw new HttpError(404, "This invite link has expired");
          const viewerId = (await getServerSession())?.user?.id;
          const isOwner = viewerId === owner.id;
          const joined =
            isOwner ||
            (!!viewerId &&
              !!(await prisma.collaborator.findFirst({
                where: { ownerId: owner.id, userId: viewerId },
                select: { id: true },
              })));
          return Response.json({
            ownerName: owner.name,
            ownerImage: owner.image,
            ownerCode: owner.code,
            joined,
            isOwner,
          } satisfies InviteInfo);
        } catch (err) {
          return errorResponse(err);
        }
      },
      POST: async ({ params }) => {
        try {
          const userId = await getValidatedUser();
          const owner = await findInvite(params.token);
          if (!owner) throw new HttpError(404, "This invite link has expired");
          if (owner.id !== userId)
            await prisma.collaborator.upsert({
              where: { ownerId_userId: { ownerId: owner.id, userId } },
              create: { ownerId: owner.id, userId },
              update: {},
            });
          return Response.json({ ownerCode: owner.code });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
