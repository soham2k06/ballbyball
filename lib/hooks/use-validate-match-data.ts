import { TeamWithPlayers } from "@/types";

/** Derived during render (not in an effect) so warnings never show stale for a frame. */
function useValidateMatchData(teams: (TeamWithPlayers | undefined)[]) {
  const team1Ids = (teams[0]?.players ?? []).map((player) => player.id);
  const team2Ids = new Set((teams[1]?.players ?? []).map((player) => player.id));

  return {
    containsSamePlayer: team1Ids.some((id) => team2Ids.has(id)),
    isDifferentPlayerLengthTeams: team1Ids.length !== team2Ids.size,
  };
}

export { useValidateMatchData };
