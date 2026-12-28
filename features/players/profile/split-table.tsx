import type { ReactNode } from "react";

import type { SplitLine } from "@/lib/scoring";
import { getOverStr, round } from "@/lib/utils";
import type { PlayerInsightsResponse } from "@/types";

import SectionCard from "@/features/match/details/section-card";

import { Blank } from "./stat-blocks";

export interface SplitRow {
  name: string;
  /** Matches won, e.g. "15/16"; takes the place of the balls column. */
  won?: ReactNode;
  /** Undefined while loading. */
  line: SplitLine | undefined;
}

const COLUMNS: Record<
  "batting" | "bowling",
  [string, (l: SplitLine) => ReactNode][]
> = {
  batting: [
    ["Runs", ({ batting: b }) => b.runs],
    ["Balls", ({ batting: b }) => b.balls],
    ["Avg", ({ batting: b }) => b.average ?? "–"],
    ["SR", ({ batting: b }) => (b.balls ? round(b.strikeRate, 1) : "–")],
  ],
  bowling: [
    ["Wkts", ({ bowling: b }) => b.wickets],
    ["Overs", ({ bowling: b }) => getOverStr(b.balls)],
    ["Runs", ({ bowling: b }) => b.runs],
    ["Econ", ({ bowling: b }) => (b.balls ? b.economy : "–")],
  ],
};

/** The same numbers for each part of their game, so the rows can be compared. */
function SplitTable({
  title,
  kind,
  rows,
}: {
  title: string;
  kind: "batting" | "bowling";
  rows: SplitRow[];
}) {
  const cols: [string, (r: SplitRow) => ReactNode][] = COLUMNS[kind].map(
    ([label, value]) => [label, (r) => r.line && value(r.line)],
  );
  if (rows.some((r) => r.won !== undefined)) {
    // Swapped rather than added: a fifth column would break the names on phones.
    cols.splice(1, 1);
    cols.push(["Won", (r) => r.won]);
  }
  return (
    <SectionCard title={title}>
      <table className="w-full table-fixed text-sm tabular-nums">
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            <th className="px-3 py-2 text-left font-medium">
              <span className="sr-only">Part of the game</span>
            </th>
            {cols.map(([label], i) => (
              <th
                key={label}
                className={`py-2 text-right font-medium ${i === cols.length - 1 ? "w-16 pr-3" : "w-12"}`}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-b last:border-0">
              <th
                scope="row"
                className="whitespace-nowrap py-2.5 pl-3 text-left font-medium"
              >
                {r.name}
              </th>
              {cols.map(([label, value], i) => (
                <td
                  key={label}
                  className={`py-2.5 text-right ${i === 0 ? "font-bold" : ""} ${i === cols.length - 1 ? "w-16 pr-3" : "w-12"}`}
                >
                  {r.line ? value(r) : <Blank>00</Blank>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </SectionCard>
  );
}

export default SplitTable;

type Insights = PlayerInsightsResponse | undefined;

/** Rows are named up front, so the tables are full height before the numbers arrive. */
export const phaseRows = (insights: Insights): SplitRow[] =>
  (["Opening", "Middle", "Final"] as const).map((name) => ({
    name,
    line: insights?.phases.find((p) => p.name === name),
  }));

export function situationRows(
  insights: Insights,
  kind: "batting" | "bowling",
): SplitRow[] {
  const [first, second] = insights?.situations ?? [];
  // Their team batting first means they bowl second, to defend it.
  if (kind === "bowling")
    return [
      { name: "Bowling first", line: second },
      { name: "Defending", line: first },
    ];
  const won = (s: typeof first) => (s?.decided ? `${s.won}/${s.decided}` : "–");
  return [
    { name: "Batting first", won: won(first), line: first },
    { name: "Chasing", won: won(second), line: second },
  ];
}
