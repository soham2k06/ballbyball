import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { errorResponse, HttpError } from "@/lib/server/http";
import { findMatch } from "@/lib/server/match";
import {
  createOrUpdateWithUniqueName,
  getValidatedUser,
} from "@/lib/server/auth";
import { updateMatchSchema } from "@/lib/validation/match";

/** Updates match settings. Scoring state is only changed through /sync. */

export const Route = createFileRoute("/api/matches/$id/")({
  server: {
    handlers: {
      GET: async ({ request: req, params }) => {
        try {
          const userRef = new URL(req.url).searchParams.get("user");
          const userId = userRef ?? (await getValidatedUser());
          const { id } = params;
          const match = await findMatch(id, userId);
          if (!match) throw new HttpError(404, "Not found");
          // lastOpId is internal to the sync protocol.
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { lastOpId, ...rest } = match;
          return Response.json(rest);
        } catch (err) {
          return errorResponse(err);
        }
      },
      PATCH: async ({ request: req, params }) => {
        try {
          const userId = await getValidatedUser();
          const { id } = params;
          const parsed = updateMatchSchema.safeParse({
            ...(await req.json()),
            id,
          });
          if (!parsed.success) throw new HttpError(400, "Invalid input");

          const match = await prisma.match.findFirst({ where: { id, userId } });
          if (!match) throw new HttpError(404, "Not found");

          const { name, overs, batFirst, allowSinglePlayer } = parsed.data;

          if (batFirst) {
            await prisma.$transaction([
              prisma.matchTeam.updateMany({
                where: { matchId: id },
                data: { batFirst: false },
              }),
              prisma.matchTeam.updateMany({
                where: { matchId: id, teamId: batFirst },
                data: { batFirst: true },
              }),
            ]);
          }

          await prisma.match.update({
            where: { id },
            data: {
              ...(name !== undefined && {
                name: await createOrUpdateWithUniqueName(
                  name,
                  prisma.match,
                  id,
                ),
              }),
              overs,
              allowSinglePlayer,
            },
          });
          return Response.json({ ok: true });
        } catch (err) {
          return errorResponse(err);
        }
      },
      DELETE: async ({ params }) => {
        try {
          const userId = await getValidatedUser();
          const { id } = params;
          const match = await prisma.match.findFirst({ where: { userId, id } });
          if (!match) throw new HttpError(404, "Not found");

          await prisma.$transaction([
            prisma.matchTeam.deleteMany({ where: { matchId: id } }),
            prisma.ballEvent.deleteMany({ where: { matchId: id } }),
            prisma.match.delete({ where: { id } }),
          ]);
          return Response.json({ ok: true });
        } catch (err) {
          return errorResponse(err);
        }
      },
    },
  },
});
