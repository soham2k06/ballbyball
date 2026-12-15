// MatchSync transport over the app's HTTP API (browser and Node).

import { withOwner } from "@/lib/owner-url";
import type { Ball, Lineup } from "@/lib/scoring/types";

import type { SendResult, Transport } from "./match-sync";

interface Options {
  /** Prefix for URLs (empty in the browser). */
  baseUrl?: string;
  /** Extra headers (e.g. a session cookie in tests). */
  headers?: Record<string, string>;
  fetch?: typeof fetch;
  /** Owner's `?user=` ref when scoring on a profile you joined by invite. */
  userRef?: string | null;
}

const EMPTY: Lineup = { strikerId: null, nonStrikerId: null, bowlerId: null };

export function httpTransport(matchId: string, opts: Options = {}): Transport {
  const base = opts.baseUrl ?? "";
  const doFetch = opts.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  return {
    async send(req) {
      let res: Response;
      try {
        res = await doFetch(withOwner(`${base}/api/matches/${matchId}/sync`, opts.userRef), {
          method: "POST",
          headers: { "Content-Type": "application/json", ...opts.headers },
          body: JSON.stringify(req),
          cache: "no-store",
        });
      } catch {
        return { ok: false, kind: "network" };
      }
      const body = await res.json().catch(() => ({}));
      if (res.ok) return { ok: true, revision: body.revision, hasEnded: body.hasEnded };
      if (res.status === 409) return { ok: false, kind: "conflict", revision: body.revision ?? -1 };
      return {
        ok: false,
        kind: "rejected",
        status: res.status,
        message: body.error ?? res.statusText,
      } satisfies SendResult;
    },
    async fetch() {
      const res = await doFetch(withOwner(`${base}/api/matches/${matchId}`, opts.userRef), {
        headers: opts.headers,
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Failed to load match (${res.status})`);
      const m = (await res.json()) as { ballEvents: Ball[]; lineup: Lineup | null; revision: number };
      return { balls: m.ballEvents, lineup: m.lineup ?? EMPTY, revision: m.revision };
    },
  };
}
