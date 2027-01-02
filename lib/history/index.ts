// Everything the records, match and player pages show about past matches, worked
// out from one download (see ./format). Each answer is kept for as long as the
// history it came from, so components can ask for the same one freely.

import { capPeriodDate } from "@/lib/cap-period";
import { parseDateRange } from "@/lib/date-range";
import {
  allTimeBests,
  buildHighlights,
  buildRivalries,
  pairTotals,
  recordsBefore,
  type AllTimeBests,
} from "@/lib/scoring";
import type { TeamRecord } from "@/types";

import { allAwards } from "./awards";
import type { History, HistoryMatch } from "./format";
import { insightsOf, onRoster, playerMatches, playerStats } from "./player";
import { buildRecords } from "./records";

export type { PlayerAward } from "./awards";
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
  /** The latest so many are this player's own, not everyone's. */
  playerId?: string;
}

export function filterMatches({ matches }: History, filter: HistoryFilter): HistoryMatch[] {
  const range = parseDateRange(filter.date);
  const inRange = range
    ? matches.filter((m) => m.createdAt >= range.from && m.createdAt <= range.to)
    : matches;
  const latest = parseInt(filter.matches ?? "");
  if (!(latest > 0)) return inRange;
  const { playerId } = filter;
  return (playerId ? inRange.filter((m) => onRoster(m, playerId)) : inRange).slice(0, latest);
}

/** The matches that count everywhere but on player profiles, by the owner's choice. */
export const currentFilter = (h: History, today = new Date()): HistoryFilter => ({
  matches: null,
  date: capPeriodDate(h.capPeriod, today),
});

const filterKey = (f: HistoryFilter) => `${f.matches ?? "all"}|${f.date ?? ""}|${f.playerId ?? ""}`;

export const recordsOf = (h: History, filter: HistoryFilter) =>
  once(h, `records|${filterKey(filter)}`, () => buildRecords(filterMatches(h, filter)));

/** The history with only the matches the filter covers, for asking what's normally asked of all of it. */
export const within = (h: History, filter: HistoryFilter): History =>
  once(h, `within|${filterKey(filter)}`, () => ({ ...h, matches: filterMatches(h, filter) }));

export const highlightsOf = (h: History, filter: HistoryFilter, limit: number) =>
  once(h, `highlights|${limit}|${filterKey(filter)}`, () =>
    buildHighlights(filterMatches(h, filter), (id) => h.players.get(id) ?? "Unknown", limit),
  );

export const playerStatsOf = (h: History, id: string) =>
  once(h, `stats|${id}`, () => playerStats(h, id));

/** What they won in each finished month or year, or overall, as the profile's owner chose. */
export const playerAwardsOf = (h: History, id: string) =>
  once(h, "awards", () => allAwards(h)).get(id) ?? [];

export const playerMatchesOf = (h: History, id: string) =>
  once(h, `matches|${id}`, () => playerMatches(h, id));

export const playerInsightsOf = (h: History, id: string) =>
  once(h, `insights|${id}`, () => insightsOf(h, id));

/** Head-to-heads from the other matches that count now, for these batters against everyone they've faced. */
export const pairsBefore = (h: History, matchId: string, batters: string[]) =>
  once(h, `pairs|${matchId}|${batters.join()}|${filterKey(currentFilter(h))}`, () => {
    const wanted = new Set(batters);
    return pairTotals(
      filterMatches(h, currentFilter(h))
        .filter((m) => m.id !== matchId)
        .flatMap((m) => m.balls.filter((b) => wanted.has(b.batsmanId))),
    );
  });

/** Every batter against every bowler they've faced, biggest first, each with their latest balls first. */
export const rivalriesOf = (h: History, filter: HistoryFilter) =>
  once(h, `rivalries|${filterKey(filter)}`, () =>
    buildRivalries(
      filterMatches(h, filter).flatMap((m) => m.balls.map((b) => ({ ...b, matchId: m.id })).reverse()),
      (id) => h.players.get(id) ?? "Unknown",
    ),
  );

/** Records from the matches that count, next to personal bests, which like profiles are from every match. */
function bestsOf(h: History, filter: HistoryFilter, of: (filter: HistoryFilter) => AllTimeBests): AllTimeBests {
  const { playerScore, playerFigures } = of({ matches: null, date: null });
  return { ...of(filter), playerScore, playerFigures };
}

/** What there is to beat in a match being scored now. */
export const bestsToBeat = (h: History, matchId: string) =>
  once(h, `to-beat|${matchId}|${filterKey(currentFilter(h))}`, () =>
    bestsOf(h, currentFilter(h), (f) => allTimeBests(recordsOf(h, f), matchId)),
  );

/** What stood before a match, in the month or year it was played in. */
export const bestsAtTheTime = (h: History, matchId: string) =>
  once(h, `at-the-time|${matchId}`, () =>
    bestsOf(h, currentFilter(h, h.matches.find((m) => m.id === matchId)?.createdAt), (f) =>
      allTimeBests(recordsBefore(recordsOf(h, f), matchId)),
    ),
  );

/** Finished matches each team won, lost and tied, of those that count now. */
export const teamRecordsOf = (h: History) =>
  once(h, `teams|${filterKey(currentFilter(h))}`, () => {
    const records = new Map<string, TeamRecord>();
    for (const m of filterMatches(h, currentFilter(h))) {
      if (!m.hasEnded || !m.result || !m.balls.length) continue;
      m.setup.teams.forEach((t, side) => {
        const r = records.get(t.id) ?? { played: 0, won: 0, lost: 0, tied: 0 };
        records.set(t.id, r);
        r.played++;
        if (m.result!.winner === -1) r.tied++;
        else if (m.result!.winner === side) r.won++;
        else r.lost++;
      });
    }
    return records;
  });
