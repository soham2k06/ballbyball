// Everything the records, match and player pages show about past matches, worked
// out from one download (see ./format). Each answer is kept for as long as the
// history it came from, so components can ask for the same one freely.

import { parseDateRange } from "@/lib/date-range";
import { buildHighlights, pairTotals } from "@/lib/scoring";

import type { History, HistoryMatch } from "./format";
import { insightsOf, playerMatches, playerStats } from "./player";
import { buildRecords } from "./records";

export * from "./format";

const answers = new WeakMap<History, Map<string, unknown>>();

function once<T>(history: History, key: string, work: () => T): T {
  let kept = answers.get(history);
  if (!kept) answers.set(history, (kept = new Map()));
  if (!kept.has(key)) kept.set(key, work());
  return kept.get(key) as T;
}

/** The records page's filters: days on this device's calendar, then the latest so many. */
export interface HistoryFilter {
  /** A number, or "all" / null for every match. */
  matches: string | null;
  date: string | null;
}

export function filterMatches({ matches }: History, filter: HistoryFilter): HistoryMatch[] {
  const range = parseDateRange(filter.date);
  const inRange = range
    ? matches.filter((m) => m.createdAt >= range.from && m.createdAt <= range.to)
    : matches;
  const latest = parseInt(filter.matches ?? "");
  return latest > 0 ? inRange.slice(0, latest) : inRange;
}

const filterKey = (f: HistoryFilter) => `${f.matches ?? "all"}|${f.date ?? ""}`;

export const recordsOf = (h: History, filter: HistoryFilter) =>
  once(h, `records|${filterKey(filter)}`, () => buildRecords(filterMatches(h, filter)));

export const highlightsOf = (h: History, filter: HistoryFilter, limit: number) =>
  once(h, `highlights|${limit}|${filterKey(filter)}`, () =>
    buildHighlights(filterMatches(h, filter), (id) => h.players.get(id) ?? "Unknown", limit),
  );

export const playerStatsOf = (h: History, id: string) =>
  once(h, `stats|${id}`, () => playerStats(h, id));

export const playerMatchesOf = (h: History, id: string) =>
  once(h, `matches|${id}`, () => playerMatches(h, id));

export const playerInsightsOf = (h: History, id: string) =>
  once(h, `insights|${id}`, () => insightsOf(h, id));

/** Head-to-heads from all other matches, for these batters against everyone they've faced. */
export const pairsBefore = (h: History, matchId: string, batters: string[]) =>
  once(h, `pairs|${matchId}|${batters.join()}`, () => {
    const wanted = new Set(batters);
    return pairTotals(
      h.matches
        .filter((m) => m.id !== matchId)
        .flatMap((m) => m.balls.filter((b) => wanted.has(b.batsmanId))),
    );
  });
