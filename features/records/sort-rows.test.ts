import { describe, expect, it } from "vitest";

import { sortRows, type Column } from "./sort-rows";

type Row = { name: string; runs: number; economy: number | null };
const ROWS: Row[] = [
  { name: "A", runs: 10, economy: 8 },
  { name: "B", runs: 30, economy: null },
  { name: "C", runs: 10, economy: 5 },
];
const runs: Column<Row> = { key: "runs", label: "Runs", value: (r) => r.runs };
const economy: Column<Row> = {
  key: "econ",
  label: "Econ",
  value: (r) => r.economy?.toFixed(2) ?? "-",
  sort: (r) => r.economy,
  low: true,
};
const order = (rows: Row[]) => rows.map((r) => r.name).join("");

describe("sortRows", () => {
  it("puts the most first, and leaves equal rows in order", () => {
    expect(order(sortRows(ROWS, runs))).toBe("BAC");
    expect(order(sortRows(ROWS, runs, true))).toBe("ACB");
  });

  it("puts the lowest first where fewer is better", () => {
    expect(order(sortRows(ROWS, economy))).toBe("CAB");
  });

  it("keeps rows without a number last either way", () => {
    expect(order(sortRows(ROWS, economy, true))).toBe("ACB");
  });
});
