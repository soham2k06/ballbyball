import { z } from "zod";

import prisma from "@/lib/db/prisma";
import { findInvite, newInviteToken } from "@/lib/server/collaborators";
import { HttpError } from "@/lib/server/http";
import { loadSettings, saveSettings } from "@/lib/server/settings";
import { ensureUserCode } from "@/lib/server/user-code";
import { settingsSchema } from "@/lib/validation/settings";

import type { AppRoute } from "./request";

const expiredInvite = () => new HttpError(404, "This invite link has expired");

/** Deletes a user and everything on their profile. Matches they scored for others stay. */
async function deleteAccount(userId: string) {
  const own = { where: { userId }, select: { id: true } };
  const ids = (rows: { id: string }[]) => ({ in: rows.map((r) => r.id) });
  const [matches, teams, players] = await Promise.all([
    prisma.match.findMany(own).then(ids),
    prisma.team.findMany(own).then(ids),
    prisma.player.findMany(own).then(ids),
  ]);
  // Rows that point at others go first.
  await prisma.$transaction([
    prisma.ballEvent.deleteMany({
      where: { OR: [{ userId }, { matchId: matches }] },
    }),
    prisma.matchTeam.deleteMany({
      where: { OR: [{ matchId: matches }, { teamId: teams }] },
    }),
    prisma.teamPlayer.deleteMany({
      where: { OR: [{ teamId: teams }, { playerId: players }] },
    }),
    prisma.match.deleteMany({ where: { userId } }),
    prisma.team.deleteMany({ where: { userId } }),
    prisma.player.deleteMany({ where: { userId } }),
    prisma.match.updateMany({
      where: { createdById: userId },
      data: { createdById: null },
    }),
    prisma.match.updateMany({
      where: { scoredById: userId },
      data: { scoredById: null },
    }),
    prisma.collaboratorInvite.deleteMany({ where: { ownerId: userId } }),
    prisma.collaborator.deleteMany({
      where: { OR: [{ ownerId: userId }, { userId }] },
    }),
    prisma.session.deleteMany({ where: { userId } }),
    prisma.account.deleteMany({ where: { userId } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);
}

export const accountRoutes: AppRoute[] = [
  [
    "GET",
    "/me",
    async (req) => {
      const id = await req.user();
      const user = await prisma.user.findUnique({
        where: { id },
        select: { name: true, email: true, image: true, code: true },
      });
      if (!user) throw new HttpError(401, "Unauthorized");
      return {
        id,
        name: user.name ?? "",
        email: user.email ?? "",
        image: user.image,
        code: user.code ?? (await ensureUserCode(id)),
        // Links the apps share open this website.
        webUrl: new URL(process.env.BETTER_AUTH_URL ?? req.raw.url).origin,
      };
    },
  ],
  [
    "DELETE",
    "/me",
    async (req) => {
      const userId = await req.user();
      const { confirm } = await req.body(z.object({ confirm: z.string() }));
      if (confirm !== "DELETE") throw new HttpError(400, "Not confirmed");
      await deleteAccount(userId);
      return { ok: true };
    },
  ],
  // Anyone who sees a profile sees it the way its owner chose. Only the owner chooses.
  ["GET", "/settings", async (req) => loadSettings(await req.owner())],
  [
    "PATCH",
    "/settings",
    async (req) =>
      saveSettings(await req.user(), await req.body(settingsSchema)),
  ],
  [
    "GET",
    "/collaborators",
    async (req) => {
      const userId = await req.user();
      const [invite, mine, joined] = await Promise.all([
        prisma.collaboratorInvite.findUnique({ where: { ownerId: userId } }),
        prisma.collaborator.findMany({
          where: { ownerId: userId },
          orderBy: { createdAt: "asc" },
        }),
        prisma.collaborator.findMany({
          where: { userId },
          orderBy: { createdAt: "asc" },
        }),
      ]);
      const people = await prisma.user.findMany({
        where: {
          id: {
            in: [...mine.map((c) => c.userId), ...joined.map((c) => c.ownerId)],
          },
        },
        select: { id: true, name: true, email: true, image: true, code: true },
      });
      const byId = new Map(people.map((p) => [p.id, p]));
      return {
        inviteToken: invite?.token ?? null,
        collaborators: mine.flatMap(({ id, createdAt, userId }) => {
          const u = byId.get(userId);
          return u
            ? [
                {
                  id,
                  name: u.name ?? "",
                  email: u.email ?? "",
                  image: u.image,
                  joinedAt: createdAt,
                },
              ]
            : [];
        }),
        // An id works wherever a code does.
        profiles: joined.flatMap(({ id, ownerId }) => {
          const u = byId.get(ownerId);
          return u
            ? [
                {
                  id,
                  ownerId,
                  code: u.code ?? ownerId,
                  name: u.name ?? "",
                  image: u.image,
                },
              ]
            : [];
        }),
      };
    },
  ],
  [
    "POST",
    "/collaborators/invite",
    async (req) => {
      const ownerId = await req.user();
      const token = newInviteToken();
      await prisma.collaboratorInvite.upsert({
        where: { ownerId },
        create: { ownerId, token },
        update: { token, createdAt: new Date() },
      });
      return { token };
    },
  ],
  [
    "DELETE",
    "/collaborators/invite",
    async (req) => {
      await prisma.collaboratorInvite.deleteMany({
        where: { ownerId: await req.user() },
      });
      return { ok: true };
    },
  ],
  [
    "DELETE",
    "/collaborators/:id",
    async (req) => {
      const userId = await req.user();
      const { count } = await prisma.collaborator.deleteMany({
        where: { id: req.id(), OR: [{ ownerId: userId }, { userId }] },
      });
      if (!count) throw new HttpError(404, "Not found");
      return { ok: true };
    },
  ],
  [
    "GET",
    "/invite/:token",
    async (req) => {
      const owner = await findInvite(req.param("token"));
      if (!owner) throw expiredInvite();
      const viewer = await req.viewer();
      const isOwner = viewer === owner.id;
      const joined =
        isOwner ||
        (!!viewer &&
          !!(await prisma.collaborator.findFirst({
            where: { ownerId: owner.id, userId: viewer },
            select: { id: true },
          })));
      return {
        ownerName: owner.name ?? "",
        ownerImage: owner.image,
        ownerCode: owner.code,
        joined,
        isOwner,
      };
    },
  ],
  [
    "POST",
    "/invite/:token",
    async (req) => {
      const userId = await req.user();
      const owner = await findInvite(req.param("token"));
      if (!owner) throw expiredInvite();
      if (owner.id !== userId)
        await prisma.collaborator.upsert({
          where: { ownerId_userId: { ownerId: owner.id, userId } },
          create: { ownerId: owner.id, userId },
          update: {},
        });
      return { ownerCode: owner.code };
    },
  ],
];
