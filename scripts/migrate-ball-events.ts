/**
 * One-off migration: legacy string ball events -> structured ball events.
 *
 *   npx tsx scripts/migrate-ball-events.ts --db ballbyball-dev            # dry run + verification
 *   npx tsx scripts/migrate-ball-events.ts --db ballbyball-dev --apply    # backup, migrate, re-verify
 *
 * Writing to the production database additionally requires --prod.
 * Safe to re-run: matches that are already migrated are skipped.
 *
 * Verification: for every match, stats computed by the frozen legacy functions
 * are compared with stats from the new engine. The only differences allowed are
 * the intentional rule fixes, which are computed independently from the legacy
 * strings (byes, wide runs, retired hurt, hit wicket, leaked runs). Anything
 * else aborts the migration.
 */
import { MongoClient, ObjectId, type Document } from "mongodb";

import {
  battingLine,
  bowlingLine,
  currentInnings,
  fieldingLine,
  inningsTotals,
  normalizeLineup,
  replay,
  type Ball,
  type Lineup,
  type MatchSetup,
  type TeamSetup,
} from "../lib/scoring";
import {
  convertLegacyMatch,
  repairLegacyEvents,
  type LegacyIssue,
  type LegacyRepair,
} from "../lib/scoring/legacy";

import {
  legacyFielding,
  legacyGetScore,
} from "./legacy-calc";

// ------------------------------------------------------------------ args
const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(`--${name}`);
const opt = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const dbName = opt("db");
const apply = flag("apply");
/** Re-run conversion from a backup collection and compare with what is stored (no writes). */
const verifyStoredFrom = opt("verify-stored-from");
if (!dbName) throw new Error("--db <name> is required");
if (dbName === "ballbyball" && apply && !flag("prod"))
  throw new Error("Refusing to write to production without --prod");

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL not set");

// ------------------------------------------------------------------ helpers
const str = (id: unknown) => (id ? String(id) : "");

interface Diff {
  matchId: string;
  what: string;
  legacy: number;
  expected: number;
  actual: number;
}

const legacyKind = (type: string) =>
  type.startsWith("-1_") ? Number(type.split("_")[1]) : null;
const legacyLeaked = (type: string) => {
  const k = legacyKind(type);
  const r = Number(type.split("_")[3] ?? 0) || 0;
  return k !== null && k !== 5 && r > 0 ? r : 0;
};
const legacyWideRuns = (type: string) =>
  /^-2\d$/.test(type) ? Number(type[2]) : 0;
const legacyByes = (type: string) => (/^-5\d$/.test(type) ? Number(type[2]) : 0);

type LegacyDoc = { _id: ObjectId; type: string; batsmanId: ObjectId; bowlerId: ObjectId; userId: string };

/** Compares legacy stats with new-engine stats; returns unexpected differences. */
function verifyMatch(
  matchId: string,
  legacy: { type: string; batsmanId: string; bowlerId: string }[],
  balls: Ball[],
  teams: [TeamSetup, TeamSetup],
): { diffs: Diff[]; changes: Record<string, number> } {
  const diffs: Diff[] = [];
  const changes: Record<string, number> = {};
  const note = (k: string, n: number) => n && (changes[k] = (changes[k] ?? 0) + n);
  const check = (what: string, legacyVal: number, delta: number, actual: number) => {
    const expected = legacyVal + delta;
    if (expected !== actual) diffs.push({ matchId, what, legacy: legacyVal, expected, actual });
  };

  const L = legacy;

  // Team totals per innings (legacy grouped by roster, new by innings field).
  // Skipped when a player is in both teams: the old code counted them twice.
  const shared = teams[0].playerIds.some((id) => teams[1].playerIds.includes(id));
  if (!shared) teams.forEach((team, i) => {
    const legacyTypes = L.filter((e) => team.playerIds.includes(e.batsmanId));
    const types = legacyTypes.map((e) => e.type);
    const old = legacyGetScore({ balls: types });
    const now = inningsTotals(balls.filter((b) => b.innings === i));
    const leaked = types.reduce((a, t) => a + legacyLeaked(t), 0);
    const retired = types.filter((t) => legacyKind(t) === 8).length;
    note("leaked runs removed", leaked);
    note("retired hurt no longer a wicket", retired);
    check(`innings ${i} runs`, old.runs, -leaked, now.runs);
    check(`innings ${i} wickets`, old.wickets, -retired, now.wickets);
    check(`innings ${i} balls`, old.totalBalls, 0, now.legalBalls);
  });

  const players = Array.from(new Set([...L.map((e) => e.batsmanId), ...L.map((e) => e.bowlerId)]));
  for (const p of players) {
    const bat = L.filter((e) => e.batsmanId === p).map((e) => e.type);
    if (bat.length) {
      const old = legacyGetScore({ balls: bat, forBatsman: true });
      const now = battingLine(balls, p);
      const wide = bat.reduce((a, t) => a + legacyWideRuns(t), 0);
      const leaked = bat.reduce((a, t) => a + legacyLeaked(t), 0);
      const retired = bat.filter((t) => legacyKind(t) === 8).length;
      note("wide runs no longer credited to batsman", wide);
      check(`bat runs ${p}`, old.runs, -wide - leaked, now.runs);
      check(`bat balls ${p}`, old.totalBalls, 0, now.balls);
      const dismissals = balls.filter(
        (b) => b.wicket && b.wicket.kind !== "RETIRED_HURT" && b.wicket.playerOutId === p,
      ).length;
      check(`bat outs ${p}`, old.wickets, -retired, dismissals);
    }
    const bowl = L.filter((e) => e.bowlerId === p).map((e) => e.type);
    if (bowl.length) {
      const old = legacyGetScore({ balls: bowl, forBowler: true });
      const now = bowlingLine(balls, p);
      const byes = bowl.reduce((a, t) => a + legacyByes(t), 0);
      const leaked = bowl.reduce((a, t) => a + legacyLeaked(t), 0);
      const hitWkt = bowl.filter((t) => legacyKind(t) === 7).length;
      note("byes no longer charged to bowler", byes);
      note("hit wicket now credited to bowler", hitWkt);
      check(`bowl runs ${p}`, old.runs, -byes - leaked, now.runs);
      check(`bowl balls ${p}`, old.totalBalls, 0, now.balls);
      check(`bowl wickets ${p}`, old.wickets, hitWkt, now.wickets);
    }
    const oldF = legacyFielding(L, p);
    const newF = fieldingLine(balls, p);
    check(`catches ${p}`, oldF.catches, 0, newF.catches);
    check(`run outs ${p}`, oldF.runOuts, 0, newF.runOuts);
    check(`stumpings ${p}`, oldF.stumpings, 0, newF.stumpings);
  }
  return { diffs, changes };
}

function legacyLineup(match: Document, setup: MatchSetup, balls: Ball[]): Lineup {
  const state = replay(setup, balls);
  const cur: { id: unknown; type: string }[] = (match.curPlayers ?? []).filter(Boolean);
  const batsmen = cur.filter((p) => p.type === "batsman").map((p) => str(p.id));
  const bowler = cur.find((p) => p.type === "bowler");
  const strikerId = batsmen[match.strikeIndex ?? 0] ?? batsmen[0] ?? null;
  const nonStrikerId = batsmen.find((id) => id !== strikerId) ?? null;

  const inn = currentInnings(state);
  const okBat = (id: string | null) =>
    id && inn.battingTeam.playerIds.includes(id) && !inn.outIds.includes(id) ? id : null;
  const bowlerId = bowler && inn.bowlingTeam.playerIds.includes(str(bowler.id)) ? str(bowler.id) : null;
  return normalizeLineup(state, {
    strikerId: okBat(strikerId),
    nonStrikerId: okBat(nonStrikerId),
    bowlerId,
  });
}

const toDoc = (b: Ball, userId: string, matchId: ObjectId) => ({
  userId,
  matchId,
  seq: b.seq,
  innings: b.innings,
  batsmanId: new ObjectId(b.batsmanId),
  nonStrikerId: b.nonStrikerId ? new ObjectId(b.nonStrikerId) : null,
  bowlerId: new ObjectId(b.bowlerId),
  runs: b.runs,
  extra: b.extra ?? null,
  wicket: b.wicket
    ? {
        kind: b.wicket.kind,
        playerOutId: new ObjectId(b.wicket.playerOutId),
        fielderId: b.wicket.fielderId ? new ObjectId(b.wicket.fielderId) : null,
      }
    : null,
});

/** Field-order independent representation used for read-back comparison. */
const canonical = (b: Ball) =>
  JSON.stringify([
    b.seq,
    b.innings,
    b.batsmanId,
    b.nonStrikerId ?? null,
    b.bowlerId,
    b.runs,
    b.extra ?? null,
    b.wicket ? [b.wicket.kind, b.wicket.playerOutId, b.wicket.fielderId ?? null] : null,
  ]);

const fromDoc = (d: Document): Ball => ({
  seq: d.seq,
  innings: d.innings,
  batsmanId: str(d.batsmanId),
  nonStrikerId: d.nonStrikerId ? str(d.nonStrikerId) : null,
  bowlerId: str(d.bowlerId),
  runs: d.runs,
  extra: d.extra ?? null,
  wicket: d.wicket
    ? {
        kind: d.wicket.kind,
        playerOutId: str(d.wicket.playerOutId),
        fielderId: d.wicket.fielderId ? str(d.wicket.fielderId) : null,
      }
    : null,
});

// ------------------------------------------------------------------ main
async function main() {
  const client = new MongoClient(url!);
  await client.connect();
  const db = client.db(dbName);
  console.log(`Database: ${dbName} | mode: ${apply ? "APPLY" : "dry run"}`);

  const [matches, matchTeams, teamPlayers, legacyEvents] = await Promise.all([
    db
      .collection(verifyStoredFrom ? verifyStoredFrom.replace("ballEvents", "matches") : "matches")
      .find()
      .toArray(),
    db.collection("matchTeams").find().sort({ _id: 1 }).toArray(),
    db.collection("teamPlayers").find().toArray(),
    db
      .collection<LegacyDoc>(verifyStoredFrom ?? "ballEvents")
      .find({ type: { $exists: true } })
      .sort({ _id: 1 })
      .toArray(),
  ]);
  const teams = await db.collection("teams").find().toArray();
  const teamName = new Map(teams.map((t) => [str(t._id), t.name as string]));
  const playersOf = (teamId: string) =>
    teamPlayers.filter((tp) => str(tp.teamId) === teamId).map((tp) => str(tp.playerId));

  const eventsByMatch = new Map<string, LegacyDoc[]>();
  for (const e of legacyEvents) {
    const k = str((e as Document).matchId);
    if (!eventsByMatch.has(k)) eventsByMatch.set(k, []);
    eventsByMatch.get(k)!.push(e);
  }

  const allDiffs: Diff[] = [];
  const allIssues: (LegacyIssue & { matchId: string })[] = [];
  const allRepairs: (LegacyRepair & { matchId: string; matchName: string })[] = [];
  const sharedPlayers: string[] = [];
  const totals: Record<string, number> = {};
  const endedMismatch: string[] = [];
  const curTeamMismatch: string[] = [];
  const plans: { match: Document; balls: Ball[]; lineup: Lineup; curTeam: number; userId: string }[] = [];
  let skipped = 0;

  for (const match of matches) {
    const id = str(match._id);
    const legacy = eventsByMatch.get(id) ?? [];
    if (!verifyStoredFrom && match.revision !== undefined && legacy.length === 0) {
      skipped++;
      continue; // already migrated
    }
    const mts = matchTeams
      .filter((mt) => str(mt.matchId) === id)
      .sort((a, b) => Number(!!b.batFirst) - Number(!!a.batFirst));
    if (mts.length !== 2) {
      allIssues.push({ matchId: id, index: -1, type: "", issue: `match has ${mts.length} teams` });
      continue;
    }
    const setupTeams = mts.map((mt) => ({
      id: str(mt.teamId),
      name: teamName.get(str(mt.teamId)) ?? "",
      playerIds: playersOf(str(mt.teamId)),
    })) as [TeamSetup, TeamSetup];
    const setup: MatchSetup = {
      overs: match.overs,
      allowSinglePlayer: !!match.allowSinglePlayer,
      teams: setupTeams,
    };

    const raw = legacy.map((e) => ({
      type: e.type,
      batsmanId: str(e.batsmanId),
      bowlerId: str(e.bowlerId),
    }));
    const { events: repaired, repairs } = repairLegacyEvents(raw, setupTeams);
    repairs.forEach((r) => allRepairs.push({ ...r, matchId: id, matchName: match.name }));
    if (setupTeams[0].playerIds.some((p) => setupTeams[1].playerIds.includes(p)))
      sharedPlayers.push(`${id} "${match.name}"`);

    const { balls, issues } = convertLegacyMatch(repaired, setupTeams);
    issues.forEach((i) => allIssues.push({ ...i, matchId: id }));

    // Verified against the repaired legacy events (repairs are listed separately).
    const { diffs, changes } = verifyMatch(id, repaired, balls, setupTeams);
    allDiffs.push(...diffs);
    for (const [k, v] of Object.entries(changes)) totals[k] = (totals[k] ?? 0) + v;

    const state = replay(setup, balls);
    if (state.isOver !== !!match.hasEnded)
      endedMismatch.push(`${id} "${match.name}" stored hasEnded=${!!match.hasEnded}, engine isOver=${state.isOver}`);
    if (state.current !== (match.curTeam ?? 0) && !match.hasEnded)
      curTeamMismatch.push(`${id} "${match.name}" stored curTeam=${match.curTeam}, engine=${state.current}`);

    plans.push({
      match,
      balls,
      lineup: legacyLineup(match, setup, balls),
      curTeam: state.current,
      userId: legacy[0]?.userId ?? match.userId,
    });
  }

  console.log(`\nMatches to migrate: ${plans.length} (already migrated: ${skipped})`);
  console.log(`Legacy events: ${legacyEvents.length} -> new entries: ${plans.reduce((a, p) => a + p.balls.length, 0)}`);
  console.log("\nIntentional rule fixes applied (totals across all matches):");
  for (const [k, v] of Object.entries(totals)) console.log(`  ${k}: ${v}`);
  console.log(`\nRepaired dismissals from the old fielder-dialog bug (${allRepairs.length}):`);
  for (const r of allRepairs)
    console.log(`  ${r.matchId} "${r.matchName}" #${r.index} ${r.type.replace(/[0-9a-f]{24}/, "<fielder>")}: ${r.reason}: ${r.from.slice(-4)} -> ${r.to?.slice(-4) ?? "unchanged"}`);
  console.log(`\nMatches with players in both teams (team totals not compared) (${sharedPlayers.length}):`);
  sharedPlayers.forEach((m) => console.log(`  ${m}`));
  const notes = allIssues.filter((i) => !i.issue.startsWith("innings ambiguous"));
  const ambiguous = allIssues.length - notes.length;
  console.log(`\nEvents with ambiguous innings (kept previous innings): ${ambiguous}`);
  console.log(`Other conversion notes (${notes.length}):`);
  for (const i of notes) console.log(`  match ${i.matchId} #${i.index} "${i.type.replace(/[0-9a-f]{24}/, "<fielder>")}": ${i.issue}`);
  console.log(`\nhasEnded vs engine (${endedMismatch.length}) — stored value is kept:`);
  endedMismatch.forEach((m) => console.log(`  ${m}`));
  console.log(`\ncurTeam vs engine for in-progress matches (${curTeamMismatch.length}):`);
  curTeamMismatch.forEach((m) => console.log(`  ${m}`));
  console.log(`\nUNEXPECTED stat differences: ${allDiffs.length}`);
  allDiffs.slice(0, 50).forEach((d) => console.log(`  ${d.matchId} ${d.what}: legacy ${d.legacy}, expected ${d.expected}, got ${d.actual}`));

  if (allDiffs.length) {
    await client.close();
    throw new Error("Verification failed; nothing was written.");
  }
  if (verifyStoredFrom) {
    await readBack(db, plans);
    await client.close();
    return;
  }
  if (!apply) {
    await client.close();
    console.log("\nDry run OK. Re-run with --apply to write.");
    return;
  }

  // ---------------------------------------------------------------- apply
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
  for (const name of ["ballEvents", "matches"]) {
    const backup = `${name}_legacy_backup_${stamp}`;
    const docs = await db.collection(name).find().toArray();
    if (docs.length) await db.collection(backup).insertMany(docs);
    console.log(`Backed up ${docs.length} ${name} -> ${backup}`);
  }

  let done = 0;
  for (const { match, balls, lineup, curTeam, userId } of plans) {
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        await db.collection("ballEvents").deleteMany({ matchId: match._id }, { session });
        if (balls.length)
          await db
            .collection("ballEvents")
            .insertMany(balls.map((b) => toDoc(b, userId, match._id)), { session });
        await db.collection("matches").updateOne(
          { _id: match._id },
          {
            $set: {
              lineup: {
                strikerId: lineup.strikerId ? new ObjectId(lineup.strikerId) : null,
                nonStrikerId: lineup.nonStrikerId ? new ObjectId(lineup.nonStrikerId) : null,
                bowlerId: lineup.bowlerId ? new ObjectId(lineup.bowlerId) : null,
              },
              curTeam,
              revision: 0,
              lastOpId: null,
            },
            $unset: { curPlayers: "", strikeIndex: "" },
          },
          { session },
        );
      });
      done++;
    } finally {
      await session.endSession();
    }
  }
  console.log(`Migrated ${done} matches.`);

  await readBack(db, plans);
  await client.close();
}

/** Re-reads every migrated match from the database and compares it with the computed balls. */
async function readBack(
  db: ReturnType<MongoClient["db"]>,
  plans: { match: Document; balls: Ball[]; lineup: Lineup }[],
) {
  let mismatched = 0;
  let checked = 0;
  for (const { match, balls, lineup } of plans) {
    const stored = (
      await db.collection("ballEvents").find({ matchId: match._id }).sort({ seq: 1 }).toArray()
    ).map(fromDoc);
    const m = await db.collection("matches").findOne({ _id: match._id });
    const storedLineup = [m?.lineup?.strikerId, m?.lineup?.nonStrikerId, m?.lineup?.bowlerId].map((x) => (x ? str(x) : null));
    const problems = [
      stored.map(canonical).join() !== balls.map(canonical).join() && "balls",
      JSON.stringify(storedLineup) !==
        JSON.stringify([lineup.strikerId, lineup.nonStrikerId, lineup.bowlerId]) && "lineup",
      m?.revision !== 0 && "revision",
      m?.curPlayers !== undefined && "curPlayers not removed",
    ].filter(Boolean);
    checked += stored.length;
    if (problems.length) {
      mismatched++;
      console.log(`  read-back mismatch in match ${str(match._id)}: ${problems.join(", ")}`);
    }
  }
  const leftovers = await db.collection("ballEvents").countDocuments({ type: { $exists: true } });
  console.log(`Read-back: ${plans.length} matches, ${checked} entries checked, ${mismatched} mismatched, ${leftovers} legacy docs left.`);
  if (mismatched || leftovers) throw new Error("Post-migration check failed");
  console.log("Stored data matches the verified conversion.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
