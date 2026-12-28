import {
  boundariesConceded,
  wicketKinds,
  type RecordBall,
} from "@/lib/scoring";
import { getOverStr, round } from "@/lib/utils";
import type {
  PlayerInsightsResponse,
  PlayerMatches,
  PlayerStats,
} from "@/types";

import { PAIR } from "@/features/match/details/layout";
import SectionCard from "@/features/match/details/section-card";
import {
  Dismissals,
  DismissalsSkeleton,
} from "@/features/players/stats/dismissals";

import MatchBars, { shortDate } from "./match-bars";
import {
  bestFigures,
  bestFiguresOvers,
  didBowl,
  economy,
  oversBowled,
} from "./numbers";
import Progress from "./progress";
import SplitTable, { phaseRows, situationRows } from "./split-table";
import { Figure, Headline, StatRows } from "./stat-blocks";

const RECENT = 10;

function BowlingTab({
  data,
  matches,
  balls,
  insights,
}: {
  data: PlayerStats;
  /** Latest first. */
  matches: PlayerMatches[];
  /** Every ball they bowled; undefined while loading. */
  balls: RecordBall[] | undefined;
  /** Undefined while loading. */
  insights: PlayerInsightsResponse | undefined;
}) {
  const { bowling: bowl } = data;
  const bowled = matches.filter(didBowl);
  const recent = bowled.slice(0, RECENT);
  const conceded = balls && boundariesConceded(balls);
  const perInnings = bowled.length ? round(bowl.wickets / bowled.length, 1) : 0;

  if (!bowled.length && !bowl.balls)
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        Hasn&apos;t bowled yet.
      </p>
    );

  return (
    <div className="space-y-4">
      <SectionCard title="Career bowling">
        <Headline
          className="border-b"
          stats={[
            ["Wickets", bowl.wickets],
            ["Economy", economy(data)],
            ["Average", bowl.wickets ? round(bowl.runs / bowl.wickets) : "-"],
            [
              "Best",
              <Figure main={bestFigures(data)} off={bestFiguresOvers(data)} />,
            ],
          ]}
        />
        <StatRows
          className="sm:grid-cols-3 lg:grid-cols-4"
          stats={[
            ["Innings", bowled.length],
            ["Overs", oversBowled(data)],
            ["Runs given", bowl.runs],
            ["Maidens", bowl.maidens],
            [
              "Balls per wicket",
              bowl.wickets ? round(bowl.balls / bowl.wickets, 1) : "-",
            ],
            ["Hat-tricks", bowl.hattricks],
            ["Three-wicket hauls", bowl.threeHauls],
            ["Five-wicket hauls", bowl.fiveHauls],
          ]}
        />
      </SectionCard>

      <div className={PAIR}>
        {recent.length > 1 && (
          <SectionCard title={`Wickets in the last ${recent.length} innings`}>
            <MatchBars
              bars={[...recent].reverse().map(({ bowlScore: b, ...m }) => ({
                key: `${m.id}-${m.team ?? ""}`,
                matchId: m.id,
                value: b.wickets,
                label: String(b.wickets),
                detail: `${b.runs}/${b.wickets} in ${getOverStr(b.totalBalls)} overs, ${m.name}, ${shortDate(m.createdAt)}`,
              }))}
              average={
                perInnings
                  ? { value: perInnings, label: `${perInnings} per innings` }
                  : null
              }
            />
          </SectionCard>
        )}
        <div className="space-y-4">
          <SectionCard title="Control">
            <StatRows
              stats={[
                [
                  "Dot balls",
                  bowl.balls
                    ? `${round((bowl.dotBalls / bowl.balls) * 100, 0)}%`
                    : "-",
                ],
                ["Extras", bowl.extras],
                ["Fours conceded", conceded?.fours ?? "-"],
                ["Sixes conceded", conceded?.sixes ?? "-"],
              ]}
            />
          </SectionCard>
          {bowl.wickets > 0 && (
            <SectionCard title="How they take wickets">
              <div className="p-3">
                {balls ? (
                  <Dismissals dismissals={wicketKinds(balls)} />
                ) : (
                  <DismissalsSkeleton />
                )}
              </div>
            </SectionCard>
          )}
        </div>
      </div>

      <div className={PAIR}>
        <div className="space-y-4">
          <SplitTable
            title="By match phase"
            kind="bowling"
            rows={phaseRows(insights)}
          />
          <SplitTable
            title="Bowling first or defending"
            kind="bowling"
            rows={situationRows(insights, "bowling")}
          />
        </div>
        <Progress kind="bowling" matches={matches} />
      </div>
    </div>
  );
}

export default BowlingTab;
