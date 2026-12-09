
import { useQuery } from "@tanstack/react-query";

import { getRivalries, GetRivalriesParams } from "@/services/get-rivalries";

import { useUserRef } from "@/lib/hooks/use-user-ref";

export function useRivalries({
  player,
  batsman,
  bowler,
  all,
  date,
  enabled = true,
}: Omit<GetRivalriesParams, "user"> & { enabled?: boolean }) {
  const userRef = useUserRef();

  const {
    data: rivalries,
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey: ["rivalries", batsman, bowler, player, all, date, userRef],
    queryFn: () =>
      getRivalries({ player, batsman, bowler, all, date, user: userRef }),
    enabled: enabled && (!!player || !!batsman || !!bowler || !!all),
  });

  return {
    rivalries,
    isLoading,
    isFetching,
    error,
  };
}
