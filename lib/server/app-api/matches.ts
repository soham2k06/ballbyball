import { z } from "zod";

import prisma from "@/lib/db/prisma";
import {
  isSuperOverInnings,
  minOversFor,
  normalizeWicket,
  replay,
  sharedPlayerIds,
  type Ball,
} from "@/lib/scoring";
import { createOrUpdateWithUniqueName } from "@/lib/server/auth";
import { HttpError } from "@/lib/server/http";
import { ballSelect, matchInningsOnly, setupOf } from "@/lib/server/match";
import { admitPlayers, rostersOf, saveMatchSquads } from "@/lib/server/squads";
import { assertOwned } from "@/lib/server/write-access";
import { matchSquadsSchema } from "@/lib/validation/match";
import { lineupSchema, syncRequestSchema } from "@/lib/validation/sync";

import { appEngine, type SavedMatch } from "./engine";
import { appMatchInclude, savedMatches, toAppMatches } from "./match-data";
import { Created, type AppRequest, type AppRoute } from "./request";

const name = z.string().trim().min(1, "Name is required").max(100);
const overs = z.number().int().min(1, "Overs must be greater than 0").max(50);
const teamIds = z
  .array(z.string())
  .length(2, "Select 2 teams")
  .refine(([a, b]) => a !== b, "Select 2 different teams");

const createBody = z.object({
  name,
  overs,
  teamIds,
  batFirst: z.string(),
  allowSinglePlayer: z.boolean().default(false),
  allowSharedPlayers: z.boolean().nullish(),
});

const updateBody = z.object({
  name: name.optional(),
  overs: overs.optional(),
  teamIds: teamIds.optional(),
  batFirst: z.string().optional(),
  allowSinglePlayer: z.boolean().optional(),
  allowSharedPlayers: z.boolean().nullish(),
});

/** The website always sends all three; the apps may leave out whoever isn't picked. */
const syncBody = syncRequestSchema.extend({
  lineup: z.object({
    strikerId: lineupSchema.shape.strikerId.default(null),
    nonStrikerId: lineupSchema.shape.nonStrikerId.default(null),
    bowlerId: lineupSchema.shape.bowlerId.default(null),
  }),
});

const SHARED = "The teams share players: turn on shared players to continue";
const ALL = 2 ** 31 - 1;

const sharedIn = (rosters: Map<string, string[]>) =>
  sharedPlayerIds([...rosters.values()].map((playerIds) => ({ playerIds })));

async function findAppMatch(id: string, userId: string) {
  const row = await prisma.match.findFirst({
    where: { id, userId },
    include: appMatchInclude,
  });
  if (!row) throw new HttpError(404, "Not found");
  return { lastOpId: row.lastOpId, match: (await toAppMatches([row]))[0] };
}

/** Which matches records cover: `from` and `to`, or the latest `matches`. */
async function recordMatches(req: AppRequest) {
  const latest = Math.trunc(Number(req.query("matches")));
  return savedMatches(
    { userId: await req.owner(), createdAt: req.dateRange() },
    latest > 0 ? latest : undefined,
  );
}

async function updateMatch(req: AppRequest) {
  const { ownerId: userId } = await req.writeAccess();
  const id = req.id();
  const body = await req.body(updateBody);
  const { match } = await findAppMatch(id, userId);

  const current = match.teams.map((t) => t.id);
  const first = match.teams.find((t) => t.batFirst)?.id;
  const ids = body.teamIds ?? current;
  const batFirst = body.batFirst ?? first;
  const sidesChange =
    batFirst !== first || ids.some((t) => !current.includes(t));
  let rosters = new Map<string, string[]>();
  let shared = match.teams.length === 2 ? sharedPlayerIds(match.teams) : [];
  if (sidesChange) {
    // Swapping sides under balls already bowled would hand them to the wrong team.
    if (match.ballEvents.length)
      throw new HttpError(
        400,
        "The teams and who bats first can't change once scoring has started",
      );
    if (!batFirst || !ids.includes(batFirst))
      throw new HttpError(400, "Pick who bats first");
    await assertOwned("team", ids, userId);
    rosters = await rostersOf(ids);
    shared = sharedIn(rosters);
  }
  if (
    shared.length &&
    (body.allowSharedPlayers === false ||
      (sidesChange && !body.allowSharedPlayers))
  )
    throw new HttpError(400, SHARED);

  // Changing the length mid-match can't cut off balls, and may finish or reopen the match.
  const oversChange = body.overs !== undefined && body.overs !== match.overs;
  let hasEnded: boolean | undefined;
  if (oversChange) {
    if (match.ballEvents.some((b) => isSuperOverInnings(b.innings)))
      throw new HttpError(
        400,
        "Overs can't change once a super over has started",
      );
    const min = minOversFor(match.ballEvents);
    if (body.overs! < min)
      throw new HttpError(
        400,
        `Overs can't be less than ${min}: that many have been bowled`,
      );
    const allowSinglePlayer = body.allowSinglePlayer ?? match.allowSinglePlayer;
    if (match.teams.length === 2)
      hasEnded = replay(
        setupOf({ ...match, overs: body.overs!, allowSinglePlayer }),
        match.ballEvents,
      ).isOver;
  }
  const newName =
    body.name &&
    (await createOrUpdateWithUniqueName(body.name, prisma.match, userId, id));

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.match.updateMany({
      // What was checked above only holds if nobody has scored since.
      where: {
        id,
        ...((sidesChange || oversChange) && { revision: match.revision }),
      },
      data: {
        name: newName || undefined,
        overs: body.overs,
        allowSinglePlayer: body.allowSinglePlayer,
        allowSharedPlayers: sidesChange
          ? shared.length > 0
          : (body.allowSharedPlayers ?? undefined),
        hasEnded,
        // Whoever was picked at the crease belonged to the old sides.
        ...(sidesChange && { lineup: null, revision: { increment: 1 } }),
      },
    });
    if (!count)
      throw new HttpError(409, "Someone just scored on this match. Try again.");
    if (!sidesChange) return;
    await tx.matchTeam.deleteMany({ where: { matchId: id } });
    await tx.matchTeam.createMany({
      data: ids.map((teamId) => ({
        matchId: id,
        teamId,
        batFirst: teamId === batFirst,
        playerIds: rosters.get(teamId),
      })),
    });
  });
  return { ok: true };
}

/**
 * One scoring operation, by the same rules as the website's /api/matches/$id/sync:
 * replace every ball from `fromSeq` on and set the lineup, if the match is still
 * at `baseRevision`. Sending the same `opId` again does nothing.
 */
async function sync(req: AppRequest) {
  const { ownerId: userId, actorId } = await req.writeAccess();
  const id = req.id();
  const { opId, baseRevision, fromSeq, balls, lineup } =
    await req.body(syncBody);
  const { lastOpId, match } = await findAppMatch(id, userId);

  if (lastOpId === opId)
    return { revision: match.revision, hasEnded: match.hasEnded };
  if (match.revision !== baseRevision)
    throw new HttpError(409, "conflict", { revision: match.revision });
  if (match.teams.length !== 2)
    throw new HttpError(400, "Match needs two teams");

  if (fromSeq > match.ballEvents.length)
    throw new HttpError(400, "Gap in ball sequence");
  if (balls.some((b, i) => b.seq !== fromSeq + i))
    throw new HttpError(400, "Ball sequence is not contiguous");
  const named = [
    ...balls.flatMap((b) => [
      b.batsmanId,
      b.nonStrikerId,
      b.bowlerId,
      b.wicket?.playerOutId,
      b.wicket?.fielderId,
    ]),
    ...Object.values(lineup),
  ];
  const added = balls.map((b) => ({
    ...b,
    nonStrikerId: b.nonStrikerId ?? null,
    extra: b.extra ?? null,
    wicket: b.wicket ? normalizeWicket(b.wicket, b.bowlerId) : null,
  })) as Ball[];
  const log = [...match.ballEvents.slice(0, fromSeq), ...added];
  const teams = await admitPlayers(match.teams, userId, named, log);
  const state = replay(setupOf({ ...match, teams }), log);
  // Balls for an innings that can't be played yet would silently vanish from the score.
  if (log.some((b) => b.innings > state.current))
    throw new HttpError(400, "Ball is in an innings that isn't being played");

  const conflict = async () => {
    const now = await prisma.match.findUnique({
      where: { id },
      select: { revision: true },
    });
    return new HttpError(409, "conflict", {
      revision: now?.revision ?? baseRevision + 1,
    });
  };
  try {
    const saved = await prisma.$transaction(async (tx) => {
      // Compare-and-swap: matches nothing when another write got in first.
      const { count } = await tx.match.updateMany({
        where: { id, userId, revision: baseRevision },
        data: {
          revision: { increment: 1 },
          lastOpId: opId,
          scoredById: actorId,
          lineup,
          hasEnded: state.isOver,
          curTeam: state.current,
        },
      });
      if (!count) return false;
      await tx.ballEvent.deleteMany({
        where: { matchId: id, seq: { gte: fromSeq } },
      });
      if (added.length)
        await tx.ballEvent.createMany({
          data: added.map(({ wicket, ...b }) => ({
            userId,
            matchId: id,
            ...b,
            wicket: wicket && {
              kind: wicket.kind,
              playerOutId: wicket.playerOutId,
              fielderId: wicket.fielderId ?? null,
            },
          })),
        });
      return true;
    });
    if (!saved) throw await conflict();
  } catch (err) {
    // MongoDB stops the loser of two simultaneous writes. It's a conflict once the winner is in.
    if ((err as { code?: string }).code !== "P2034") throw err;
    const lost = await conflict();
    throw lost.body?.revision === baseRevision ? err : lost;
  }
  return { revision: baseRevision + 1, hasEnded: state.isOver };
}

/** Records from the matches since `from`, next to personal bests, which like profiles are from every match. */
function bestsSince(matches: SavedMatch[], except: string, from: string): string {
  const all = JSON.parse(appEngine.bests(matches, except));
  const since = JSON.parse(appEngine.bests(matches.filter((m) => m.createdAt >= from), except));
  return JSON.stringify({ ...since, playerScore: all.playerScore, playerFigures: all.playerFigures });
}

/**
 * What a match needs from the others: head-to-heads and the records to beat, from the matches since
 * `from`. `before` is what stood when it was played, since `thenFrom`, and `caps` goes on to `thenTo`.
 */
async function context(req: AppRequest) {
  const userId = await req.owner();
  const { match } = await findAppMatch(req.id(), userId);
  const roster = new Set(match.teams.flatMap((t) => t.playerIds));
  const from = req.moment("from")?.toISOString() ?? "";
  const thenFrom = req.moment("thenFrom")?.toISOString() ?? "";
  const thenTo = req.moment("thenTo")?.toISOString();
  const saved = await savedMatches({ userId, id: { not: match.id } });
  const recent = saved.filter((m) => m.createdAt >= from);
  const met = recent.flatMap((m) =>
    m.balls.filter((b) => b.innings < 2 && roster.has(b.batsmanId)),
  );
  // An old match is judged by the records that stood at the time.
  const earlier = saved.filter(
    (m) => m.createdAt < match.createdAt.toISOString(),
  );
  // Its own month or year decides the caps, however it went on after the match.
  const then = saved.filter(
    (m) => m.createdAt >= thenFrom && (!thenTo || m.createdAt < thenTo),
  );
  return (
    `{"pairs":${appEngine.pairs(met)},"bests":${bestsSince(saved, match.id, from)},` +
    `"before":${bestsSince(earlier, match.id, thenFrom)},"caps":${appEngine.caps(then)}}`
  );
}

async function rivalries(req: AppRequest) {
  const userId = await req.owner();
  const [player, batsmanId, bowlerId] = ["player", "batsman", "bowler"].map(
    (n) => req.queryId(n),
  );
  const [matches, players, rows] = await Promise.all([
    prisma.match.findMany({
      where: { userId, createdAt: req.dateRange() },
      select: { id: true, createdAt: true },
    }),
    prisma.player.findMany({
      where: { userId },
      select: { id: true, name: true },
    }),
    prisma.ballEvent.findMany({
      where: {
        userId,
        ...matchInningsOnly,
        ...(player && { OR: [{ batsmanId: player }, { bowlerId: player }] }),
        ...(batsmanId && { batsmanId }),
        ...(bowlerId && { bowlerId }),
      },
      select: { ...ballSelect, matchId: true },
    }),
  ]);
  const playedAt = new Map(matches.map((m) => [m.id, m.createdAt.getTime()]));
  // Most recent first, which is how the ball strips read.
  const balls = rows
    .filter((b) => playedAt.has(b.matchId))
    .sort(
      (a, b) =>
        playedAt.get(b.matchId)! - playedAt.get(a.matchId)! || b.seq - a.seq,
    );
  const names = Object.fromEntries(players.map((p) => [p.id, p.name]));
  return appEngine.rivalries(balls as (Ball & { matchId: string })[], names);
}

export const matchRoutes: AppRoute[] = [
  [
    "GET",
    "/matches",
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
        prisma.match.findMany({
          where,
          orderBy: { createdAt: req.query("sort") === "asc" ? "asc" : "desc" },
          ...req.paging(10),
          include: appMatchInclude,
        }),
        prisma.match.count({ where }),
      ]);
      const matches = await toAppMatches(rows);
      // Only when someone else scored it, so the owner can see who.
      const scorerIds = rows.flatMap((m) =>
        m.scoredById && m.scoredById !== userId ? [m.scoredById] : [],
      );
      const scorers = await prisma.user.findMany({
        where: { id: { in: [...new Set(scorerIds)] } },
        select: { id: true, name: true },
      });
      const firstName = new Map(
        scorers.map((u) => [u.id, u.name?.split(" ")[0] ?? null]),
      );
      return {
        count,
        matches: matches.map((m) => ({
          ...m,
          scoredByName: firstName.get(m.scoredById ?? "") ?? null,
        })),
      };
    },
  ],
  [
    "POST",
    "/matches",
    async (req) => {
      const { ownerId: userId, actorId } = await req.writeAccess();
      const body = await req.body(createBody);
      if (!body.teamIds.includes(body.batFirst))
        throw new HttpError(400, "Pick who bats first");
      await assertOwned("team", body.teamIds, userId);
      const rosters = await rostersOf(body.teamIds);
      const shared = sharedIn(rosters);
      if (shared.length && !body.allowSharedPlayers)
        throw new HttpError(400, SHARED);
      const { id } = await prisma.match.create({
        data: {
          userId,
          createdById: actorId,
          name: await createOrUpdateWithUniqueName(
            body.name,
            prisma.match,
            userId,
          ),
          overs: body.overs,
          allowSinglePlayer: body.allowSinglePlayer,
          allowSharedPlayers: shared.length > 0,
          matchTeams: {
            createMany: {
              data: body.teamIds.map((teamId) => ({
                teamId,
                batFirst: teamId === body.batFirst,
                playerIds: rosters.get(teamId),
              })),
            },
          },
        },
      });
      // The website warns before changing a team that has been in a match.
      await prisma.team.updateMany({
        where: { id: { in: body.teamIds } },
        data: { matchId: id },
      });
      return new Created({ id });
    },
  ],
  [
    "GET",
    "/matches/:id",
    async (req) => (await findAppMatch(req.id(), await req.owner())).match,
  ],
  [
    "GET",
    "/matches/:id/revision",
    async (req) => {
      const match = await prisma.match.findFirst({
        where: { id: req.id(), userId: await req.owner() },
        select: { revision: true, hasEnded: true },
      });
      if (!match) throw new HttpError(404, "Not found");
      return match;
    },
  ],
  ["PATCH", "/matches/:id", updateMatch],
  // Who is on each side of this match. Its teams take the same changes; matches already played don't.
  [
    "PATCH",
    "/matches/:id/squads",
    async (req) => {
      const { ownerId } = await req.writeAccess();
      const { teams } = await req.body(matchSquadsSchema);
      await saveMatchSquads(ownerId, req.id(), teams);
      return { ok: true };
    },
  ],
  [
    "DELETE",
    "/matches/:id",
    async (req) => {
      const { ownerId: userId } = await req.writeAccess();
      const id = req.id();
      if (
        !(await prisma.match.findFirst({
          where: { id, userId },
          select: { id: true },
        }))
      )
        throw new HttpError(404, "Not found");
      await prisma.$transaction([
        prisma.matchTeam.deleteMany({ where: { matchId: id } }),
        prisma.ballEvent.deleteMany({ where: { matchId: id } }),
        prisma.match.delete({ where: { id } }),
      ]);
      return { ok: true };
    },
  ],
  ["POST", "/matches/:id/sync", sync],
  ["GET", "/matches/:id/context", context],
  [
    "GET",
    "/caps",
    async (req) =>
      appEngine.caps(
        await savedMatches({
          userId: await req.owner(),
          createdAt: req.dateRange(),
        }),
      ),
  ],
  [
    "GET",
    "/records",
    async (req) => appEngine.records(await recordMatches(req)),
  ],
  [
    "GET",
    "/records/highlights",
    async (req) => {
      // Everything, unless the app asks for less. The engine takes a 32-bit number.
      const limit = Math.min(
        Math.max(Math.trunc(Number(req.query("limit"))) || ALL, 1),
        ALL,
      );
      return appEngine.highlights(await recordMatches(req), limit);
    },
  ],
  ["GET", "/rivalries", rivalries],
];
