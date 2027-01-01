// Who was best at each thing in every month or year, for player profiles.

import { format } from "date-fns";

import { recordRows } from "@/features/records/columns";
import { AWARDS, RANKINGS, type AwardKey } from "@/features/records/rankings";

import type { History, HistoryMatch } from "./format";
import { buildRecords } from "./records";

export interface PlayerAward {
  award: AwardKey;
  /** "Dec '26", "2026" or "Overall". */
  period: string;
}

/**
 * Every player's awards, newest period first. The periods are the ones the owner chose, on this
 * device's calendar. In the current one they go to whoever leads so far.
 */
export function allAwards(history: History): Map<string, PlayerAward[]> {
  const pattern = { ALL: null, YEAR: "yyyy", MONTH: "MMM ''yy" }[history.capPeriod];
  const nameOf = (date: Date) => (pattern ? format(date, pattern) : "Overall");
  // The history is newest first, and so are these.
  const periods = new Map<string, HistoryMatch[]>();
  for (const m of history.matches) {
    const name = nameOf(m.createdAt);
    if (!periods.has(name)) periods.set(name, []);
    periods.get(name)!.push(m);
  }

  const won = new Map<string, PlayerAward[]>();
  for (const [period, matches] of periods) {
    const rows = recordRows(buildRecords(matches));
    for (const award of AWARDS) {
      const winner = RANKINGS[award](rows)[0]?.r.id;
      if (!winner) continue;
      if (!won.has(winner)) won.set(winner, []);
      won.get(winner)!.push({ award, period });
    }
  }
  return won;
}
