import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { getValidatedUser } from "@/lib/server/auth";
import { errorResponse } from "@/lib/server/http";
import { ensureUserCode } from "@/lib/server/user-code";
import type { CollaboratorsResponse } from "@/lib/validation/collaborator";

/** The signed-in user's invite link, who can score on their profile, and whose profiles they can score on. */
export const Route = createFileRoute("/api/collaborators/")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const userId = await getValidatedUser();
          const [invite, mine, joined] = await Promise.all([
            prisma.collaboratorInvite.findUnique({
              where: { ownerId: userId },
              select: { token: true },
            }),
            prisma.collaborator.findMany({
              where: { ownerId: userId },
              orderBy: { createdAt: "asc" },
            }),
            prisma.collaborator.findMany({
              where: { userId },
              orderBy: { createdAt: "asc" },
            }),
          ]);
          const users = await prisma.user.findMany({
            where: {
              id: {
                in: [
                  ...mine.map((c) => c.userId),
                  ...joined.map((c) => c.ownerId),
                ],
              },
            },
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
              code: true,
            },
          });
          const byId = new Map(users.map((u) => [u.id, u]));

          const body: CollaboratorsResponse = {
            inviteToken: invite?.token ?? null,
            collaborators: mine.flatMap((c) => {
              const u = byId.get(c.userId);
              return u
                ? [
                    {
                      id: c.id,
                      name: u.name,
                      email: u.email,
                      image: u.image,
                      joinedAt: c.createdAt.toISOString(),
                    },
                  ]
                : [];
            }),
            profiles: await Promise.all(
              joined.flatMap((c) => {
                const u = byId.get(c.ownerId);
                if (!u) return [];
                return [
                  (async () => ({
                    id: c.id,
                    ownerId: u.id,
                    code: u.code ?? (await ensureUserCode(u.id)),
                    name: u.name,
                    image: u.image,
                  }))(),
                ];
              }),
            ),
          };
          return Response.json(body, {
            headers: { "Cache-Control": "no-store" },
          });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
