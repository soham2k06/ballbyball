import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-f]{24}$/, "Invalid id");

export const ballSchema = z.object({
  seq: z.number().int().min(0),
  /** 0/1 for the match, 2+ for super overs. */
  innings: z.number().int().min(0).max(99),
  batsmanId: objectId,
  nonStrikerId: objectId.nullable().optional(),
  bowlerId: objectId,
  runs: z.number().int().min(0).max(9),
  extra: z.enum(["WIDE", "NO_BALL", "BYE"]).nullable().optional(),
  wicket: z
    .object({
      kind: z.enum([
        "BOWLED",
        "LBW",
        "CAUGHT",
        "CAUGHT_AND_BOWLED",
        "RUN_OUT",
        "STUMPED",
        "HIT_WICKET",
        "RETIRED_HURT",
      ]),
      playerOutId: objectId,
      fielderId: objectId.nullable().optional(),
    })
    .nullable()
    .optional(),
});

export const lineupSchema = z.object({
  strikerId: objectId.nullable(),
  nonStrikerId: objectId.nullable(),
  bowlerId: objectId.nullable(),
});

/**
 * One sync operation: "replace every ball from `fromSeq` onwards with `balls`
 * and set the lineup", applied only if the match is still at `baseRevision`.
 * Re-sending the same `opId` is a no-op (idempotent retries).
 */
export const syncRequestSchema = z.object({
  opId: z.string().min(8).max(64),
  baseRevision: z.number().int().min(0),
  fromSeq: z.number().int().min(0),
  balls: z.array(ballSchema).max(3000),
  lineup: lineupSchema,
});

export type SyncRequest = z.infer<typeof syncRequestSchema>;

export interface SyncResponse {
  revision: number;
  hasEnded: boolean;
}

export interface SyncConflict {
  error: "conflict";
  revision: number;
}

/** Poll response for live (shared) viewers. */
export interface RevisionResponse {
  revision: number;
  hasEnded: boolean;
}
