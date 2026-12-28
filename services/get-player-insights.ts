import { PlayerInsightsResponse } from "@/types";

import { axiosInstance } from "./axios-instance";

export const getPlayerInsights = async (id: string, user: string | null) => {
  const res = await axiosInstance.get<PlayerInsightsResponse>(
    `/players/insights/${id}`,
    { params: { user } },
  );
  return res.data;
};
