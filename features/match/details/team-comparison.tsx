import { round, teamStats, type MatchState } from "@/lib/scoring";

import { CompareNames, CompareRows } from "./compare-rows";
import SectionCard from "./section-card";

type Stats = ReturnType<typeof teamStats>;

const ROWS: {
  label: string;
  value: (s: Stats) => number;
  text?: (s: Stats) => string;
  /** Fewer is better. */
  low?: boolean;
}[] = [
  {
    label: "Run rate",
    value: (s) => s.runRate,
    text: (s) => String(round(s.runRate)),
  },
  { label: "Fours", value: (s) => s.fours },
  { label: "Sixes", value: (s) => s.sixes },
  {
    label: "Dot balls",
    value: (s) => s.dotPercent,
    text: (s) => `${s.dots} (${s.dotPercent}%)`,
    low: true,
  },
  { label: "Extras received", value: (s) => s.extras },
  { label: "Best partnership", value: (s) => s.bestPartnership },
  { label: "Best over", value: (s) => s.bestOver },
];

/** Both teams' batting side by side; the better number of each row is bold. */
function TeamComparison({ state }: { state: MatchState }) {
  const [a, b] = state.innings.map((inn) =>
    inn.balls.length ? teamStats(inn.balls) : null,
  );
  const [first, second] = state.innings;

  const show = (s: Stats | null, row: (typeof ROWS)[number]) =>
    s ? (row.text?.(s) ?? row.value(s)) : "–";

  return (
    <SectionCard title="Team comparison">
      <CompareNames names={[first.battingTeam.name, second.battingTeam.name]} />
      <CompareRows
        rows={ROWS.map((row) => ({
          label: row.label,
          low: row.low,
          values: [a && row.value(a), b && row.value(b)],
          text: [show(a, row), show(b, row)],
        }))}
      />
    </SectionCard>
  );
}

export default TeamComparison;
