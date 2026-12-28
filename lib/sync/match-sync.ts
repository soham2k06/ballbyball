// Local-first sync for one match's scoring data.
//
// Every change is written to local storage synchronously, then sent to the
// server in the background as one ordered, idempotent operation at a time:
// "replace balls from `fromSeq` and set the lineup, if still at `baseRevision`".
// The local record only exists while there is something unsynced.

import type { Ball, Lineup } from "@/lib/scoring/types";
import type { SyncRequest } from "@/lib/validation/sync";

export interface ScorerSnapshotData {
  balls: Ball[];
  lineup: Lineup;
}

export interface ServerMatchData extends ScorerSnapshotData {
  revision: number;
}

export type SendResult =
  | { ok: true; revision: number; hasEnded: boolean }
  | { ok: false; kind: "conflict"; revision: number }
  | { ok: false; kind: "network" }
  | { ok: false; kind: "rejected"; status: number; message: string };

export interface Transport {
  send(req: SyncRequest): Promise<SendResult>;
  fetch(): Promise<ServerMatchData>;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type SyncStatus = "saved" | "saving" | "offline" | "error" | "conflict";

export interface SyncState {
  data: ScorerSnapshotData;
  status: SyncStatus;
  /** Number of balls not yet confirmed by the server (0 when only the lineup is pending). */
  pendingBalls: number;
  hasPending: boolean;
  error: string | null;
  /** Revision the server reported on a conflict. */
  conflictRevision: number | null;
}

type Inflight = SyncRequest;

interface Persisted {
  v: 1;
  balls: Ball[];
  lineup: Lineup;
  revision: number;
  dirtyFrom: number | null;
  lineupDirty: boolean;
  inflight: Inflight | null;
}

const canonicalBall = (b: Ball) =>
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

const sameLineup = (a: Lineup, b: Lineup) =>
  a.strikerId === b.strikerId &&
  a.nonStrikerId === b.nonStrikerId &&
  a.bowlerId === b.bowlerId;

export const sameData = (a: ScorerSnapshotData, b: ScorerSnapshotData) =>
  a.balls.length === b.balls.length &&
  a.balls.every((x, i) => canonicalBall(x) === canonicalBall(b.balls[i])) &&
  sameLineup(a.lineup, b.lineup);

/** First seq at which two logs differ, or null when identical. */
function firstDifference(prev: Ball[], next: Ball[]): number | null {
  const n = Math.max(prev.length, next.length);
  for (let i = 0; i < n; i++)
    if (!prev[i] || !next[i] || canonicalBall(prev[i]) !== canonicalBall(next[i])) return i;
  return null;
}

const defaultId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export interface MatchSyncOptions {
  newId?: () => string;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (t: unknown) => void;
  maxBackoffMs?: number;
}

export class MatchSync {
  private p: Persisted;
  private listeners = new Set<() => void>();
  private sending = false;
  /** Settles (never rejects) when the operation on its way to the server is done; null when idle. */
  sent: Promise<void> | null = null;
  private status: SyncStatus = "saved";
  private error: string | null = null;
  private conflictRevision: number | null = null;
  private attempts = 0;
  private timer: unknown = null;
  private destroyed = false;
  private snapshot: SyncState;
  private readonly newId: () => string;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (t: unknown) => void;
  private readonly maxBackoffMs: number;

  static storageKey(matchId: string) {
    return `bbb:match-sync:${matchId}`;
  }

  constructor(
    private readonly matchId: string,
    server: ServerMatchData,
    private readonly transport: Transport,
    private readonly storage: KeyValueStorage,
    opts: MatchSyncOptions = {},
  ) {
    this.newId = opts.newId ?? defaultId;
    this.setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = opts.clearTimer ?? ((t) => clearTimeout(t as ReturnType<typeof setTimeout>));
    this.maxBackoffMs = opts.maxBackoffMs ?? 30_000;

    const local = this.load();
    if (local && this.isPending(local)) {
      // Unsynced work from an earlier session wins; the server will tell us on
      // send if it has moved on in the meantime (conflict).
      this.p = local;
    } else {
      this.p = this.fresh(server);
      this.storage.removeItem(this.key);
    }
    this.snapshot = this.buildSnapshot();
    if (this.isPending(this.p)) void this.flush();
  }

  // ------------------------------------------------------------ public API

  getState = () => this.snapshot;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  get data(): ScorerSnapshotData {
    return { balls: this.p.balls, lineup: this.p.lineup };
  }

  /** Records a new local state (after any scorer action). */
  commit(next: ScorerSnapshotData) {
    if (this.destroyed) return;
    const diff = firstDifference(this.p.balls, next.balls);
    const lineupChanged = !sameLineup(this.p.lineup, next.lineup);
    if (diff === null && !lineupChanged) return;

    this.p = {
      ...this.p,
      balls: next.balls,
      lineup: next.lineup,
      dirtyFrom:
        diff === null
          ? this.p.dirtyFrom
          : Math.min(this.p.dirtyFrom ?? Number.POSITIVE_INFINITY, diff),
      lineupDirty: this.p.lineupDirty || lineupChanged,
    };
    this.persist();
    this.emit();
    if (this.status !== "conflict") {
      this.attempts = 0;
      void this.flush();
    }
  }

  /** Retry immediately (e.g. on reconnect, tab focus, or a user tap). */
  retryNow() {
    if (this.status === "conflict" || this.destroyed) return;
    this.cancelTimer();
    this.attempts = 0;
    void this.flush();
  }

  /** Resolve a conflict by overwriting the server with this device's data. */
  async keepLocal() {
    const server = await this.transport.fetch();
    this.p = {
      ...this.p,
      revision: server.revision,
      inflight: null,
      dirtyFrom: 0,
      lineupDirty: true,
    };
    this.status = "saving";
    this.conflictRevision = null;
    this.persist();
    this.emit();
    void this.flush();
  }

  /** Resolve a conflict by discarding local changes and loading the server's data. */
  async useServer() {
    const server = await this.transport.fetch();
    this.p = this.fresh(server);
    this.status = "saved";
    this.conflictRevision = null;
    this.error = null;
    this.persist();
    this.emit();
  }

  destroy() {
    this.destroyed = true;
    this.cancelTimer();
    this.listeners.clear();
  }

  // ------------------------------------------------------------ internals

  private get key() {
    return MatchSync.storageKey(this.matchId);
  }

  private fresh(server: ServerMatchData): Persisted {
    return {
      v: 1,
      balls: server.balls,
      lineup: server.lineup,
      revision: server.revision,
      dirtyFrom: null,
      lineupDirty: false,
      inflight: null,
    };
  }

  private isPending(p: Persisted) {
    return !!p.inflight || p.dirtyFrom !== null || p.lineupDirty;
  }

  private load(): Persisted | null {
    try {
      const raw = this.storage.getItem(this.key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Persisted;
      return parsed?.v === 1 && Array.isArray(parsed.balls) ? parsed : null;
    } catch {
      return null;
    }
  }

  private persist() {
    try {
      if (this.isPending(this.p)) this.storage.setItem(this.key, JSON.stringify(this.p));
      else this.storage.removeItem(this.key);
    } catch {
      // Storage full/unavailable: keep going, the server is still the backup.
    }
  }

  private buildSnapshot(): SyncState {
    const p = this.p;
    const from = Math.min(
      p.dirtyFrom ?? Number.POSITIVE_INFINITY,
      p.inflight?.fromSeq ?? Number.POSITIVE_INFINITY,
    );
    const hasPending = this.isPending(p);
    return {
      data: { balls: p.balls, lineup: p.lineup },
      status: this.status === "saved" && hasPending ? "saving" : this.status,
      pendingBalls: Number.isFinite(from) ? Math.max(p.balls.length - from, 0) : 0,
      hasPending,
      error: this.error,
      conflictRevision: this.conflictRevision,
    };
  }

  private emit() {
    this.snapshot = this.buildSnapshot();
    this.listeners.forEach((fn) => fn());
  }

  private cancelTimer() {
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = null;
  }

  private scheduleRetry() {
    this.cancelTimer();
    const delay = Math.min(1000 * 2 ** this.attempts, this.maxBackoffMs);
    this.attempts++;
    this.timer = this.setTimer(() => {
      this.timer = null;
      void this.flush();
    }, delay);
  }

  private async flush(): Promise<void> {
    if (this.sending || this.destroyed || this.status === "conflict") return;

    let op = this.p.inflight;
    if (!op) {
      if (this.p.dirtyFrom === null && !this.p.lineupDirty) {
        this.status = "saved";
        this.error = null;
        this.emit();
        return;
      }
      const fromSeq = Math.min(this.p.dirtyFrom ?? this.p.balls.length, this.p.balls.length);
      op = {
        opId: this.newId(),
        baseRevision: this.p.revision,
        fromSeq,
        balls: this.p.balls.slice(fromSeq),
        lineup: this.p.lineup,
      };
      // Freeze the operation before sending so a retry re-sends exactly the same thing.
      this.p = { ...this.p, inflight: op, dirtyFrom: null, lineupDirty: false };
      this.persist();
    }

    this.sending = true;
    if (this.status !== "offline" && this.status !== "error") this.status = "saving";
    this.emit();

    let res: SendResult;
    try {
      const request = this.transport.send(op);
      this.sent = request.then(
        () => {},
        () => {},
      );
      res = await request;
    } catch {
      res = { ok: false, kind: "network" };
    }
    this.sending = false;
    this.sent = null;
    if (this.destroyed) return;

    if (res.ok) {
      this.p = { ...this.p, revision: res.revision, inflight: null };
      this.attempts = 0;
      this.error = null;
      this.status = "saved";
      this.persist();
      this.emit();
      return this.flush();
    }

    if (res.kind === "conflict") return this.onConflict(res.revision);

    if (res.kind === "network" || res.status >= 500) {
      this.status = "offline";
      this.error = null;
    } else {
      this.status = "error";
      this.error =
        res.status === 401
          ? "You're signed out. Sign in again to save."
          : res.message || "The server rejected the change";
    }
    this.emit();
    this.scheduleRetry();
  }

  private async onConflict(revision: number) {
    // If the server already holds exactly what we have (e.g. our earlier write
    // landed but its response was lost), adopt its revision and move on.
    try {
      const server = await this.transport.fetch();
      if (sameData(server, this.p)) {
        this.p = { ...this.p, revision: server.revision, inflight: null, dirtyFrom: null, lineupDirty: false };
        this.status = "saved";
        this.persist();
        this.emit();
        return;
      }
      revision = server.revision;
    } catch {
      // fall through to a visible conflict
    }
    this.status = "conflict";
    this.conflictRevision = revision;
    this.emit();
  }
}
