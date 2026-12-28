import { battingDetail, battingForm, type RecordBall } from "@/lib/scoring";
import { round } from "@/lib/utils";
import type {
  PlayerInsightsResponse,
  PlayerMatches,
  PlayerStats,
} from "@/types";

import { PAIR } from "@/features/match/details/layout";
import SectionCard from "@/features/match/details/section-card";
import { Dismissals } from "@/features/players/stats/dismissals";
import { ShotBar, ShotKey } from "@/features/players/stats/shots";

import MatchBars, { shortDate } from "./match-bars";
import {
  batAverage,
  batStrikeRate,
  bestScore,
  bestScoreBalls,
  didBat,
} from "./numbers";
import Progress from "./progress";
import RankedPlayers from "./ranked-players";
import SplitTable, { phaseRows, situationRows } from "./split-table";
import { Figure, Headline, StatRows } from "./stat-blocks";

const RECENT = 10;

function BattingTab({
  playerId,
  data,
  matches,
  balls,
  insights,
}: {
  playerId: string;
  data: PlayerStats;
  /** Latest first. */
  matches: PlayerMatches[];
  /** Every ball they faced; undefined while loading. */
  balls: RecordBall[] | undefined;
  /** Undefined while loading. */
  insights: PlayerInsightsResponse | undefined;
}) {
  const { batting: bat } = data;
  const batted = matches.filter(didBat);
  const recent = batted.slice(0, RECENT);
  const form = battingForm(
    recent.map(({ batScore: b }) => ({
      runs: b.runs,
      balls: b.totalBalls,
      out: !b.isNotout,
    })),
  );
  const detail = balls && battingDetail(balls, playerId);
  const average = batAverage(data);

  if (!bat.balls && !bat.wickets)
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        Hasn&apos;t batted yet.
      </p>
    );

  return (
    <div className="space-y-4">
      <SectionCard title="Career batting">
        <Headline
          className="border-b"
          stats={[
            ["Runs", bat.runs],
            ["Average", average],
            ["Strike rate", batStrikeRate(data)],
            [
              "Best",
              <Figure main={bestScore(data)} off={bestScoreBalls(data)} />,
            ],
          ]}
        />
        <StatRows
          className="sm:grid-cols-3 lg:grid-cols-4"
          stats={[
            ["Innings", batted.length],
            ["Not outs", batted.filter((m) => m.batScore.isNotout).length],
            ["Balls faced", bat.balls],
            ["Fours", bat.fours],
            ["Sixes", bat.sixes],
            ["Hundreds", bat.centuries],
            ["Fifties", bat.fifties],
            ["Thirties", bat.thirties],
            ["Twenties", bat.twenties],
            ["Ducks", bat.ducks],
          ]}
        />
      </SectionCard>

      <div className={PAIR}>
        {recent.length > 1 && (
          <SectionCard
            title={`Last ${recent.length} innings`}
            aside={
              <span className="text-xs text-muted-foreground">
                {form.average !== null && `Avg ${form.average} · `}SR{" "}
                {form.strikeRate}
              </span>
            }
          >
            <MatchBars
              bars={[...recent].reverse().map((m) => ({
                key: `${m.id}-${m.team ?? ""}`,
                matchId: m.id,
                value: m.batScore.runs,
                label: `${m.batScore.runs}${m.batScore.isNotout ? "*" : ""}`,
                detail: `${m.batScore.runs}${m.batScore.isNotout ? " not out" : ""} off ${m.batScore.totalBalls} in ${m.name}, ${shortDate(m.createdAt)}`,
              }))}
              average={
                typeof average === "number"
                  ? { value: average, label: `Career average ${average}` }
                  : null
              }
            />
          </SectionCard>
        )}
        <div className="space-y-4">
          {bat.runs > 0 && (
            <SectionCard title="Where the runs come from">
              {detail ? (
                <div className="space-y-2.5 p-3">
                  <ShotBar detail={detail} className="h-2" />
                  <ShotKey detail={detail} className="text-sm" />
                </div>
              ) : (
                // As tall as the bar and its key.
                <div className="h-[62px]" />
              )}
              <StatRows
                className="border-t"
                stats={[
                  ["In boundaries", `${round(bat.boundaryRate, 0)}%`],
                  [
                    "Dot balls",
                    bat.balls
                      ? `${round((bat.dotsPlayed / bat.balls) * 100, 0)}%`
                      : "-",
                  ],
                ]}
              />
            </SectionCard>
          )}
          {data.dismissals && bat.wickets > 0 && (
            <SectionCard title="How they get out">
              <div className="p-3">
                <Dismissals dismissals={data.dismissals} />
              </div>
            </SectionCard>
          )}
        </div>
      </div>

      <div className={PAIR}>
        <div className="space-y-4">
          <SplitTable
            title="By match phase"
            kind="batting"
            rows={phaseRows(insights)}
          />
          <SplitTable
            title="Batting first or chasing"
            kind="batting"
            rows={situationRows(insights, "batting")}
          />
        </div>
        <div className="space-y-4">
          <Progress kind="batting" matches={matches} />
          <RankedPlayers
            title="Best partners"
            players={insights?.partners.map((p) => ({
              id: p.id,
              name: p.name,
              value: `${p.runs} runs`,
              valueNote: `off ${p.balls} balls`,
              detail: `${p.stands} ${p.stands === 1 ? "stand" : "stands"} · best ${p.best.runs}${p.best.unbroken ? "*" : ""}`,
            }))}
            empty="No partnerships yet."
          />
        </div>
      </div>
    </div>
  );
}

export default BattingTab;
