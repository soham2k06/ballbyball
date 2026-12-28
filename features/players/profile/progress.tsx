import { useMemo, useState } from "react";

import { monthlyTotals, type MonthTotals } from "@/lib/scoring";
import { round } from "@/lib/utils";
import type { PlayerMatches } from "@/types";

import SectionCard from "@/features/match/details/section-card";
import TeamSelect from "@/features/match/stats/team-select";

import MatchBars from "./match-bars";
import { didBat, didBowl } from "./numbers";

interface Metric {
  id: string;
  name: string;
  /** Null when there's nothing to measure that month. */
  value: (m: MonthTotals) => number | null;
}

const METRICS: Record<"batting" | "bowling", Metric[]> = {
  batting: [
    { id: "runs", name: "Runs", value: (m) => (m.innings ? m.runs : null) },
    {
      id: "average",
      name: "Average",
      value: (m) => (m.outs ? round(m.runs / m.outs, 1) : null),
    },
    {
      id: "sr",
      name: "Strike rate",
      value: (m) => (m.balls ? round((m.runs / m.balls) * 100, 0) : null),
    },
  ],
  bowling: [
    {
      id: "wickets",
      name: "Wickets",
      value: (m) => (m.spells ? m.wickets : null),
    },
    {
      id: "economy",
      name: "Economy",
      value: (m) => (m.bowled ? round((m.conceded / m.bowled) * 6, 1) : null),
    },
    {
      id: "average",
      name: "Average",
      value: (m) => (m.wickets ? round(m.conceded / m.wickets, 1) : null),
    },
  ],
};

const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "short" });
const longFmt = new Intl.DateTimeFormat("en-IN", {
  month: "long",
  year: "numeric",
});
const dateOf = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m - 1, 1);
};

/** How they've gone month by month. Hidden until there are two months to compare. */
function Progress({
  kind,
  matches,
}: {
  kind: "batting" | "bowling";
  matches: PlayerMatches[];
}) {
  const metrics = METRICS[kind];
  const [metricId, setMetricId] = useState(metrics[0].id);
  const metric = metrics.find((m) => m.id === metricId)!;
  const months = useMemo(
    () =>
      monthlyTotals(
        matches.map((m) => ({
          createdAt: m.createdAt,
          bat:
            kind === "batting" && didBat(m)
              ? {
                  runs: m.batScore.runs,
                  balls: m.batScore.totalBalls,
                  out: !m.batScore.isNotout,
                }
              : null,
          bowl:
            kind === "bowling" && didBowl(m)
              ? {
                  runs: m.bowlScore.runs,
                  balls: m.bowlScore.totalBalls,
                  wickets: m.bowlScore.wickets,
                }
              : null,
        })),
      ),
    [matches, kind],
  );
  if (months.length < 2) return null;

  return (
    <SectionCard title="Progress over time">
      <div className="px-3 pt-3">
        <TeamSelect
          stretch
          value={metricId}
          onChange={setMetricId}
          options={metrics}
        />
      </div>
      <MatchBars
        caption="By month"
        bars={months.map((m) => {
          const value = metric.value(m);
          const n = kind === "batting" ? m.innings : m.spells;
          return {
            key: m.month,
            value: value ?? 0,
            label: value === null ? "–" : String(value),
            tick: monthFmt.format(dateOf(m.month)),
            detail: `${longFmt.format(dateOf(m.month))}: ${metric.name.toLowerCase()} ${value ?? "none"}, ${n} innings`,
          };
        })}
      />
    </SectionCard>
  );
}

export default Progress;
