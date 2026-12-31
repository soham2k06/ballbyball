import { createFileRoute } from "@tanstack/react-router";

import prisma from "@/lib/db/prisma";
import { getWriteAccess } from "@/lib/server/write-access";
import { errorResponse, HttpError } from "@/lib/server/http";
import { findMatch, setupOf } from "@/lib/server/match";
import { NO_STORE, sharedCache } from "@/lib/server/shared-cache";
import { isSuperOverInnings, minOversFor, replay, sharedPlayerIds } from "@/lib/scoring";
import { createOrUpdateWithUniqueName } from "@/lib/server/auth";
import { updateMatchSchema } from "@/lib/validation/match";
import { getOwnerId } from "@/lib/server/user-ref";

/**
 * GET: the match. Viewers of a share link add `rev`, the revision they were told
 * about, so everyone fetching the same new ball shares one cached answer. It's
 * kept briefly, because renames and roster changes don't make a new revision.
 *
 * PATCH: match settings. Scoring state is only changed through /sync.
 */

export const Route = createFileRoute("/api/matches/$id/")({
  server: {
    handlers: {
      GET: async ({ request: req, params }) => {
        try {
          const query = new URL(req.url).searchParams;
          const rev = query.get("rev");
          const userId = await getOwnerId(req);
          const { id } = params;
          const match = await findMatch(id, userId);
          if (!match) throw new HttpError(404, "Not found");
          // lastOpId is internal to the sync protocol.
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { lastOpId, ...rest } = match;
          // A copy from before that revision must not be kept under its name.
          const shared = !!query.get("user") && !!rev && match.revision >= Number(rev);
          return Response.json(rest, { headers: shared ? sharedCache(20) : NO_STORE });
        } catch (err) {
          return errorResponse(err);
        }
      },
      PATCH: async ({ request: req, params }) => {
        try {
          const { ownerId: userId } = await getWriteAccess(req);
          const { id } = params;
          const parsed = updateMatchSchema.safeParse({
            ...(await req.json()),
            id,
          });
          if (!parsed.success) throw new HttpError(400, "Invalid input");

          const match = await prisma.match.findFirst({ where: { id, userId } });
          if (!match) throw new HttpError(404, "Not found");

          const { name, overs, batFirst, allowSinglePlayer, allowSharedPlayers } = parsed.data;

          // Turning shared players off is only allowed once the teams no longer share anyone.
          if (allowSharedPlayers === false && match.allowSharedPlayers) {
            const full = await findMatch(id, userId);
            if (full && sharedPlayerIds(full.teams).length)
              throw new HttpError(400, "The teams still share players");
          }

          // Changing overs mid-match can't cut off balls already bowled, and
          // may finish or reopen the match.
          let hasEnded: boolean | undefined;
          if (overs !== undefined && overs !== match.overs) {
            const full = await findMatch(id, userId);
            if (full && full.teams.length === 2) {
              if (full.ballEvents.some((b) => isSuperOverInnings(b.innings)))
                throw new HttpError(400, "Overs can't change once a super over has started");
              const min = minOversFor(full.ballEvents);
              if (overs < min)
                throw new HttpError(
                  400,
                  `Overs can't be less than ${min}: that many have been bowled`,
                );
              hasEnded = replay(
                setupOf({ ...full, overs, allowSinglePlayer: allowSinglePlayer ?? full.allowSinglePlayer }),
                full.ballEvents,
              ).isOver;
            }
          }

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
                name: await createOrUpdateWithUniqueName(name, prisma.match, userId, id),
              }),
              overs,
              allowSinglePlayer,
              allowSharedPlayers,
              ...(hasEnded !== undefined && { hasEnded }),
            },
          });
          return Response.json({ ok: true });
        } catch (err) {
          return errorResponse(err);
        }
      },
      DELETE: async ({ request: req, params }) => {
        try {
          const { ownerId: userId } = await getWriteAccess(req);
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
