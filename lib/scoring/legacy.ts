// Converts the legacy string encoding of ball events ("4", "-21", "-1_5_<id>_2", ...)
// into structured balls. Used by the one-off data migration and its tests.

import type { Ball, Extra, TeamSetup, WicketKind } from "./types";

export interface LegacyEvent {
  type: string;
  batsmanId: string;
  bowlerId: string;
}

export interface LegacyIssue {
  index: number;
  type: string;
  issue: string;
}

const LEGACY_WICKETS: Record<string, WicketKind> = {
  "1": "BOWLED",
  "2": "LBW",
  "3": "CAUGHT",
  "4": "CAUGHT_AND_BOWLED",
  "5": "RUN_OUT",
  "6": "STUMPED",
  "7": "HIT_WICKET",
  "8": "RETIRED_HURT",
};

const LEGACY_EXTRAS: Record<string, Extra> = {
  "-2": "WIDE",
  "-3": "NO_BALL",
  "-5": "BYE",
};

type Parsed = Pick<Ball, "runs" | "extra" | "wicket">;

/** Parses one legacy type string. `batsmanId` is the dismissed player for wickets. */
export function parseLegacyType(
  type: string,
  batsmanId: string,
  issues?: (issue: string) => void,
): Parsed {
  if (/^\d$/.test(type)) return { runs: Number(type), extra: null, wicket: null };

  const extraMatch = /^(-[235])(\d)$/.exec(type);
  if (extraMatch)
    return {
      runs: Number(extraMatch[2]),
      extra: LEGACY_EXTRAS[extraMatch[1]],
      wicket: null,
    };

  if (type === "-1")
    return { runs: 0, extra: null, wicket: { kind: "BOWLED", playerOutId: batsmanId, fielderId: null } };

  const w = /^-1_(\d)(?:_([0-9a-f]{24}))?(?:_(\d+|undefined))?$/.exec(type);
  if (w) {
    const kind = LEGACY_WICKETS[w[1]];
    if (!kind) throw new Error(`Unknown legacy wicket type: ${type}`);
    let runs = w[3] && w[3] !== "undefined" ? Number(w[3]) : 0;
    const fielderId = w[2] ?? null;
    if (runs > 0 && kind !== "RUN_OUT") {
      // Bug in the old fielder dialog: runs from a previous run out leaked
      // into later catches/stumpings. Runs can't be scored on those dismissals.
      issues?.(`dropped ${runs} leaked run(s) on ${kind}`);
      runs = 0;
    }
    const needsFielder = kind === "CAUGHT" || kind === "RUN_OUT" || kind === "STUMPED";
    if (needsFielder && !fielderId) issues?.(`${kind} without fielder`);
    return {
      runs,
      extra: null,
      wicket: { kind, playerOutId: batsmanId, fielderId: needsFielder ? fielderId : null },
    };
  }

  throw new Error(`Unparseable legacy ball type: ${type}`);
}

/**
 * Decides which innings a legacy event belongs to, the same way the old app
 * grouped balls: by the batsman's team. When the batsman is in both teams or in
 * neither (roster edited later), the bowler decides, then the previous event.
 */
export function inningsOf(
  e: Pick<LegacyEvent, "batsmanId" | "bowlerId">,
  teams: [TeamSetup, TeamSetup],
  previous: number,
): { innings: number; ambiguous: boolean } {
  const bat0 = teams[0].playerIds.includes(e.batsmanId);
  const bat1 = teams[1].playerIds.includes(e.batsmanId);
  if (bat0 !== bat1) return { innings: bat0 ? 0 : 1, ambiguous: false };
  const bowl0 = teams[0].playerIds.includes(e.bowlerId);
  const bowl1 = teams[1].playerIds.includes(e.bowlerId);
  if (bowl0 !== bowl1) return { innings: bowl1 ? 0 : 1, ambiguous: false };
  return { innings: previous, ambiguous: true };
}

export interface LegacyRepair {
  index: number;
  type: string;
  from: string;
  to: string | null;
  reason: string;
}

/**
 * The old fielder dialog kept the previously run-out batsman selected, so later
 * dismissals could be recorded against a player who was already out. For each
 * such wicket, the real victim is looked for in the innings being played at that
 * point (the previous ball's innings): if exactly one player of that side had
 * batted, is not out, and never faces another ball in that innings, it's them.
 * Otherwise the event is left exactly as it was.
 */
export function repairLegacyEvents(
  events: LegacyEvent[],
  teams: [TeamSetup, TeamSetup],
): { events: LegacyEvent[]; repairs: LegacyRepair[] } {
  const out = events.map((e) => ({ ...e }));
  const repairs: LegacyRepair[] = [];
  let prev = 0;
  const innings = out.map((e) => (prev = inningsOf(e, teams, prev).innings));
  const dismissed = new Set<string>();

  out.forEach((e, i) => {
    const isDismissal = e.type.startsWith("-1") && !e.type.startsWith("-1_8");
    if (!isDismissal) return;
    if (dismissed.has(e.batsmanId)) {
      const ctx = i > 0 ? innings[i - 1] : innings[i];
      const battingTeam = teams[ctx];
      const idx = (j: number) => innings[j] === ctx;
      const before = new Set(out.slice(0, i).filter((_, j) => idx(j)).map((x) => x.batsmanId));
      const after = new Set(
        out.slice(i + 1).filter((_, j) => idx(i + 1 + j)).map((x) => x.batsmanId),
      );
      const candidates = Array.from(before).filter(
        (id) => battingTeam.playerIds.includes(id) && !dismissed.has(id) && !after.has(id),
      );
      if (candidates.length === 1) {
        repairs.push({ index: i, type: e.type, from: e.batsmanId, to: candidates[0], reason: "batsman was already out" });
        e.batsmanId = candidates[0];
        innings[i] = ctx;
      } else {
        repairs.push({
          index: i,
          type: e.type,
          from: e.batsmanId,
          to: null,
          reason: `batsman was already out; ${candidates.length} candidates, left as is`,
        });
      }
    }
    dismissed.add(e.batsmanId);
  });

  return { events: out, repairs };
}

/**
 * Converts the ordered legacy events of one match. A legacy "retired hurt" was
 * recorded as a delivery, so it becomes a dot ball followed by a retirement entry
 * (ball counts are preserved, but it no longer counts as a wicket).
 */
export function convertLegacyMatch(
  events: LegacyEvent[],
  teams: [TeamSetup, TeamSetup],
): { balls: Ball[]; issues: LegacyIssue[] } {
  const balls: Ball[] = [];
  const issues: LegacyIssue[] = [];
  let innings = 0;

  events.forEach((e, index) => {
    const report = (issue: string) => issues.push({ index, type: e.type, issue });
    const res = inningsOf(e, teams, innings);
    if (res.ambiguous) report(`innings ambiguous, assumed ${res.innings}`);
    if (res.innings < innings) report("innings went backwards");
    innings = res.innings;

    const parsed = parseLegacyType(e.type, e.batsmanId, report);
    const base = {
      innings,
      batsmanId: e.batsmanId,
      nonStrikerId: null,
      bowlerId: e.bowlerId,
    };

    if (parsed.wicket?.kind === "RETIRED_HURT") {
      balls.push({ ...base, seq: balls.length, runs: 0, extra: null, wicket: null });
      balls.push({ ...base, seq: balls.length, runs: 0, extra: null, wicket: parsed.wicket });
      return;
    }
    balls.push({ ...base, seq: balls.length, ...parsed });
  });

  return { balls, issues };
}
