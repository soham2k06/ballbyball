import { z } from "zod";

import prisma from "@/lib/db/prisma";
import { resultOf, replay } from "@/lib/scoring";
import { createOrUpdateWithUniqueName } from "@/lib/server/auth";
import { HttpError } from "@/lib/server/http";
import { newPlayerCodes } from "@/lib/server/player-code";
import { nextPlayerOrder } from "@/lib/server/player-order";
import { loadSettings } from "@/lib/server/settings";
import { assertOwned } from "@/lib/server/write-access";

import { appEngine } from "./engine";
import { byPeriod, matchIdsOf, savedMatches } from "./match-data";
import {
  Created,
  uniqueNames,
  type AppRequest,
  type AppRoute,
} from "./request";

const playerName = z.string().trim().min(1, "Name is required").max(60);
const teamBody = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  playerIds: z
    .array(z.string())
    .min(1, "Pick at least one player")
    .max(100)
    .transform((ids) => [...new Set(ids)]),
  captain: z.string().nullish(),
});

const notFound = () => new HttpError(404, "Not found");

/** Adds players at the end of the list. A name someone already has gets " (1)", like everywhere else. */
async function addPlayers(userId: string, names: string[]) {
  const [unique, codes, order] = await Promise.all([
    uniqueNames("player", names, userId),
    newPlayerCodes(userId, names.length),
    nextPlayerOrder(userId),
  ]);
  return prisma.$transaction(
    unique.map((name, i) =>
      prisma.player.create({
        data: { userId, name, code: codes[i], order: order + i },
        select: { id: true, name: true, code: true },
      }),
    ),
  );
}

/** In the picked order: rosters are read back by id, and ids go up as rows are made. */
const rosterOf = (ids: string[]) => ({
  createMany: { data: ids.map((playerId) => ({ playerId })) },
});
const captainOf = (t: { captain?: string | null; playerIds: string[] }) =>
  t.captain && t.playerIds.includes(t.captain) ? t.captain : null;

async function teamRecords(
  userId: string,
  teamIds: string[],
  createdAt: ReturnType<AppRequest["dateRange"]>,
) {
  const records = new Map(
    teamIds.map((id) => [id, { played: 0, won: 0, lost: 0, tied: 0 }]),
  );
  if (!teamIds.length) return records;
  const matches = await savedMatches({
    userId,
    hasEnded: true,
    createdAt,
    id: { in: await matchIdsOf(teamIds) },
  });
  for (const m of matches) {
    const result = resultOf(replay(m.setup, m.balls), true);
    if (!result || !m.balls.length) continue;
    m.setup.teams.forEach((t, side) => {
      const r = records.get(t.id);
      if (!r) return;
      r.played++;
      if (result.winner === -1) r.tied++;
      else if (result.winner === side) r.won++;
      else r.lost++;
    });
  }
  return records;
}

export const squadRoutes: AppRoute[] = [
  [
    "GET",
    "/players",
    async (req) => {
      const search = req.query("search");
      const where = {
        userId: await req.owner(),
        ...(search && {
          name: { contains: search, mode: "insensitive" as const },
        }),
      };
      const [players, count] = await Promise.all([
        prisma.player.findMany({
          where,
          select: { id: true, name: true, code: true, order: true },
          orderBy: [{ order: "asc" }, { id: "asc" }],
          ...req.paging(),
        }),
        prisma.player.count({ where }),
      ]);
      // Players from before codes existed: their id works wherever a code does.
      return {
        players: players.map((p) => ({ ...p, code: p.code ?? p.id })),
        count,
      };
    },
  ],
  [
    "POST",
    "/players",
    async (req) => {
      const { ownerId } = await req.writeAccess();
      const { name } = await req.body(z.object({ name: playerName }));
      return new Created((await addPlayers(ownerId, [name]))[0]);
    },
  ],
  [
    "POST",
    "/players/multiple",
    async (req) => {
      const { ownerId } = await req.writeAccess();
      const { names } = await req.body(
        z.object({ names: z.array(playerName).min(1).max(100) }),
      );
      return new Created({ players: await addPlayers(ownerId, names) });
    },
  ],
  [
    "PATCH",
    "/players/sort",
    async (req) => {
      const { ownerId } = await req.writeAccess();
      const { players } = await req.body(
        z.object({ players: z.array(z.object({ id: z.string() })).max(1000) }),
      );
      await assertOwned(
        "player",
        players.map((p) => p.id),
        ownerId,
      );
      await prisma.$transaction(
        players.map(({ id }, order) =>
          prisma.player.update({ where: { id }, data: { order } }),
        ),
      );
      return { ok: true };
    },
  ],
  [
    "PATCH",
    "/players/:id",
    async (req) => {
      const { ownerId: userId } = await req.writeAccess();
      const id = req.id();
      const { name } = await req.body(z.object({ name: playerName }));
      const { count } = await prisma.player.updateMany({
        where: { id, userId },
        data: {
          name: await createOrUpdateWithUniqueName(
            name,
            prisma.player,
            userId,
            id,
          ),
        },
      });
      if (!count) throw notFound();
      return { ok: true };
    },
  ],
  [
    "DELETE",
    "/players/:id",
    async (req) => {
      const { ownerId: userId } = await req.writeAccess();
      const id = req.id();
      if (
        !(await prisma.player.findFirst({
          where: { id, userId },
          select: { id: true },
        }))
      )
        throw notFound();
      // Removing someone's balls would rewrite every match they played in.
      const played = await prisma.ballEvent.findFirst({
        where: {
          userId,
          OR: [
            { batsmanId: id },
            { bowlerId: id },
            { nonStrikerId: id },
            { wicket: { is: { playerOutId: id } } },
            { wicket: { is: { fielderId: id } } },
          ],
        },
        select: { id: true },
      });
      if (played)
        throw new HttpError(
          409,
          "This player has match history and can't be deleted. Remove them from teams instead.",
        );
      await prisma.$transaction([
        prisma.teamPlayer.deleteMany({ where: { playerId: id } }),
        prisma.player.delete({ where: { id } }),
      ]);
      return { ok: true };
    },
  ],
  [
    "GET",
    "/players/:id/profile",
    async (req) => {
      const userId = await req.owner();
      const id = req.id();
      if (
        !(await prisma.player.findFirst({
          where: { id, userId },
          select: { id: true },
        }))
      )
        throw notFound();
      const teams = await prisma.teamPlayer.findMany({
        where: { playerId: id },
        select: { teamId: true },
      });
      const matchIds = await matchIdsOf(teams.map((t) => t.teamId));
      return appEngine.profile(
        id,
        await savedMatches({ userId, id: { in: matchIds } }),
      );
    },
  ],
  // What they won in each finished month or year, or overall, as the owner chose. Months are those of `zone`.
  [
    "GET",
    "/players/:id/awards",
    async (req) => {
      const userId = await req.owner();
      const id = req.id();
      const [player, { capPeriod }, matches] = await Promise.all([
        prisma.player.findFirst({
          where: { id, userId },
          select: { id: true },
        }),
        loadSettings(userId),
        savedMatches({ userId }),
      ]);
      if (!player) throw notFound();
      return appEngine.awards(
        id,
        byPeriod(matches, capPeriod, req.query("zone")),
      );
    },
  ],
  [
    "GET",
    "/teams",
    async (req) => {
      const userId = await req.owner();
      const search = req.query("search");
      const where = {
        userId,
        ...(search && {
          name: { contains: search, mode: "insensitive" as const },
        }),
      };
      const [rows, count] = await Promise.all([
        prisma.team.findMany({
          where,
          orderBy: { createdAt: req.query("sort") === "asc" ? "asc" : "desc" },
          ...req.paging(),
          select: {
            id: true,
            name: true,
            captain: true,
            teamPlayers: {
              orderBy: { id: "asc" },
              select: { player: { select: { id: true, name: true } } },
            },
          },
        }),
        prisma.team.count({ where }),
      ]);
      // Win and loss counts cost a replay of the matches, so only when asked.
      const records =
        req.query("records") === "true"
          ? await teamRecords(
              userId,
              rows.map((t) => t.id),
              req.dateRange(),
            )
          : null;
      return {
        count,
        teams: rows.map(({ teamPlayers, ...t }) => ({
          ...t,
          players: teamPlayers.map((tp) => tp.player),
          ...(records && { record: records.get(t.id) }),
        })),
      };
    },
  ],
  [
    "POST",
    "/teams",
    async (req) => {
      const { ownerId: userId } = await req.writeAccess();
      const body = await req.body(teamBody);
      await assertOwned("player", body.playerIds, userId);
      const [name] = await uniqueNames("team", [body.name], userId);
      const { id } = await prisma.team.create({
        data: {
          userId,
          name,
          captain: captainOf(body),
          teamPlayers: rosterOf(body.playerIds),
        },
      });
      return new Created({ id, name });
    },
  ],
  [
    "POST",
    "/teams/multiple",
    async (req) => {
      const { ownerId: userId } = await req.writeAccess();
      const { teams } = await req.body(
        z.object({ teams: z.array(teamBody).min(1).max(10) }),
      );
      await assertOwned(
        "player",
        teams.flatMap((t) => t.playerIds),
        userId,
      );
      const names = await uniqueNames(
        "team",
        teams.map((t) => t.name),
        userId,
      );
      // Either every team is saved or none is.
      const saved = await prisma.$transaction(
        teams.map((t, i) =>
          prisma.team.create({
            data: {
              userId,
              name: names[i],
              captain: captainOf(t),
              teamPlayers: rosterOf(t.playerIds),
            },
            select: { id: true, name: true },
          }),
        ),
      );
      return new Created({ teams: saved });
    },
  ],
  [
    "PATCH",
    "/teams/:id",
    async (req) => {
      const { ownerId: userId } = await req.writeAccess();
      const id = req.id();
      const body = await req.body(teamBody);
      if (
        !(await prisma.team.findFirst({
          where: { id, userId },
          select: { id: true },
        }))
      )
        throw notFound();
      await assertOwned("player", body.playerIds, userId);
      const name = await createOrUpdateWithUniqueName(
        body.name,
        prisma.team,
        userId,
        id,
      );
      await prisma.$transaction([
        prisma.teamPlayer.deleteMany({ where: { teamId: id } }),
        prisma.team.update({
          where: { id },
          data: {
            name,
            captain: captainOf(body),
            teamPlayers: rosterOf(body.playerIds),
          },
        }),
      ]);
      return { name };
    },
  ],
  [
    "DELETE",
    "/teams/:id",
    async (req) => {
      const { ownerId: userId } = await req.writeAccess();
      const id = req.id();
      if (
        !(await prisma.team.findFirst({
          where: { id, userId },
          select: { id: true },
        }))
      )
        throw notFound();
      if (
        await prisma.matchTeam.findFirst({
          where: { teamId: id },
          select: { id: true },
        })
      )
        throw new HttpError(
          409,
          "This team has played matches and can't be deleted.",
        );
      await prisma.$transaction([
        prisma.teamPlayer.deleteMany({ where: { teamId: id } }),
        prisma.team.delete({ where: { id } }),
      ]);
      return { ok: true };
    },
  ],
];
