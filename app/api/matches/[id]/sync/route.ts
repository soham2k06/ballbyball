import { NextRequest, NextResponse } from "next/server";

import { Prisma } from "@prisma/client";

import prisma from "@/lib/db/prisma";
import { replay, type Ball } from "@/lib/scoring";
import { errorResponse, HttpError } from "@/lib/server/http";
import { findMatch, setupOf } from "@/lib/server/match";
import { getValidatedUser } from "@/lib/utils";
import { syncRequestSchema, type SyncResponse } from "@/lib/validation/sync";

type Params = { params: Promise<{ id: string }> };

const conflict = (revision: number) =>
  new HttpError(409, "conflict", { revision });

/**
 * Applies one scoring operation: replace every ball from `fromSeq` onwards and
 * set the lineup, if (and only if) the match is still at `baseRevision`.
 * Idempotent per `opId`, atomic per request.
 */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const userId = await getValidatedUser();
    const { id } = await params;
    const parsed = syncRequestSchema.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, "Invalid input");
    const { opId, baseRevision, fromSeq, balls, lineup } = parsed.data;

    const match = await findMatch(id, userId);
    if (!match) throw new HttpError(404, "Not found");

    // A retry of an operation that was already applied.
    if (match.lastOpId === opId)
      return NextResponse.json<SyncResponse>({ revision: match.revision, hasEnded: match.hasEnded });
    if (match.revision !== baseRevision) throw conflict(match.revision);

    // Validate the resulting log.
    if (fromSeq > match.ballEvents.length) throw new HttpError(400, "Gap in ball sequence");
    balls.forEach((b, i) => {
      if (b.seq !== fromSeq + i) throw new HttpError(400, "Ball sequence is not contiguous");
    });
    const players = new Set(match.teams.flatMap((t) => t.playerIds));
    const known = (pid?: string | null) => !pid || players.has(pid);
    for (const b of balls)
      if (
        !known(b.batsmanId) ||
        !known(b.bowlerId) ||
        !known(b.nonStrikerId) ||
        !known(b.wicket?.playerOutId) ||
        !known(b.wicket?.fielderId)
      )
        throw new HttpError(400, "Unknown player in ball");
    for (const pid of [lineup.strikerId, lineup.nonStrikerId, lineup.bowlerId])
      if (!known(pid)) throw new HttpError(400, "Unknown player in lineup");

    const log: Ball[] = [...match.ballEvents.slice(0, fromSeq), ...(balls as Ball[])];
    const state = replay(setupOf(match), log);

    await prisma.$transaction(async (tx) => {
      // Compare-and-swap on the revision: fails if another write got in first.
      const { count } = await tx.match.updateMany({
        where: { id, userId, revision: baseRevision },
        data: {
          revision: { increment: 1 },
          lastOpId: opId,
          lineup,
          hasEnded: state.isOver,
          curTeam: state.current,
        },
      });
      if (count !== 1) throw conflict(baseRevision + 1);

      await tx.ballEvent.deleteMany({ where: { matchId: id, seq: { gte: fromSeq } } });
      if (balls.length)
        await tx.ballEvent.createMany({
          data: balls.map((b) => ({
            userId,
            matchId: id,
            seq: b.seq,
            innings: b.innings,
            batsmanId: b.batsmanId,
            nonStrikerId: b.nonStrikerId ?? null,
            bowlerId: b.bowlerId,
            runs: b.runs,
            extra: b.extra ?? null,
            wicket: b.wicket
              ? { kind: b.wicket.kind, playerOutId: b.wicket.playerOutId, fielderId: b.wicket.fielderId ?? null }
              : null,
          })),
        });
    });

    return NextResponse.json<SyncResponse>({ revision: baseRevision + 1, hasEnded: state.isOver });
  } catch (err) {
    // Concurrent transactions on the same match: let the client retry/resolve.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2034")
      return NextResponse.json({ error: "Write conflict, retry" }, { status: 503 });
    if (err instanceof HttpError && err.status === 409) {
      const current = await prisma.match
        .findUnique({ where: { id: (await params).id }, select: { revision: true } })
        .catch(() => null);
      return NextResponse.json(
        { error: "conflict", revision: current?.revision ?? err.body?.revision },
        { status: 409 },
      );
    }
    return errorResponse(err);
  }
}
