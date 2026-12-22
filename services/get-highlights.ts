import type { Highlights } from "@/lib/scoring";

import { axiosInstance } from "./axios-instance";

export const getHighlights = async (params: { user?: string | null; date?: string | null; matches?: string | null; limit?: number }) => {
  const res = await axiosInstance.get<Highlights>("records/highlights", { params });
  return res.data;
};
