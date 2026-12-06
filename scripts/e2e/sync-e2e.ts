// End-to-end test of scoring + sync against a running server and the DEV database.
//
//   npx tsx --env-file=.env scripts/e2e/session.mts create /tmp/s.json
//   E2E_BASE=http://localhost:3100 npx tsx scripts/e2e/sync-e2e.ts /tmp/s.json
//   npx tsx --env-file=.env scripts/e2e/session.mts delete /tmp/s.json
//
// Creates its own players / teams / match (prefixed "E2E <run>") and removes them at the end.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  addBall,
  careerBatting,
  careerBowling,
  lastOverBowler,
  pending,
  replay,
  retire,
  selectBatsmen,
  selectBowler,
  swapStrike,
  undo,
  type BallInput,
  type MatchSetup,
  type RecordBall,
  type ScorerData,
} from "../../lib/scoring";
import { httpTransport } from "../../lib/sync/http-transport";
import { MatchSync, sameData, type KeyValueStorage, type Transport } from "../../lib/sync/match-sync";

const BASE = process.env.E2E_BASE ?? "http://localhost:3100";
const { token } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const headers = { cookie: `authjs.session-token=${token}` };
const run = `E2E ${Date.now().toString(36)}`;

let passed = 0;
const step = async (name: string, fn: () => Promise<void>) => {
  const t = Date.now();
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name} (${Date.now() - t}ms)`);
  } catch (err) {
    console.log(`  ✗ ${name}`);
    throw err;
  }
};

async function api<T = any>(method: string, path: string, body?: unknown): Promise<{ status: number; json: T }> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { ...headers, ...(body !== undefined && { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json: any = text;
  try {
    json = JSON.parse(text);
  } catch {
    /* not json */
  }
  return { status: res.status, json };
}

class MemoryStorage implements KeyValueStorage {
  map = new Map<string, string>();
  getItem = (k: string) => this.map.get(k) ?? null;
  setItem = (k: string, v: string) => void this.map.set(k, v);
  removeItem = (k: string) => void this.map.delete(k);
}

/** Transport whose network can be switched off. */
function flaky(inner: Transport) {
  const ctl = { online: true, sends: 0 };
  const t: Transport = {
    send: async (req) => {
      ctl.sends++;
      if (!ctl.online) return { ok: false, kind: "network" };
      return inner.send(req);
    },
    fetch: async () => {
      if (!ctl.online) throw new Error("offline");
      return inner.fetch();
    },
  };
  return { t, ctl };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function waitSaved(sync: MatchSync, timeout = 20_000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const s = sync.getState();
    if (s.status === "saved" && !s.hasPending) return;
    if (s.status === "conflict" || s.status === "error") return;
    await sleep(25);
  }
  throw new Error(`sync did not settle: ${JSON.stringify(sync.getState().status)}`);
}

// ------------------------------------------------------------------ fixtures

const created = { players: [] as string[], teams: [] as string[], matches: [] as string[] };

async function fixtures() {
  const names = ["A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4"].map((n) => `${run} ${n}`);
  assert.equal((await api("POST", "/api/players/multiple", { names })).status, 201);
  const { json } = await api("GET", `/api/players?pageSize=50&search=${encodeURIComponent(run)}`);
  const byName = new Map<string, string>(json.players.map((p: any) => [p.name, p.id]));
  const id = (n: string) => byName.get(`${run} ${n}`)!;
  created.players.push(...Array.from(byName.values()));
  assert.equal(created.players.length, 8);

  const A = ["A1", "A2", "A3", "A4"].map(id);
  const B = ["B1", "B2", "B3", "B4"].map(id);
  for (const [name, playerIds] of [
    [`${run} Alpha`, A],
    [`${run} Bravo`, B],
  ] as const)
    assert.equal((await api("POST", "/api/teams", { name, playerIds: [...playerIds], captain: null })).status, 201);
  const teams = (await api("GET", `/api/teams?pageSize=10&search=${encodeURIComponent(run)}`)).json.teams;
  const alpha = teams.find((t: any) => t.name.endsWith("Alpha")).id;
  const bravo = teams.find((t: any) => t.name.endsWith("Bravo")).id;
  created.teams.push(alpha, bravo);
  return { A, B, alpha, bravo };
}

async function createMatch(alpha: string, bravo: string, overs = 2, batFirst = alpha) {
  const res = await api("POST", "/api/matches", {
    name: `${run} match`,
    teamIds: [alpha, bravo],
    overs,
    batFirst,
    allowSinglePlayer: false,
  });
  assert.equal(res.status, 201, JSON.stringify(res.json));
  created.matches.push(res.json.id);
  return res.json.id as string;
}

async function loadMatch(id: string) {
  const { status, json } = await api("GET", `/api/matches/${id}`);
  assert.equal(status, 200);
  const setup: MatchSetup = {
    overs: json.overs,
    allowSinglePlayer: json.allowSinglePlayer,
    teams: [
      { id: json.teams[0].id, name: json.teams[0].name, playerIds: json.teams[0].playerIds },
      { id: json.teams[1].id, name: json.teams[1].name, playerIds: json.teams[1].playerIds },
    ],
  };
  return { json, setup };
}

/** Fills empty batting slots / bowler like the scorer dialogs would. */
function ready(setup: MatchSetup, d: ScorerData): ScorerData {
  const st = replay(setup, d.balls);
  const inn = st.innings[st.current];
  const s = pending(st, d.lineup);
  if (s.batsmenNeeded) {
    const free = inn.battingTeam.playerIds.filter(
      (id) => !inn.outIds.includes(id) && id !== d.lineup.strikerId && id !== d.lineup.nonStrikerId,
    );
    d = selectBatsmen(setup, d, free.slice(0, s.batsmenNeeded));
  }
  if (!d.lineup.bowlerId) {
    const last = lastOverBowler(st);
    d = selectBowler(setup, d, inn.bowlingTeam.playerIds.find((id) => id !== last)!);
  }
  return d;
}

function device(matchId: string, server: { balls: any; lineup: any; revision: number }, storage = new MemoryStorage()) {
  const { t, ctl } = flaky(httpTransport(matchId, { baseUrl: BASE, headers }));
  const sync = new MatchSync(matchId, server, t, storage);
  return { sync, ctl, storage };
}

// ------------------------------------------------------------------ run

async function main() {
  console.log(`E2E against ${BASE} (${run})`);
  try {
    const { A, B, alpha, bravo } = await fixtures();
    const matchId = await createMatch(alpha, bravo);
    let { json: m0, setup } = await loadMatch(matchId);

    await step("new match loads with empty log and revision 0, batting-first team first", async () => {
      assert.equal(m0.ballEvents.length, 0);
      assert.equal(m0.revision, 0);
      assert.equal(m0.teams[0].id, alpha);
      assert.ok(!("lastOpId" in m0));
    });

    const d1 = device(matchId, { balls: [], lineup: m0.lineup, revision: m0.revision });
    const act = async (fn: (d: ScorerData) => ScorerData) => {
      d1.sync.commit(fn(d1.sync.data));
      await waitSaved(d1.sync);
    };
    const score = (i: BallInput) => act((d) => addBall(setup, d, i));

    await step("first innings: every delivery type, wickets, retirement, over change, all synced", async () => {
      await act((d) => selectBatsmen(setup, d, [A[0], A[1]]));
      await act((d) => selectBowler(setup, d, B[0]));
      for (const i of [
        { runs: 1 },
        { runs: 4 },
        { runs: 1, extra: "WIDE" as const },
        { runs: 2, extra: "NO_BALL" as const },
        { runs: 2, extra: "BYE" as const },
        { runs: 0, wicket: { kind: "CAUGHT" as const, fielderId: B[2] } },
      ])
        await score(i);
      // A1 was on strike? verify engine kept a consistent lineup and the server mirrors it
      let srv = (await loadMatch(matchId)).json;
      assert.equal(srv.ballEvents.length, 6);
      assert.ok(sameData({ balls: srv.ballEvents, lineup: srv.lineup }, d1.sync.data));
      assert.equal(d1.sync.data.lineup.bowlerId, B[0]); // over not complete (wide + no-ball)
      await act((d) => selectBatsmen(setup, d, [A[2]]));
      await score({ runs: 6 }); // 5th legal ball (wide and no-ball don't count)
      assert.equal(d1.sync.data.lineup.bowlerId, B[0]);
      await score({ runs: 0 }); // 6th legal ball completes over 1
      assert.equal(d1.sync.data.lineup.bowlerId, null);
      await act((d) => selectBowler(setup, d, B[1]));
      // non-striker run out with 1 run, retire the striker, bring them back
      const non = d1.sync.data.lineup.nonStrikerId!;
      await score({ runs: 1, wicket: { kind: "RUN_OUT", playerOutId: non, fielderId: B[3] } });
      await act((d) => selectBatsmen(setup, d, [A[3]]));
      const striker = d1.sync.data.lineup.strikerId!;
      await act((d) => retire(setup, d, striker));
      const back = replay(setup, d1.sync.data.balls).innings[0].outIds;
      assert.ok(!back.includes(striker), "retired is not out");
      await act((d) => selectBatsmen(setup, d, [striker]));
      await act((d) => swapStrike(d));
      for (let i = 0; i < 5; i++) await score({ runs: i % 2 ? 0 : 2 });
      const st = replay(setup, d1.sync.data.balls);
      assert.equal(st.current, 1, "first innings complete after 2 overs");
      assert.equal(st.innings[0].endReason, "OVERS");
      srv = (await loadMatch(matchId)).json;
      assert.ok(sameData({ balls: srv.ballEvents, lineup: srv.lineup }, d1.sync.data));
      assert.equal(srv.curTeam, 1);
      assert.equal(srv.hasEnded, false);
    });

    const target = () => replay(setup, d1.sync.data.balls).target!;

    await step("second innings chase ends the match (TARGET) and the server marks it ended", async () => {
      await act((d) => selectBatsmen(setup, d, [B[0], B[1]]));
      await act((d) => selectBowler(setup, d, A[0]));
      while (!replay(setup, d1.sync.data.balls).isOver) await score({ runs: 6 });
      const st = replay(setup, d1.sync.data.balls);
      assert.equal(st.innings[1].endReason, "TARGET");
      assert.ok(st.innings[1].runs >= target());
      assert.match(st.result!.text, /won by \d+ wickets?/);
      const srv = (await loadMatch(matchId)).json;
      assert.equal(srv.hasEnded, true);
      assert.deepEqual(srv.lineup, { strikerId: null, nonStrikerId: null, bowlerId: null });
    });

    await step("undo after the finish reopens the match on the server", async () => {
      await act((d) => undo(setup, d));
      const srv = (await loadMatch(matchId)).json;
      assert.equal(srv.hasEnded, false);
      assert.ok(sameData({ balls: srv.ballEvents, lineup: srv.lineup }, d1.sync.data));
      assert.ok(d1.sync.data.lineup.strikerId && d1.sync.data.lineup.bowlerId, "lineup restored by undo");
      await score({ runs: 6 });
      assert.equal((await loadMatch(matchId)).json.hasEnded, true);
    });

    await step("retrying an already-applied operation is a no-op (idempotent)", async () => {
      const srv = (await loadMatch(matchId)).json;
      const op = { opId: `e2e-${Date.now()}-x`, baseRevision: srv.revision, fromSeq: srv.ballEvents.length, balls: [], lineup: srv.lineup };
      const r1 = await api("POST", `/api/matches/${matchId}/sync`, op);
      const r2 = await api("POST", `/api/matches/${matchId}/sync`, op);
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r2.json.revision, r1.json.revision);
      const after = (await loadMatch(matchId)).json;
      assert.equal(after.revision, srv.revision + 1);
      assert.equal(after.ballEvents.length, srv.ballEvents.length);
      // keep d1 aligned (it now has a stale revision; prove conflict auto-resolves since data is equal)
      d1.sync.commit({ ...d1.sync.data, lineup: { ...d1.sync.data.lineup } });
    });

    await step("server rejects bad operations (gap, unknown player, bad body, no auth, stale revision)", async () => {
      const srv = (await loadMatch(matchId)).json;
      const base = { opId: `e2e-${Date.now()}-v`, baseRevision: srv.revision, lineup: srv.lineup };
      const b = { seq: srv.ballEvents.length + 1, innings: 1, batsmanId: B[0], bowlerId: A[0], runs: 1 };
      assert.equal((await api("POST", `/api/matches/${matchId}/sync`, { ...base, fromSeq: srv.ballEvents.length + 1, balls: [b] })).status, 400);
      assert.equal(
        (await api("POST", `/api/matches/${matchId}/sync`, { ...base, fromSeq: srv.ballEvents.length, balls: [{ ...b, seq: srv.ballEvents.length, batsmanId: "aaaaaaaaaaaaaaaaaaaaaaaa" }] })).status,
        400,
      );
      assert.equal((await api("POST", `/api/matches/${matchId}/sync`, { nope: 1 })).status, 400);
      const unauth = await fetch(`${BASE}/api/matches/${matchId}/sync`, { method: "POST", body: "{}" });
      assert.equal(unauth.status, 401);
      const stale = await api("POST", `/api/matches/${matchId}/sync`, { ...base, baseRevision: 0, fromSeq: 0, balls: [] });
      assert.equal(stale.status, 409);
      assert.equal(stale.json.revision, srv.revision);
      const after = (await loadMatch(matchId)).json;
      assert.equal(after.revision, srv.revision, "nothing applied");
    });

    // Fresh match for multi-device / offline scenarios.
    const m2 = await createMatch(alpha, bravo, 3);
    ({ setup } = await loadMatch(m2));

    await step("parallel writes with the same base revision: exactly one wins", async () => {
      const srv = (await loadMatch(m2)).json;
      const lineups = [0, 1, 2, 3, 4, 5].map((i) => ({ strikerId: A[i % 4], nonStrikerId: null, bowlerId: null }));
      const results = await Promise.all(
        lineups.map((lineup, i) =>
          api("POST", `/api/matches/${m2}/sync`, { opId: `e2e-par-${Date.now()}-${i}`, baseRevision: srv.revision, fromSeq: 0, balls: [], lineup }),
        ),
      );
      const ok = results.filter((r) => r.status === 200);
      assert.equal(ok.length, 1, `statuses: ${results.map((r) => r.status)}`);
      assert.ok(results.every((r) => [200, 409, 503].includes(r.status)));
      assert.equal((await loadMatch(m2)).json.revision, srv.revision + 1);
    });

    await step("offline scoring is kept locally and catches up when back online", async () => {
      const srv = (await loadMatch(m2)).json;
      const dev = device(m2, { balls: srv.ballEvents, lineup: srv.lineup, revision: srv.revision });
      const run2 = (fn: (d: ScorerData) => ScorerData) => dev.sync.commit(fn(dev.sync.data));
      run2((d) => selectBatsmen(setup, { ...d, lineup: { strikerId: null, nonStrikerId: null, bowlerId: null } }, [A[0], A[1]]));
      run2((d) => selectBowler(setup, d, B[0]));
      await waitSaved(dev.sync);
      dev.ctl.online = false;
      for (const r of [1, 2, 3, 0, 4, 6]) run2((d) => addBall(setup, d, { runs: r }));
      await sleep(200);
      assert.equal(dev.sync.getState().status, "offline");
      assert.equal(dev.sync.getState().pendingBalls, 6);
      assert.equal(dev.storage.map.size, 1, "persisted locally");
      assert.equal((await loadMatch(m2)).json.ballEvents.length, 0);
      run2((d) => undo(setup, d)); // undo while offline
      run2((d) => addBall(setup, d, { runs: 1, extra: "WIDE" }));
      dev.ctl.online = true;
      dev.sync.retryNow();
      await waitSaved(dev.sync);
      const after = (await loadMatch(m2)).json;
      assert.ok(sameData({ balls: after.ballEvents, lineup: after.lineup }, dev.sync.data));
      assert.equal(after.ballEvents.length, 6);
      assert.equal(dev.storage.map.size, 0);
      dev.sync.destroy();
    });

    await step("page reload with unsynced balls resumes from local storage", async () => {
      let srv = (await loadMatch(m2)).json;
      const storage = new MemoryStorage();
      const first = device(m2, { balls: srv.ballEvents, lineup: srv.lineup, revision: srv.revision }, storage);
      first.ctl.online = false;
      first.sync.commit(addBall(setup, ready(setup, first.sync.data), { runs: 2 }));
      first.sync.commit(addBall(setup, ready(setup, first.sync.data), { runs: 0, wicket: { kind: "BOWLED" } }));
      await sleep(100);
      first.sync.destroy(); // tab closed while offline
      srv = (await loadMatch(m2)).json; // stale server copy loaded by the new page
      const second = device(m2, { balls: srv.ballEvents, lineup: srv.lineup, revision: srv.revision }, storage);
      assert.equal(second.sync.data.balls.length, srv.ballEvents.length + 2);
      await waitSaved(second.sync);
      const after = (await loadMatch(m2)).json;
      assert.ok(sameData({ balls: after.ballEvents, lineup: after.lineup }, second.sync.data));
      second.sync.destroy();
    });

    await step("two devices: conflict detected, 'use server' and 'keep local' both converge", async () => {
      const srv = (await loadMatch(m2)).json;
      const snap = { balls: srv.ballEvents, lineup: srv.lineup, revision: srv.revision };
      const p1 = device(m2, snap);
      const p2 = device(m2, snap);
      const need = (d: ScorerData) => ready(setup, d);
      p1.sync.commit(addBall(setup, need(p1.sync.data), { runs: 4 }));
      await waitSaved(p1.sync);
      p2.sync.commit(addBall(setup, need(p2.sync.data), { runs: 6 }));
      await waitSaved(p2.sync);
      assert.equal(p2.sync.getState().status, "conflict");
      await p2.sync.useServer();
      let now = (await loadMatch(m2)).json;
      assert.ok(sameData({ balls: now.ballEvents, lineup: now.lineup }, p2.sync.data));
      assert.equal(now.ballEvents.at(-1).runs, 4);

      // p2 scores; p1 is now stale and scores something else; p1 keeps its version.
      p2.sync.commit(addBall(setup, ready(setup, p2.sync.data), { runs: 1 }));
      await waitSaved(p2.sync);
      p1.sync.commit(addBall(setup, ready(setup, p1.sync.data), { runs: 3 }));
      await waitSaved(p1.sync);
      assert.equal(p1.sync.getState().status, "conflict");
      await p1.sync.keepLocal();
      await waitSaved(p1.sync);
      now = (await loadMatch(m2)).json;
      assert.ok(sameData({ balls: now.ballEvents, lineup: now.lineup }, p1.sync.data));
      assert.equal(now.ballEvents.at(-1).runs, 3);
      p1.sync.destroy();
      p2.sync.destroy();
    });

    await step("restart clears every ball on the server", async () => {
      const srv = (await loadMatch(m2)).json;
      const dev = device(m2, { balls: srv.ballEvents, lineup: srv.lineup, revision: srv.revision });
      dev.sync.commit({ balls: [], lineup: { strikerId: null, nonStrikerId: null, bowlerId: null } });
      await waitSaved(dev.sync);
      const after = (await loadMatch(m2)).json;
      assert.equal(after.ballEvents.length, 0);
      assert.equal(after.hasEnded, false);
      assert.equal(after.curTeam, 0);
      dev.sync.destroy();
    });

    await step("player stats / matches / records / rivalries reflect the synced match", async () => {
      const { json: mj } = await loadMatch(matchId);
      const balls = mj.ballEvents.map((b: any) => ({ ...b, matchId })) as RecordBall[];
      const a1 = A[0];
      const stats = await api("GET", `/api/players/stats/${a1}`);
      assert.equal(stats.status, 200);
      const bat = careerBatting(a1, balls.filter((b) => b.batsmanId === a1 || b.wicket?.playerOutId === a1));
      assert.equal(stats.json.batting.runs, bat.runs);
      assert.equal(stats.json.batting.balls, bat.balls);
      const bowl = careerBowling(a1, balls.filter((b) => b.bowlerId === a1));
      assert.equal(stats.json.bowling.balls, bowl.balls);
      assert.equal(stats.json.bowling.runs, bowl.runs);
      assert.equal(stats.json.matchesPlayed, 2);

      const pm = await api("GET", `/api/players/matches/${a1}`);
      assert.equal(pm.status, 200);
      const row = pm.json.find((r: any) => r.id === matchId);
      assert.equal(row.batScore.runs, bat.runs);
      assert.equal(row.hasPlayerWon, false); // Bravo chased it down
      const b1 = (await api("GET", `/api/players/matches/${B[0]}`)).json.find((r: any) => r.id === matchId);
      assert.equal(b1.hasPlayerWon, true);

      const rec = await api("GET", `/api/players/records?matches=all`);
      assert.equal(rec.status, 200);
      const r1 = rec.json.find((r: any) => r.id === a1);
      assert.ok(r1 && r1.matchesPlayed === 2 && r1.batBalls.length > 0);

      const riv = await api("GET", `/api/rivalries?player=${a1}`);
      assert.equal(riv.status, 200);
      assert.ok(riv.json.length > 0 && riv.json.every((r: any) => r.batsmanId === a1 || r.bowlerId === a1));
    });

    await step("a player with match history can't be deleted (their balls stay intact)", async () => {
      const before = (await loadMatch(matchId)).json.ballEvents.length;
      const res = await api("DELETE", `/api/players/${A[0]}`);
      assert.equal(res.status, 409);
      assert.match(res.json.error, /match history/);
      assert.equal((await loadMatch(matchId)).json.ballEvents.length, before);
    });

    await step("public (?user=) read of a match works without a session and hides internals", async () => {
      const { userId } = JSON.parse(readFileSync(process.argv[2], "utf8"));
      const res = await fetch(`${BASE}/api/matches/${matchId}?user=${userId}`);
      assert.equal(res.status, 200);
      const j = await res.json();
      assert.ok(Array.isArray(j.ballEvents) && !("lastOpId" in j));
    });
  } finally {
    // Cleanup in dependency order.
    for (const id of created.matches) await api("DELETE", `/api/matches/${id}`);
    for (const id of created.teams) await api("DELETE", `/api/teams/${id}`);
    for (const id of created.players) await api("DELETE", `/api/players/${id}`);
    const left = (await api("GET", `/api/players?pageSize=50&search=${encodeURIComponent(run)}`)).json.players?.length;
    console.log(`cleanup done (players left: ${left})`);
  }

  console.log(`\n${passed} scenarios passed`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
