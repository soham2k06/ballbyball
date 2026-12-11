// Shared players: one person on both teams' rosters (e.g. a common keeper or
// an odd player out who bats for one side and bowls for the other).

/** Ids that appear in both rosters, in the first team's order. */
export function sharedPlayerIds(teams: readonly { playerIds: readonly string[] }[]): string[] {
  if (teams.length < 2) return [];
  const second = new Set(teams[1].playerIds);
  return teams[0].playerIds.filter((id) => second.has(id));
}
