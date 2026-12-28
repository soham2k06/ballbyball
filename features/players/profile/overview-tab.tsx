import type { ReactNode } from "react";

import {
  Award,
  Flame,
  Medal,
  Star,
  Target,
  Trophy,
  type LucideIcon,
} from "lucide-react";

import type { PlayerMatches, PlayerStats } from "@/types";

import { Button } from "@/components/ui/button";

import { MAIN_SIDE, PAIR } from "@/features/match/details/layout";
import SectionCard from "@/features/match/details/section-card";
import { FormGuide } from "@/features/players/stats/form-guide";
import { MatchList } from "@/features/players/stats/player-matches";

import {
  batAverage,
  batStrikeRate,
  bestFigures,
  bestFiguresOvers,
  bestScore,
  bestScoreBalls,
  economy,
  oversBowled,
} from "./numbers";
import { Figure, Headline, StatRows } from "./stat-blocks";

export const RECENT = 4;

const times = (n: number, one: string, many = `${one}s`) =>
  n ? `${n} ${n === 1 ? one : many}` : null;

/** Things worth bragging about; anything they haven't done yet is left out. */
function Honours({ data }: { data: PlayerStats }) {
  const { batting: bat, bowling: bowl } = data;
  const all: [LucideIcon, string | null][] = [
    [Award, data.potm ? `${data.potm}× player of the match` : null],
    [Trophy, times(bat.centuries, "century", "centuries")],
    [Star, times(bat.fifties, "fifty", "fifties")],
    [Flame, times(bowl.hattricks, "hat-trick")],
    [Medal, times(bowl.fiveHauls, "five-wicket haul")],
    [Target, times(bowl.threeHauls, "three-wicket haul")],
  ];
  const earned = all.filter(([, text]) => text);
  if (!earned.length) return null;
  return (
    <SectionCard title="Honours">
      <ul className="flex flex-wrap gap-2 p-3">
        {earned.map(([Icon, text]) => (
          <li
            key={text}
            className="flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-sm font-medium"
          >
            <Icon
              aria-hidden
              className="size-4 text-amber-600 dark:text-amber-400"
            />
            {text}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

const More = ({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) => (
  <Button
    variant="ghost"
    className="h-10 w-full rounded-none text-primary"
    onClick={onClick}
  >
    {children}
  </Button>
);

/** The whole player on one screen; each card leads to the tab with the detail. */
function OverviewTab({
  playerId,
  data,
  matches,
  matchesLoading,
  userRef,
  onOpenTab,
}: {
  playerId: string;
  data: PlayerStats;
  matches: PlayerMatches[];
  matchesLoading: boolean;
  userRef: string | null;
  onOpenTab: (tab: "batting" | "bowling" | "matches") => void;
}) {
  return (
    <div className="space-y-4">
      <div className={MAIN_SIDE}>
        <div className="min-w-0 space-y-4">
          <FormGuide playerId={playerId} />
          <div className={PAIR}>
            <SectionCard title="Batting">
              <Headline
                className="border-b"
                stats={[
                  ["Runs", data.batting.runs],
                  ["Average", batAverage(data)],
                  ["Strike rate", batStrikeRate(data)],
                  [
                    "Best",
                    <Figure
                      main={bestScore(data)}
                      off={bestScoreBalls(data)}
                    />,
                  ],
                ]}
              />
              <More onClick={() => onOpenTab("batting")}>Show more</More>
            </SectionCard>
            <SectionCard title="Bowling">
              <Headline
                className="border-b"
                stats={[
                  ["Wickets", data.bowling.wickets],
                  ["Economy", economy(data)],
                  ["Overs", oversBowled(data)],
                  [
                    "Best",
                    <Figure
                      main={bestFigures(data)}
                      off={bestFiguresOvers(data)}
                    />,
                  ],
                ]}
              />
              <More onClick={() => onOpenTab("bowling")}>Show more</More>
            </SectionCard>
          </div>
          <SectionCard title="Fielding">
            <StatRows
              className="grid-cols-1 sm:grid-cols-3"
              stats={[
                ["Catches", data.fielding.catches],
                ["Run outs", data.fielding.runOuts],
                ["Stumpings", data.fielding.stumpings],
              ]}
            />
          </SectionCard>
        </div>
        <SectionCard title="Recent matches">
          <MatchList
            data={matches.slice(0, RECENT)}
            isFetching={matchesLoading}
            userRef={userRef}
          />
          {matches.length > RECENT && (
            <div className="border-t">
              <More onClick={() => onOpenTab("matches")}>
                All {matches.length} matches
              </More>
            </div>
          )}
        </SectionCard>
      </div>
      {/* Last, as its height depends on what they've won: nothing below gets pushed. */}
      <Honours data={data} />
    </div>
  );
}

export default OverviewTab;
