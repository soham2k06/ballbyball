import { QueryObserver, type QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createQueryClient } from "./query-client";
import { queryKeys } from "./query-keys";
import {
  refreshAfterMatchChanged,
  refreshAfterPlayerAdded,
  refreshAfterPlayerChanged,
  refreshAfterTeamAdded,
  refreshAfterTeamChanged,
} from "./query-refresh";

let qc: QueryClient;
beforeEach(() => {
  qc = createQueryClient();
});

/** Shows a query, as a page does, and returns a function that leaves the page. */
const show = (queryKey: readonly unknown[], queryFn: () => unknown) =>
  new QueryObserver(qc, { queryKey, queryFn }).subscribe(() => {});

const KEYS = {
  players: queryKeys.players.all({ userRef: "abc" }),
  teams: queryKeys.teams.all({ page: "1" }),
  matches: queryKeys.matches.all({ page: "1" }),
  match: queryKeys.matches.detail("m1"),
  records: ["records", null, "all", null],
  form: [...queryKeys.players.performance, null],
  stats: ["playerStats", "p1", null],
  rivalries: ["matchRivalries", "m1", ["p1"]],
};

/** Names of the cached queries a refresh leaves out of date. */
function staleAfter(refresh: (qc: QueryClient) => Promise<void>) {
  for (const key of Object.values(KEYS)) qc.setQueryData(key, []);
  void refresh(qc);
  return Object.entries(KEYS)
    .filter(([, key]) => qc.getQueryState(key)?.isInvalidated)
    .map(([name]) => name);
}

describe("refresh after a change", () => {
  it("refetches a list that changed while its page was closed", async () => {
    const fetchTeams = vi.fn().mockResolvedValue(["A"]);
    const leave = show(KEYS.teams, fetchTeams);
    await vi.waitFor(() => expect(qc.getQueryData(KEYS.teams)).toEqual(["A"]));
    leave();

    fetchTeams.mockResolvedValue(["A", "B"]);
    await refreshAfterTeamAdded(qc);
    expect(fetchTeams).toHaveBeenCalledTimes(1);

    show(KEYS.teams, fetchTeams);
    // The old list stays on screen until the new one arrives.
    expect(qc.getQueryData(KEYS.teams)).toEqual(["A"]);
    await vi.waitFor(() => expect(qc.getQueryData(KEYS.teams)).toEqual(["A", "B"]));
  });

  it("doesn't refetch on opening a page when nothing changed", async () => {
    const fetchTeams = vi.fn().mockResolvedValue(["A"]);
    show(KEYS.teams, fetchTeams)();
    await vi.waitFor(() => expect(qc.getQueryData(KEYS.teams)).toEqual(["A"]));
    show(KEYS.teams, fetchTeams);
    expect(fetchTeams).toHaveBeenCalledTimes(1);
  });

  it("only touches the list itself for new players and teams", () => {
    expect(staleAfter(refreshAfterPlayerAdded)).toEqual(["players", "form"]);
    qc.clear();
    expect(staleAfter(refreshAfterTeamAdded)).toEqual(["teams"]);
  });

  it("reaches everywhere a changed player, team or match shows", () => {
    expect(staleAfter(refreshAfterPlayerChanged)).toEqual(Object.keys(KEYS));
    qc.clear();
    const allButPlayers = Object.keys(KEYS).filter((k) => k !== "players");
    expect(staleAfter(refreshAfterTeamChanged)).toEqual(allButPlayers);
    qc.clear();
    expect(staleAfter(refreshAfterMatchChanged)).toEqual(allButPlayers);
  });
});
