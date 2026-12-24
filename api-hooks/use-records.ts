
import { useQuery } from "@tanstack/react-query";

import { getRecords } from "@/services/get-records";

import { useUserRef } from "@/lib/hooks/use-user-ref";

export function useRecords({
  matches,
  date,
}: {
  matches: string | null;
  date: string | null;
}) {
  const user = useUserRef();

  const {
    data: records,
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey: ["records", user, matches, date],
    queryFn: () => getRecords({ user, matches: matches ?? "all", date }),
  });

  return {
    records,
    isLoading,
    isFetching,
    error,
  };
}
