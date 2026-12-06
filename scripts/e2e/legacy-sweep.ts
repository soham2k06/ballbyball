// Loads every match and every player's stats through the API and replays them
// with the engine, to make sure all (migrated) data is readable and consistent.
//
//   E2E_BASE=http://localhost:3100 npx tsx scripts/e2e/legacy-sweep.ts <sessionFile>
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { pending, replay, resultOf, type MatchSetup } from "../../lib/scoring";

const BASE = process.env.E2E_BASE ?? "http://localhost:3100";
const { token } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const headers = { cookie: `authjs.session-token=${token}` };

async function get(path: string) {
  const t = Date.now();
  const res = await fetch(`${BASE}${path}`, { headers });
  const json = await res.json();
  return { status: res.status, json, ms: Date.now() - t };
}

async function main() {
  const list = await get("/api/matches?pageSize=1000");
  assert.equal(list.status, 200);
  const ids: string[] = list.json.matches.map((m: { id: string }) => m.id);
  console.log(`matches: ${ids.length} (list ${list.ms}ms)`);

  const stats = { inProgress: 0, needsSelection: 0, endedMismatch: 0, balls: 0, slowest: 0 };
  for (const id of ids) {
    const { status, json: m, ms } = await get(`/api/matches/${id}`);
    assert.equal(status, 200, `match ${id}`);
    stats.slowest = Math.max(stats.slowest, ms);
    m.ballEvents.forEach((b: { seq: number }, i: number) => assert.equal(b.seq, i, `seq gap in ${id}`));
    stats.balls += m.ballEvents.length;
    if (m.teams.length !== 2) continue;
    const setup: MatchSetup = {
      overs: m.overs,
      allowSinglePlayer: m.allowSinglePlayer,
      teams: [0, 1].map((i) => ({ id: m.teams[i].id, name: m.teams[i].name, playerIds: m.teams[i].playerIds })) as MatchSetup["teams"],
    };
    const state = replay(setup, m.ballEvents);
    if (state.isOver !== m.hasEnded) stats.endedMismatch++;
    if (m.hasEnded) assert.ok(resultOf(state, true), `result for ${id}`);
    if (!state.isOver && !m.hasEnded) {
      stats.inProgress++;
      const p = pending(state, m.lineup ?? { strikerId: null, nonStrikerId: null, bowlerId: null });
      if (!p.canScore) stats.needsSelection++;
    }
  }
  console.log(`  all loaded & replayed: ${stats.balls} entries, slowest ${stats.slowest}ms`);
  console.log(`  in progress: ${stats.inProgress} (${stats.needsSelection} will ask for players first)`);
  console.log(`  stored "ended" differs from engine: ${stats.endedMismatch} (shown as ended; scorer can resume)`);

  const players = await get("/api/players?pageSize=1000");
  assert.equal(players.status, 200);
  let slow = 0;
  for (const p of players.json.players) {
    const s = await get(`/api/players/stats/${p.id}`);
    const pm = await get(`/api/players/matches/${p.id}`);
    assert.equal(s.status, 200, `stats ${p.name}`);
    assert.equal(pm.status, 200, `matches ${p.name}`);
    assert.ok(s.json.batting.runs >= 0 && Number.isFinite(s.json.bowling.economy));
    slow = Math.max(slow, s.ms, pm.ms);
  }
  console.log(`players: ${players.json.players.length} stats + match lists OK (slowest ${slow}ms)`);

  for (const path of ["/api/players/records?matches=all", "/api/players/records?matches=5", "/api/rivalries?all=true"]) {
    const r = await get(path);
    assert.equal(r.status, 200, path);
    console.log(`${path}: ${r.json.length} rows (${r.ms}ms)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
