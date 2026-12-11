import { TeamWithPlayers } from "@/types";

/** Derived during render (not in an effect) so warnings never show stale for a frame. */
function useValidateMatchData(teams: (TeamWithPlayers | undefined)[]) {
  const team1 = teams[0]?.players ?? [];
  const team2Ids = new Set((teams[1]?.players ?? []).map((player) => player.id));
  const sharedPlayers = team1.filter((player) => team2Ids.has(player.id));

  return {
    /** Players on both rosters, in the first team's order. */
    sharedPlayers,
    containsSamePlayer: sharedPlayers.length > 0,
    isDifferentPlayerLengthTeams: team1.length !== team2Ids.size,
  };
}

export { useValidateMatchData };
