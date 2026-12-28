import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { track } from "@/lib/analytics";
import { refreshAfterMatchChanged } from "@/lib/query-refresh";
import {
  addBall,
  canStartSuperOver,
  currentInnings,
  EMPTY_LINEUP,
  pending,
  replay,
  retire,
  roundOf,
  ScoringError,
  selectBatsmen,
  selectBowler,
  setBatsmen,
  swapStrike,
  undo,
  type BallInput,
  type MatchSetup,
  type ScorerData,
} from "@/lib/scoring";
import { httpTransport } from "@/lib/sync/http-transport";
import { MatchSync, type KeyValueStorage, type SyncState } from "@/lib/sync/match-sync";
import type { MatchExtended } from "@/types";

const memoryStorage = (): KeyValueStorage => {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
};

function browserStorage(): KeyValueStorage {
  try {
    const s = window.localStorage;
    const probe = "bbb:probe";
    s.setItem(probe, "1");
    s.removeItem(probe);
    return s;
  } catch {
    return memoryStorage();
  }
}

export function matchSetup(match: Pick<MatchExtended, "overs" | "allowSinglePlayer" | "teams">): MatchSetup {
  const t = match.teams;
  return {
    overs: match.overs,
    allowSinglePlayer: match.allowSinglePlayer,
    teams: [
      { id: t[0]?.id ?? "t0", name: t[0]?.name ?? "", playerIds: t[0]?.playerIds ?? [] },
      { id: t[1]?.id ?? "t1", name: t[1]?.name ?? "", playerIds: t[1]?.playerIds ?? [] },
    ],
  };
}

const noopSubscribe = () => () => {};

/**
 * Scoring state for one match. Every action is applied locally first (instant,
 * survives reloads and going offline) and synced to the server in the background.
 * With `readOnly` (shared view), the server data is shown as is. `userRef` is the
 * owner's ref when scoring on a profile joined by invite.
 */
export function useScorer(match: MatchExtended, readOnly = false, userRef: string | null = null) {
  const qc = useQueryClient();
  const matchId = match.id;
  const [sync, setSync] = useState<MatchSync | null>(null);

  // Created in an effect (not during render) so that React strict mode's
  // mount/unmount/mount cycle never leaves us holding a destroyed instance.
  useEffect(() => {
    if (readOnly) return;
    const s = new MatchSync(
      match.id,
      { balls: match.ballEvents, lineup: match.lineup ?? EMPTY_LINEUP, revision: match.revision },
      httpTransport(match.id, { userRef }),
      browserStorage(),
    );
    const opened = s.getState();
    setSync(s);
    return () => {
      const { balls, lineup } = s.data;
      const changed =
        opened.hasPending || balls !== opened.data.balls || lineup !== opened.data.lineup;
      const sending = s.sent;
      s.destroy();
      if (!changed) return;
      void refreshAfterMatchChanged(qc);
      // Left while the last ball was still saving: refresh again once it's in.
      if (sending) void sending.then(() => refreshAfterMatchChanged(qc));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.id, readOnly, userRef]);

  const initial = useMemo<SyncState>(
    () => ({
      data: { balls: match.ballEvents, lineup: match.lineup ?? EMPTY_LINEUP },
      status: "saved",
      pendingBalls: 0,
      hasPending: false,
      error: null,
      conflictRevision: null,
    }),
    [match.ballEvents, match.lineup],
  );
  const getInitial = useCallback(() => initial, [initial]);
  const syncState = useSyncExternalStore(
    sync?.subscribe ?? noopSubscribe,
    sync?.getState ?? getInitial,
    getInitial,
  );

  // Super overs chosen after a tie live here until their first ball is in the
  // log (from then on the log itself says they're being played).
  const [superOvers, setSuperOvers] = useState(0);
  const setup = useMemo(
    () => ({ ...matchSetup(match), superOvers }),
    [match.overs, match.allowSinglePlayer, match.teams, superOvers], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const data = syncState.data;
  const state = useMemo(() => replay(setup, data.balls), [setup, data.balls]);
  const { balls } = data;
  // Undoing back past the start of a super over forgets the choice, so a
  // later tie asks again.
  useEffect(() => {
    const played = balls.reduce((n, b) => Math.max(n, roundOf(b.innings)), 0);
    if (superOvers > played && roundOf(state.current) !== superOvers) setSuperOvers(played);
  }, [balls, superOvers, state.current]);
  const status = useMemo(() => pending(state, data.lineup), [state, data.lineup]);

  // Retry right away when the connection or the tab comes back.
  useEffect(() => {
    if (!sync) return;
    const retry = () => sync.retryNow();
    const onVisible = () => document.visibilityState === "visible" && retry();
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sync]);

  // Warn before leaving with unsynced changes (they'd still be kept locally).
  useEffect(() => {
    if (!syncState.hasPending) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [syncState.hasPending]);

  const apply = useCallback(
    (fn: (current: ScorerData) => ScorerData) => {
      if (!sync) return false;
      try {
        sync.commit(fn(sync.data));
        return true;
      } catch (err) {
        if (err instanceof ScoringError) toast.error(err.message);
        else throw err;
        return false;
      }
    },
    [sync],
  );

  const actions = useMemo(
    () => ({
      score: (input: BallInput) => apply((d) => addBall(setup, d, input)),
      retire: (playerId: string) => apply((d) => retire(setup, d, playerId)),
      undo: () => {
        const last = sync?.data.balls.at(-1);
        if (!apply((d) => undo(setup, d))) return false;
        if (last) track("ball_undone", { match_id: matchId, innings: last.innings });
        return true;
      },
      selectBatsmen: (ids: string[]) => apply((d) => selectBatsmen(setup, d, ids)),
      selectBowler: (id: string) => apply((d) => selectBowler(setup, d, id)),
      setBatsmen: (strikerId: string | null, nonStrikerId: string | null) =>
        apply((d) => setBatsmen(setup, d, strikerId, nonStrikerId)),
      swapStrike: () => apply((d) => swapStrike(d)),
      restart: () => {
        track("match_restarted", { match_id: matchId, balls: sync?.data.balls.length ?? 0 });
        setSuperOvers(0);
        return apply(() => ({ balls: [], lineup: EMPTY_LINEUP }));
      },
      /** After a tie: play a(nother) super over instead of ending the match. */
      startSuperOver: () => {
        if (!sync) return false;
        const now = replay(setup, sync.data.balls);
        if (!canStartSuperOver(now)) return false;
        setSuperOvers(now.superOvers.length + 1);
        track("super_over_started", { match_id: matchId });
        return true;
      },
      retrySync: () => sync?.retryNow(),
      keepLocal: async () => {
        try {
          await sync?.keepLocal();
          track("sync_conflict_resolved", { match_id: matchId, kept: "local" });
        } catch {
          toast.error("Couldn't reach the server. Try again when online.");
        }
      },
      useServer: async () => {
        try {
          await sync?.useServer();
          track("sync_conflict_resolved", { match_id: matchId, kept: "server" });
        } catch {
          toast.error("Couldn't reach the server. Try again when online.");
        }
      },
    }),
    [apply, setup, sync, matchId],
  );

  return {
    ready: readOnly || !!sync,
    setup,
    data,
    state,
    innings: currentInnings(state),
    pending: status,
    sync: syncState,
    actions,
  };
}

export type Scorer = ReturnType<typeof useScorer>;
