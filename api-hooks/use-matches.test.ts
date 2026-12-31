import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { queryKeys } from "@/lib/query-keys";
import type { MatchExtended } from "@/types";

import { seedMatchDetails } from "./use-matches";

const match = (revision: number) => ({ id: "m1", revision }) as MatchExtended;
const key = queryKeys.matches.detail("m1");

describe("seedMatchDetails", () => {
  it("fills in a match, as old as the list it came from", () => {
    const qc = new QueryClient();
    seedMatchDetails(qc, [match(1)], 1000);
    expect(qc.getQueryData(key)).toEqual(match(1));
    expect(qc.getQueryState(key)?.dataUpdatedAt).toBe(1000);
  });

  it("replaces an older copy but keeps a newer one", () => {
    const qc = new QueryClient();
    qc.setQueryData(key, match(5), { updatedAt: 2000 });
    seedMatchDetails(qc, [match(4)], 1000);
    expect(qc.getQueryData(key)).toEqual(match(5));
    seedMatchDetails(qc, [match(6)], 3000);
    expect(qc.getQueryData(key)).toEqual(match(6));
  });

  it("leaves an invalidated copy to be fetched again", async () => {
    const qc = new QueryClient();
    qc.setQueryData(key, match(1), { updatedAt: 1000 });
    await qc.invalidateQueries({ queryKey: key });
    seedMatchDetails(qc, [match(1)], 2000);
    expect(qc.getQueryState(key)?.isInvalidated).toBe(true);
  });
});
