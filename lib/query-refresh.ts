import type { QueryClient } from "@tanstack/react-query";

/**
 * What to refresh after a change. Players, teams and matches are embedded in each
 * other's responses, so a change to one makes the others' cached lists out of date.
 * Data on screen refetches now, the rest when it's next shown.
 *
 * Each returns once the changed list itself is up to date; the others refresh in
 * the background, so a dialog waiting on it isn't held up by them.
 */

/** Everything worked out from matches: records, profiles and head-to-heads. */
const STATS_KEYS = [
  ["history"],
  ["players", "performance"],
  ["rivalries"],
];

type Entity = "players" | "teams" | "matches";

function refresh(qc: QueryClient, first: Entity, also: Entity[], stats: boolean) {
  const others: string[][] = [...also.map((k) => [k]), ...(stats ? STATS_KEYS : [])];
  for (const queryKey of others) void qc.invalidateQueries({ queryKey });
  return qc.invalidateQueries({ queryKey: [first] });
}

/** New players aren't in any team or match yet, but their (empty) profile can be opened. */
export const refreshAfterPlayerAdded = (qc: QueryClient) => {
  void qc.invalidateQueries({ queryKey: ["history"] });
  return refresh(qc, "players", [], false);
};

/** Renamed, removed or reordered: their name and place show everywhere. */
export const refreshAfterPlayerChanged = (qc: QueryClient) =>
  refresh(qc, "players", ["teams", "matches"], true);

/** New teams aren't in any match yet. */
export const refreshAfterTeamAdded = (qc: QueryClient) => refresh(qc, "teams", [], false);

/** Name and squad show in the team's matches, and stats are kept per team. */
export const refreshAfterTeamChanged = (qc: QueryClient) =>
  refresh(qc, "teams", ["matches"], true);

/** Added, edited, scored or deleted. Teams know which match they're in. */
export const refreshAfterMatchChanged = (qc: QueryClient) =>
  refresh(qc, "matches", ["teams"], true);
