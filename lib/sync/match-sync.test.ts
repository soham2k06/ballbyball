import { describe, expect, it } from "vitest";

import type { Ball, Lineup } from "@/lib/scoring/types";
import type { SyncRequest } from "@/lib/validation/sync";

import { MatchSync, sameData, type KeyValueStorage, type SendResult, type Transport } from "./match-sync";

const L0: Lineup = { strikerId: null, nonStrikerId: null, bowlerId: null };
const L1: Lineup = { strikerId: "a1", nonStrikerId: "a2", bowlerId: "b1" };
const ball = (seq: number, runs = seq % 7): Ball => ({
  seq,
  innings: 0,
  batsmanId: "a1",
  nonStrikerId: "a2",
  bowlerId: "b1",
  runs: runs === 5 ? 0 : runs,
  extra: null,
  wicket: null,
});

/** In-memory server with the exact semantics of POST /api/matches/[id]/sync. */
class FakeServer {
  balls: Ball[] = [];
  lineup: Lineup = L0;
  revision = 0;
  lastOpId: string | null = null;
  online = true;
  /** Apply the next N requests but lose their responses. */
  dropResponses = 0;
  requests = 0;
  status: number | null = null;

  handle(req: SyncRequest): SendResult {
    this.requests++;
    if (!this.online) return { ok: false, kind: "network" };
    if (this.status) return { ok: false, kind: "rejected", status: this.status, message: "nope" };
    if (this.lastOpId === req.opId) return { ok: true, revision: this.revision, hasEnded: false };
    if (this.revision !== req.baseRevision) return { ok: false, kind: "conflict", revision: this.revision };
    if (req.fromSeq > this.balls.length) throw new Error("gap");
    this.balls = [...this.balls.slice(0, req.fromSeq), ...(req.balls as Ball[])];
    this.lineup = req.lineup;
    this.revision++;
    this.lastOpId = req.opId;
    if (this.dropResponses > 0) {
      this.dropResponses--;
      return { ok: false, kind: "network" };
    }
    return { ok: true, revision: this.revision, hasEnded: false };
  }

  transport(): Transport {
    return {
      send: async (req) => {
        await Promise.resolve();
        return this.handle(JSON.parse(JSON.stringify(req)));
      },
      fetch: async () => {
        if (!this.online) throw new Error("offline");
        return { balls: this.balls, lineup: this.lineup, revision: this.revision };
      },
    };
  }

  data() {
    return { balls: this.balls, lineup: this.lineup, revision: this.revision };
  }
}

class MemoryStorage implements KeyValueStorage {
  map = new Map<string, string>();
  getItem = (k: string) => this.map.get(k) ?? null;
  setItem = (k: string, v: string) => void this.map.set(k, v);
  removeItem = (k: string) => void this.map.delete(k);
}

class Timers {
  queue: (() => void)[] = [];
  set = (fn: () => void) => {
    this.queue.push(fn);
    return fn;
  };
  clear = (t: unknown) => {
    this.queue = this.queue.filter((f) => f !== t);
  };
  async runAll() {
    const q = this.queue;
    this.queue = [];
    q.forEach((f) => f());
    await settle();
  }
}

const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

let idCounter = 0;
function device(server: FakeServer, storage = new MemoryStorage(), timers = new Timers()) {
  const sync = new MatchSync("m1", server.data(), server.transport(), storage, {
    newId: () => `op-${++idCounter}-${Math.random()}`,
    setTimer: timers.set,
    clearTimer: timers.clear,
  });
  const push = (b: Ball) => sync.commit({ balls: [...sync.data.balls, b], lineup: sync.data.lineup });
  const pop = () => sync.commit({ balls: sync.data.balls.slice(0, -1), lineup: sync.data.lineup });
  return { sync, storage, timers, push, pop };
}

describe("MatchSync", () => {
  it("says when a change still on its way has reached the server, even after leaving", async () => {
    const server = new FakeServer();
    const d = device(server);
    d.push(ball(0));
    const { sent } = d.sync;
    d.sync.destroy();
    expect(sent).not.toBeNull();
    expect(server.balls).toHaveLength(0);
    await sent;
    expect(server.balls).toHaveLength(1);
    await settle();
    expect(d.sync.sent).toBeNull();
  });

  it("syncs each change and leaves nothing in local storage", async () => {
    const server = new FakeServer();
    const d = device(server);
    d.sync.commit({ balls: [], lineup: L1 });
    d.push(ball(0));
    d.push(ball(1));
    d.push(ball(2));
    await settle();
    expect(server.balls).toHaveLength(3);
    expect(server.lineup).toEqual(L1);
    expect(d.sync.getState()).toMatchObject({ status: "saved", hasPending: false, pendingBalls: 0 });
    expect(d.storage.map.size).toBe(0);
  });

  it("keeps scoring offline, persists locally and catches up when back online", async () => {
    const server = new FakeServer();
    const d = device(server);
    server.online = false;
    for (let i = 0; i < 6; i++) d.push(ball(i));
    await settle();
    expect(d.sync.getState()).toMatchObject({ status: "offline", pendingBalls: 6, hasPending: true });
    expect(d.storage.map.size).toBe(1);
    expect(server.balls).toHaveLength(0);

    await d.timers.runAll(); // still offline: retry fails, another retry is scheduled
    expect(d.timers.queue).toHaveLength(1);

    server.online = true;
    await d.timers.runAll();
    expect(server.balls.map((b) => b.seq)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(d.sync.getState().status).toBe("saved");
    expect(d.storage.map.size).toBe(0);
  });

  it("retries a request whose response was lost without duplicating balls", async () => {
    const server = new FakeServer();
    const d = device(server);
    server.dropResponses = 1;
    d.push(ball(0));
    await settle();
    expect(server.balls).toHaveLength(1); // applied...
    expect(d.sync.getState().status).toBe("offline"); // ...but we didn't hear back
    d.push(ball(1)); // more scoring meanwhile
    await d.timers.runAll();
    await settle();
    expect(server.balls.map((b) => b.seq)).toEqual([0, 1]);
    expect(server.revision).toBe(2);
    expect(d.sync.getState().status).toBe("saved");
  });

  it("handles undo while offline", async () => {
    const server = new FakeServer();
    const d = device(server);
    for (let i = 0; i < 4; i++) d.push(ball(i));
    await settle();
    server.online = false;
    d.pop();
    d.pop();
    d.push(ball(2, 6));
    await settle();
    server.online = true;
    d.sync.retryNow();
    await settle();
    expect(sameData(server, d.sync.data)).toBe(true);
    expect(server.balls[2].runs).toBe(6);
  });

  it("undo back to zero balls is synced", async () => {
    const server = new FakeServer();
    const d = device(server);
    d.push(ball(0));
    d.push(ball(1));
    await settle();
    d.pop();
    d.pop();
    await settle();
    expect(server.balls).toEqual([]);
  });

  it("survives a reload with unsynced balls", async () => {
    const server = new FakeServer();
    const storage = new MemoryStorage();
    const first = device(server, storage);
    first.push(ball(0));
    await settle();
    server.online = false;
    first.push(ball(1));
    first.push(ball(2));
    await settle();
    first.sync.destroy(); // tab closed

    server.online = true;
    const second = device(server, storage); // page reloaded with stale server data
    expect(second.sync.data.balls).toHaveLength(3);
    await settle();
    expect(server.balls).toHaveLength(3);
    expect(storage.map.size).toBe(0);
  });

  it("survives a reload after a write landed but its response was lost", async () => {
    const server = new FakeServer();
    const storage = new MemoryStorage();
    const first = device(server, storage);
    server.dropResponses = 1;
    first.push(ball(0));
    await settle();
    first.sync.destroy();

    const second = device(server, storage);
    await settle();
    expect(server.balls).toHaveLength(1);
    expect(server.revision).toBe(1);
    expect(second.sync.getState().status).toBe("saved");
  });

  it("detects a second device and lets the user choose", async () => {
    const server = new FakeServer();
    const a = device(server);
    const b = device(server);
    a.push(ball(0, 4));
    await settle();
    b.push(ball(0, 6));
    await settle();
    expect(b.sync.getState().status).toBe("conflict");
    expect(server.balls[0].runs).toBe(4);
    // Further scoring on B is kept locally but not sent while in conflict.
    b.push(ball(1));
    await settle();
    expect(server.balls).toHaveLength(1);

    await b.sync.useServer();
    expect(b.sync.data.balls.map((x) => x.runs)).toEqual([4]);
    expect(b.sync.getState().status).toBe("saved");
  });

  it("conflict resolved by keeping this device's scoring", async () => {
    const server = new FakeServer();
    const a = device(server);
    const b = device(server);
    a.push(ball(0, 4));
    await settle();
    b.push(ball(0, 6));
    b.push(ball(1, 1));
    await settle();
    await b.sync.keepLocal();
    await settle();
    expect(server.balls.map((x) => x.runs)).toEqual([6, 1]);
    expect(b.sync.getState().status).toBe("saved");
  });

  it("a conflict where both sides already agree resolves itself", async () => {
    const server = new FakeServer();
    const a = device(server);
    const b = device(server);
    a.push(ball(0));
    await settle();
    b.push(ball(0));
    await settle();
    expect(b.sync.getState().status).toBe("saved");
  });

  it("shows an error when signed out and recovers after sign-in", async () => {
    const server = new FakeServer();
    const d = device(server);
    server.status = 401;
    d.push(ball(0));
    await settle();
    expect(d.sync.getState()).toMatchObject({ status: "error", error: expect.stringContaining("signed out") });
    server.status = null;
    d.sync.retryNow();
    await settle();
    expect(server.balls).toHaveLength(1);
    expect(d.sync.getState().status).toBe("saved");
  });

  it("fuzz: random scoring, undo, outages, lost responses and reloads always converge", async () => {
    let seed = 42;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed % n);
    for (let trial = 0; trial < 60; trial++) {
      const server = new FakeServer();
      const storage = new MemoryStorage();
      let d = device(server, storage);
      for (let step = 0; step < 60; step++) {
        const r = rnd(100);
        if (r < 50) d.push(ball(d.sync.data.balls.length, rnd(7)));
        else if (r < 65) d.pop();
        else if (r < 72)
          d.sync.commit({ balls: d.sync.data.balls, lineup: { ...L1, bowlerId: `b${rnd(4)}` } });
        else if (r < 80) server.online = !server.online;
        else if (r < 85) server.dropResponses++;
        else if (r < 90) {
          await settle();
          d.sync.destroy();
          d = device(server, storage);
        } else if (r < 95) await d.timers.runAll();
        if (rnd(3) === 0) await settle();
      }
      server.online = true;
      server.dropResponses = 0;
      d.sync.retryNow();
      await settle();
      await d.timers.runAll();
      await settle();
      expect(d.sync.getState().status).toBe("saved");
      expect(sameData(server, d.sync.data)).toBe(true);
      expect(storage.map.size).toBe(0);
    }
  }, 120_000);
});
