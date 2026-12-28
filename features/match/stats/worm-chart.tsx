import {
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { isLegal, isTeamWicket, oversStr, teamRuns, type Ball } from "@/lib/scoring";

import { Card, CardContent, CardTitle } from "@/components/ui/card";

/** Cumulative score after each legal ball. Extras are folded into the next legal ball (or the last one). */
function wormPoints(balls: Pick<Ball, "runs" | "extra" | "wicket">[]) {
  const points: { runs: number; wickets: number }[] = [];
  let runs = 0;
  let wickets = 0;
  let pending = false;
  for (const b of balls) {
    runs += teamRuns(b);
    if (isTeamWicket(b)) wickets++;
    if (isLegal(b)) {
      points.push({ runs, wickets });
      pending = false;
    } else pending = true;
  }
  if (pending) {
    if (points.length) points[points.length - 1] = { runs, wickets };
    else points.push({ runs, wickets });
  }
  return points;
}

function WormChart({
  innings,
  teams,
  totalOvers,
}: {
  /** Balls of the first and second innings. */
  innings: [Ball[], Ball[]];
  /** Names of the teams batting first and second. */
  teams: { name: string }[];
  totalOvers: number;
}) {
  const worm1 = wormPoints(innings[0]);
  const worm2 = wormPoints(innings[1]);

  const combineData = () => {
    const maxBalls = Math.max(worm1.length, worm2.length, totalOvers * 6);
    return Array.from({ length: maxBalls }, (_, i) => ({
      ball: i + 1,
      overStr: oversStr(i + 1, true),
      [teams[0].name]: worm1[i]?.runs ?? null,
      [teams[1].name]: worm2[i]?.runs ?? null,
      wickets: {
        [teams[0].name]: worm1[i]?.wickets ?? worm1[worm1.length - 1]?.wickets ?? 0,
        [teams[1].name]: worm2[i]?.wickets ?? worm2[worm2.length - 1]?.wickets ?? 0,
      },
    }));
  };

  const chartData = [
    {
      ball: 0,
      overStr: "0.0",
      [teams[0].name]: 0,
      [teams[1].name]: 0,
      wickets: {
        [teams[0].name]: 0,
        [teams[1].name]: 0,
      },
    },
    ...combineData(),
  ];

  // One tick per over, thinned out so labels don't collide on small screens.
  const lastBall = chartData.length - 1;
  const overs = Math.ceil(lastBall / 6);
  const step = overs <= 10 ? 1 : overs <= 20 ? 2 : 5;
  const overTicks = Array.from({ length: Math.floor(overs / step) + 1 }, (_, i) => i * step * 6).filter(
    (b) => b <= lastBall,
  );

  const CustomDot1 = (props: React.JSX.Element["props"]) => {
    const { cx, cy, index } = props;

    const r = 3;
    if (
      chartData[index].wickets?.[teams[0].name] >
      chartData[index - 1]?.wickets?.[teams[0].name]
    )
      return (
        <circle
          cx={cx - r / (r * 2)}
          cy={cy - r / (r * 2)}
          r={r}
          fill="#1d4ed8"
        />
      );
    else return null;
  };

  const CustomDot2 = (props: React.JSX.Element["props"]) => {
    const { cx, cy, index } = props;

    const r = 3;
    if (
      chartData[index].wickets?.[teams[1].name] >
      chartData[index - 1]?.wickets?.[teams[1].name]
    )
      return (
        <circle
          cx={cx - r / (r * 2)}
          cy={cy - r / (r * 2)}
          r={r}
          fill="#b45309"
        />
      );
    else return null;
  };

  return (
    <div className="mx-auto h-96 w-full max-w-7xl p-2">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          width={800}
          height={400}
          data={chartData}
          margin={{ top: 20, left: -32, right: 12, bottom: 5 }}
        >
          <XAxis
            type="number"
            dataKey="ball"
            domain={[0, lastBall]}
            ticks={overTicks}
            tickFormatter={(ball: number) => String(ball / 6)}
            interval={0}
            tickLine={false}
            fontSize={12}
            stroke="hsla(var(--muted-foreground) / 0.75)"
          />
          <YAxis
            tickLine={false}
            fontSize={12}
            stroke="hsla(var(--muted-foreground) / 0.75)"
          />
          <Tooltip
            cursor={{
              style: { stroke: "hsla(var(--muted-foreground) / 0.5)" },
            }}
            content={({ payload }) => {
              const wickets = payload?.map(
                (payload) => payload.payload.wickets,
              )[0];

              return (
                <Card>
                  <CardContent>
                    <CardTitle className="mb-2 text-lg">
                      Over{" "}
                      {payload?.[0]?.payload.overStr ||
                        payload?.[1]?.payload.overStr}
                    </CardTitle>
                    <div className="text-sm font-semibold text-muted-foreground">
                      {payload?.[0] && (
                        <>
                          {payload?.[0].name} {payload?.[0].value}/
                          {wickets?.[payload?.[0].name || ""]}
                        </>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-muted-foreground">
                      {payload?.[1] && (
                        <>
                          {payload?.[1].name} {payload?.[1].value}/
                          {wickets?.[payload?.[1]?.name || ""]}
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12, left: 0 }} />
          <Line
            strokeLinecap="round"
            type="bump"
            dataKey={teams[0].name}
            stroke="#3b82f6"
            strokeWidth="2.5"
            dot={<CustomDot1 />}
          />
          <Line
            strokeLinecap="round"
            type="bump"
            dataKey={teams[1].name}
            stroke="#f59e0b"
            strokeWidth="2.5"
            dot={<CustomDot2 />}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default WormChart;
