import {
  Bar,
  BarChart,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";

import { isTeamWicket, splitOvers, teamRuns } from "@/lib/scoring";

import type { BallView } from "../scorer/ball-summary";

import { NoBallsYet } from "./full-over-summary";

function OverStats({
  balls,
  totalOvers,
  runRate,
  maxRuns,
}: {
  /** Balls of one innings. */
  balls: BallView[];
  totalOvers?: number;
  runRate: number;
  /** Top of the scale, so two innings shown together can be compared. Fits the data when absent. */
  maxRuns?: number;
}) {
  const overs = splitOvers(balls);
  const chartSummaryData = Array.from({ length: Math.max(totalOvers ?? 0, overs.length) }, (_, i) => {
    const over = overs[i] ?? [];
    return {
      name: overs.length > 9 ? `Over ${i + 1}` : i + 1,
      runs: over.reduce((a, b) => a + teamRuns(b), 0) || null,
      wickets: over.filter(isTeamWicket).length,
    };
  });

  return (
    <div className="h-96 p-2">
      {balls.length > 0 ? (
        <div className="mx-auto h-full max-w-7xl">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              width={100}
              height={40}
              data={chartSummaryData}
              margin={{ top: 20, left: -40 }}
              maxBarSize={80}
            >
              <XAxis
                dataKey="name"
                tickLine={false}
                fontSize={12}
                stroke="hsla(var(--muted-foreground) / 0.75)"
              />
              <YAxis
                domain={[0, maxRuns ?? "auto"]}
                tickLine={false}
                fontSize={12}
                stroke="hsla(var(--muted-foreground) / 0.75)"
              />
              <ReferenceLine
                y={runRate}
                stroke="hsla(var(--muted-foreground) / 0.75)"
                strokeDasharray={3}
              />
              <Bar
                dataKey="runs"
                style={{ fill: "hsl(var(--primary))" }}
                radius={[5, 5, 0, 0]}
              >
                <LabelList
                  dataKey="wickets"
                  position="top"
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  content={(props: any) => {
                    const { x, y, width, value } = props;
                    const radius = 10;
                    return Array.from({
                      length: value ? parseInt(value as string) : 0,
                    }).map((_, i) => (
                      <g key={i}>
                        <circle
                          cx={x + width / 2}
                          cy={y - radius - i * radius * 2}
                          r={radius}
                          fill="#dc2626"
                        />
                      </g>
                    ));
                  }}
                />
                <LabelList
                  dataKey="runs"
                  position="center"
                  fontSize={12}
                  fill="hsl(var(--primary-foreground))"
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <NoBallsYet />
      )}
    </div>
  );
}

export default OverStats;
